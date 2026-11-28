import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/User.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/security.js";
import { conflict, unauthorized } from "../lib/http.js";
import { clearSession, issueSession } from "../lib/session.js";

export const BCRYPT_ROUNDS = 12;

export const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254);
// bcrypt only reads the first 72 bytes, so longer passwords are refused rather than silently cut.
export const password = z
  .string()
  .min(10, "Use at least 10 characters for your password.")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Passwords can be at most 72 bytes.");
export const name = z.string().trim().min(1, "Tell us your name.").max(80, "That name is too long.");

const registerSchema = z.object({ name, email, password });
const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.").max(200) });

// Compared against when the email is unknown, so both paths cost the same time.
const DUMMY_HASH = bcrypt.hashSync("jobvector-timing-equaliser", BCRYPT_ROUNDS);

const router = Router();

router.post("/register", authLimiter, validate(registerSchema), async (req, res) => {
  const { name: displayName, email: address, password: secret } = req.body;
  if (await User.exists({ email: address })) throw conflict("An account with that email already exists.");

  const user = await User.create({
    name: displayName,
    email: address,
    passwordHash: await bcrypt.hash(secret, BCRYPT_ROUNDS),
  });
  issueSession(res, user);
  res.status(201).json({ user: user.toPublic() });
});

router.post("/login", authLimiter, validate(loginSchema), async (req, res) => {
  const { email: address, password: secret } = req.body;
  const user = await User.findOne({ email: address }).select("+passwordHash");
  const valid = await bcrypt.compare(secret, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw unauthorized("That email and password don’t match.");

  issueSession(res, user);
  res.json({ user: user.toPublic() });
});

router.post("/logout", (req, res) => {
  clearSession(res);
  res.status(204).end();
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

export default router;
