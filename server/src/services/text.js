/**
 * Normalise text pulled out of PDFs or pasted from job boards: strip control
 * and private-use glyphs (icon fonts), repair common mojibake, unify bullets
 * and whitespace while keeping line structure intact.
 */
const PRIVATE_USE = /[\uE000-\uF8FF]|[\u{F0000}-\u{10FFFD}]/gu;
const PICTOGRAPHS = /[\p{Extended_Pictographic}\uFE0F]/gu;
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFEFF\u200B-\u200D]/g;
const ODD_SPACES = /[\u00A0\u2007\u202F\t]/g;
const BULLETS = /[\u25AA\u25E6\u25CF\u25CB\u25A0\u25A1\u27A2\u27A4\u25BA\u25B6\u2713\u2714\u00B7]/g;

export function normalizeText(input) {
  if (typeof input !== "string") return "";
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/\u00E2\u20AC\u2122|\u00E2\u20AC\u02DC/g, "'")
    .replace(/\u00E2\u20AC\u201C|\u00E2\u20AC\u201D/g, "-")
    .replace(/\u00E2\u20AC\u00A2/g, "\u2022")
    .replace(/\u00E2\u20AC\u0153|\u00E2\u20AC\u009D|\u00E2\u20AC/g, '"')
    .replace(PRIVATE_USE, "")
    .replace(PICTOGRAPHS, "")
    .replace(CONTROL, "")
    .replace(ODD_SPACES, " ")
    .replace(BULLETS, "\u2022")
    .replace(/ {2,}/g, " ")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const wordCount = (text) => (text.match(/\S+/g) ?? []).length;
