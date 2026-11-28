import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Report } from "../models/Report.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/security.js";
import { badRequest, conflict } from "../lib/http.js";
import { clearSession, issueSession } from "../lib/session.js";
import { BCRYPT_ROUNDS, email, name, password } from "./auth.js";

const currentPassword = z.string().min(1, "Enter your current password.").max(200);

const profileSchema = z
  .object({ name: name.optional(), email: email.optional(), currentPassword: currentPassword.optional() })
  .refine((data) => data.name !== undefined || data.email !== undefined, "Nothing to update.");
const passwordSchema = z.object({ currentPassword, newPassword: password });
const deleteSchema = z.object({ currentPassword });

async function verifyPassword(userId, secret) {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user || !(await bcrypt.compare(secret ?? "", user.passwordHash))) {
    throw badRequest("Your current password is incorrect.", { fields: { currentPassword: "Incorrect password." } });
  }
  return user;
}

const router = Router();
router.use(requireAuth);

router.patch("/", validate(profileSchema), async (req, res) => {
  const user = req.user;
  const nextEmail = req.body.email;

  if (nextEmail && nextEmail !== user.email) {
    // Changing the sign-in address needs the password: a stolen session alone
    // must not be enough to take over the account.
    if (!req.body.currentPassword) {
      throw badRequest("Enter your current password to change your email.", {
        fields: { currentPassword: "Required to change email." },
      });
    }
    await verifyPassword(user._id, req.body.currentPassword);
    if (await User.exists({ email: nextEmail, _id: mongoose.trusted({ $ne: user._id }) })) {
      throw conflict("Another account already uses that email.");
    }
    user.email = nextEmail;
  }
  if (req.body.name) user.name = req.body.name;

  await user.save();
  res.json({ user: user.toPublic() });
});

router.put("/password", authLimiter, validate(passwordSchema), async (req, res) => {
  const user = await verifyPassword(req.user._id, req.body.currentPassword);
  user.passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
  user.tokenVersion += 1; // ends every other session
  await user.save();
  issueSession(res, user);
  res.status(204).end();
});

router.post("/sign-out-everywhere", async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  clearSession(res);
  res.status(204).end();
});

router.delete("/", authLimiter, validate(deleteSchema), async (req, res) => {
  const user = await verifyPassword(req.user._id, req.body.currentPassword);
  await Report.deleteMany({ user: user._id });
  await User.deleteOne({ _id: user._id });
  clearSession(res);
  res.status(204).end();
});

export default router;
