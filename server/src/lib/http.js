export class HttpError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details) =>
  new HttpError(400, message, { code: "bad_request", details });
export const unauthorized = (message = "Sign in to continue.") =>
  new HttpError(401, message, { code: "unauthorized" });
export const forbidden = (message = "You can’t do that.") =>
  new HttpError(403, message, { code: "forbidden" });
export const notFound = (message = "Not found.") =>
  new HttpError(404, message, { code: "not_found" });
export const conflict = (message) => new HttpError(409, message, { code: "conflict" });
