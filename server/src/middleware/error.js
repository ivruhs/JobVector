import multer from "multer";
import { HttpError } from "../lib/http.js";

export function notFoundHandler(req, res) {
  res.status(404).json({ error: { code: "not_found", message: "No such endpoint." } });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = 500;
  let body = { code: "server_error", message: "Something went wrong on our side. Try again." };

  if (err instanceof HttpError) {
    status = err.status;
    body = { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) };
  } else if (err instanceof multer.MulterError) {
    status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    body = {
      code: "upload_rejected",
      message: err.code === "LIMIT_FILE_SIZE" ? "That file is over 5 MB." : "That upload was rejected.",
    };
  } else if (err?.type === "entity.too.large") {
    status = 413;
    body = { code: "payload_too_large", message: "That request is too large." };
  } else if (err?.type === "entity.parse.failed") {
    status = 400;
    body = { code: "bad_json", message: "The request body isn’t valid JSON." };
  }

  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);
  res.status(status).json({ error: body });
}
