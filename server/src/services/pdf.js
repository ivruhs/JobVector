import { extractText, getDocumentProxy } from "unpdf";
import { badRequest } from "../lib/http.js";
import { normalizeText } from "./text.js";

const MAX_PAGES = 6;

/** True when the buffer starts with the PDF magic bytes, whatever the mimetype claims. */
export const isPdf = (buffer) =>
  Buffer.isBuffer(buffer) && buffer.length > 4 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";

export async function pdfToText(buffer) {
  if (!isPdf(buffer)) throw badRequest("That file isn’t a PDF.");

  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch {
    throw badRequest("That PDF couldn’t be opened. It may be damaged or password protected.");
  }

  try {
    if (pdf.numPages > MAX_PAGES) {
      throw badRequest(`Resumes over ${MAX_PAGES} pages aren’t supported.`);
    }
    const { text, totalPages } = await extractText(pdf, { mergePages: false });
    const joined = normalizeText(text.join("\n\n"));
    if (joined.length < 200) {
      throw badRequest(
        "Almost no text came out of that PDF. If it’s a scan or an image, export it again as a text PDF."
      );
    }
    return { text: joined, pages: totalPages };
  } finally {
    await pdf.destroy?.();
  }
}
