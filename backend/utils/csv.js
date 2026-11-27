/**
 * Serialize a value as a CSV cell while preventing spreadsheet formula execution.
 * Leading whitespace/control characters are considered when detecting formulas.
 */
export const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[\u0000-\u0020\uFEFF]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};
