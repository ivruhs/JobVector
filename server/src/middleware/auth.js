import { User } from "../models/User.js";
import { unauthorized } from "../lib/http.js";
import { SESSION_COOKIE, clearSession, readSession } from "../lib/session.js";

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return next(unauthorized());

  let claims;
  try {
    claims = readSession(token);
  } catch {
    clearSession(res);
    return next(unauthorized("Your session has expired. Sign in again."));
  }

  const user = await User.findById(claims.sub);
  if (!user || user.tokenVersion !== claims.v) {
    clearSession(res);
    return next(unauthorized("Your session has ended. Sign in again."));
  }

  req.user = user;
  next();
}
