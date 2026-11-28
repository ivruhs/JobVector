import jwt from "jsonwebtoken";
import { env, isProd } from "../config/env.js";

export const SESSION_COOKIE = "jv_session";

function cookieOptions() {
  return {
    httpOnly: true,
    // SameSite=None is only accepted by browsers on secure cookies.
    secure: isProd || env.COOKIE_SAMESITE === "none",
    sameSite: env.COOKIE_SAMESITE,
    path: "/",
  };
}

export function issueSession(res, user) {
  const token = jwt.sign({ v: user.tokenVersion ?? 0 }, env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: `${env.JWT_TTL_DAYS}d`,
    algorithm: "HS256",
  });
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: env.JWT_TTL_DAYS * 24 * 60 * 60 * 1000 });
}

export function clearSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

export function readSession(token) {
  return jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
}
