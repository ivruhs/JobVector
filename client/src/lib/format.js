const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export const formatDate = (value) => dateFormat.format(new Date(value));
export const formatDateTime = (value) => `${dateFormat.format(new Date(value))}, ${timeFormat.format(new Date(value))}`;

export const KIND_LABEL = { required: "Required", preferred: "Preferred", responsibility: "Duty" };
export const MATCH_LABEL = { strong: "Shown", partial: "Partly shown", missing: "Not found" };
export const SEVERITY_LABEL = { critical: "Critical", moderate: "Moderate", minor: "Minor" };

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
