/**
 * Query-string hardening helpers for admin APIs.
 *
 * sanitizeSearchTerm strips characters that PostgREST treats as filter grammar
 * (commas, parentheses, quotes, dots), SQL LIKE wildcards (% and _) and
 * PostgREST wildcards (*), so user input cannot inject extra `.or()` clauses
 * or alter match semantics unexpectedly.
 */
export function sanitizeSearchTerm(
  raw: string | null | undefined,
  maxLength = 80
): string {
  return (raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[%_,()*\\."'`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Parse a query-string integer defensively: non-numeric, NaN, Infinity and
 * empty values fall back to the default, then clamp to [min, max].
 */
export function parseBoundedInt(
  raw: string | null | undefined,
  options: { fallback: number; min: number; max: number }
): number {
  if (raw == null || raw.trim() === "") return options.fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return options.fallback;
  return Math.min(Math.max(Math.trunc(parsed), options.min), options.max);
}

/**
 * Defensive CSV cell formatter: prevents spreadsheet formula injection
 * (cells starting with =, +, -, @, tab or carriage return) and escapes quotes.
 */
export function escapeCsvCell(value: unknown): string {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  s = s.replace(/"/g, '""');
  return `"${s}"`;
}
