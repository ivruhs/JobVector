import { wordCount } from "./text.js";

/**
 * Split a resume into small, quotable evidence units (a bullet, a sentence, a
 * skills line), each tagged with the section it came from. These are what the
 * job requirements get matched against, so they are kept short enough to
 * quote back to the user as proof.
 */

const SECTION_PATTERNS = [
  ["Summary", /^(professional\s+)?(summary|profile|objective|about( me)?)$/],
  ["Experience", /^((work|professional|relevant|employment)\s+)?(experience|history)$|^employment$|^internships?$/],
  ["Projects", /^(personal\s+|academic\s+|key\s+)?projects?$/],
  ["Skills", /^((technical|core|key)\s+)?(skills|competencies|technologies|tech stack|tools)( & tools| and tools)?$/],
  ["Education", /^education( & training| and training)?$|^academics?$/],
  ["Certifications", /^(certifications?|licen[cs]es?|courses?)( & licen[cs]es)?$/],
  ["Achievements", /^(achievements?|awards?|honou?rs?|accomplishments?)( & awards)?$/],
  ["Publications", /^publications?$/],
  ["Volunteering", /^(volunteer(ing)?|leadership)( experience)?$/],
];

const BULLET = /^(?:[•\-*–>]|\d{1,2}[.)])\s+/;
const MAX_UNIT_WORDS = 55;
const MAX_UNITS = 140;

export function detectSection(line) {
  const candidate = line.replace(/[:|]+$/, "").trim().toLowerCase();
  if (!candidate || candidate.length > 40 || wordCount(candidate) > 4) return null;
  for (const [name, pattern] of SECTION_PATTERNS) {
    if (pattern.test(candidate)) return name;
  }
  return null;
}

function splitLong(text) {
  if (wordCount(text) <= MAX_UNIT_WORDS) return [text];
  const sentences = text.split(/(?<=[.!?;])\s+(?=[A-Z0-9])/);
  const out = [];
  let current = "";
  for (const sentence of sentences) {
    const next = current ? `${current} ${sentence}` : sentence;
    if (current && wordCount(next) > MAX_UNIT_WORDS) {
      out.push(current);
      current = sentence;
    } else {
      current = next;
    }
  }
  if (current) out.push(current);
  // A single run-on sentence: fall back to fixed windows.
  return out.flatMap((piece) => {
    const words = piece.split(/\s+/);
    if (words.length <= MAX_UNIT_WORDS * 1.5) return [piece];
    const windows = [];
    for (let i = 0; i < words.length; i += MAX_UNIT_WORDS) windows.push(words.slice(i, i + MAX_UNIT_WORDS).join(" "));
    return windows;
  });
}

/**
 * Match candidates for a resume: every unit, plus each clause of a unit that
 * packs several facts ("deployed to ECS; wrote the on-call runbooks"), so one
 * fact isn't diluted by its neighbour. A clause still quotes its whole unit.
 */
export function matchCandidates(units) {
  return units.flatMap((unit) => {
    const clauses = unit.text
      .split(/;\s+/)
      .map((clause) => clause.trim())
      .filter((clause) => wordCount(clause) >= 4);
    const extra = clauses.length > 1 ? clauses.map((clause) => ({ ...unit, embedText: clause })) : [];
    return [{ ...unit, embedText: unit.text }, ...extra];
  });
}

export function segmentResume(text) {
  const units = [];
  let section = "Header";
  let buffer = "";

  const flush = () => {
    const cleaned = buffer.replace(BULLET, "").replace(/\s+/g, " ").trim();
    buffer = "";
    if (!cleaned) return;
    const words = wordCount(cleaned);
    const isListy = /[,|/]/.test(cleaned);
    // Short fragments carry no meaning on their own, except skill lists.
    if (words < 4 && !(section === "Skills" && isListy && words >= 2)) return;
    for (const piece of splitLong(cleaned)) units.push({ text: piece, section });
  };

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = detectSection(line);
    if (heading) {
      flush();
      section = heading;
      continue;
    }
    const startsNew = BULLET.test(line) || /[.!?;:]$/.test(buffer) || section === "Skills";
    if (startsNew) flush();
    buffer = buffer ? `${buffer} ${line}` : line;
  }
  flush();

  // Contact details make poor evidence and leak PII into stored reports.
  const filtered = units.filter(
    (unit) => !(unit.section === "Header" && /@|https?:\/\/|linkedin|github\.com|\+?\d[\d\s()-]{7,}/i.test(unit.text))
  );

  // Deduplicate (multi-column PDFs sometimes repeat text).
  const seen = new Set();
  const unique = filtered.filter((unit) => {
    const key = unit.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return unique.slice(0, MAX_UNITS);
}
