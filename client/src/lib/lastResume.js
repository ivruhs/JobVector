// The last resume a person used, kept only in this browser tab (sessionStorage),
// so comparing one resume with several postings doesn't mean uploading it each
// time. It never goes to the server and is cleared on sign-out or tab close.
const KEY = "jobvector:last-resume";

export function loadLastResume() {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return value && typeof value.text === "string" ? value : null;
  } catch {
    return null;
  }
}

export function saveLastResume(resume) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ text: resume.text, fileName: resume.fileName, pages: resume.pages }));
  } catch {
    // Storage full or blocked: the convenience is optional.
  }
}

export function clearLastResume() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
