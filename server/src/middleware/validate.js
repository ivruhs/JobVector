import { badRequest } from "../lib/http.js";

/**
 * Parse req[source] with a zod schema. The parsed value replaces the raw one,
 * so handlers only ever see validated, stripped data.
 */
export const validate =
  (schema, source = "body") =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".") || "_";
        fields[key] ??= issue.message;
      }
      return next(badRequest(Object.values(fields)[0], { fields }));
    }
    if (source === "body") req.body = result.data;
    else req.valid = { ...(req.valid ?? {}), [source]: result.data };
    next();
  };
