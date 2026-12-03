/**
 * Display-only formatter for incorrectly encoded ASCII degree symbols
 * (e.g., `90o`, `45o`, `60o`, `250oC`, `4000oF`, `-205oC`).
 *
 * Strictly leaves original stored question bank text untouched and only
 * converts unambiguous angular or temperature notations (never chemistry
 * formulas like `H2O` or general letters `o` / `O`).
 */
export function formatDegreeSymbols(text: string): string {
  if (!text) return text;

  // 1. Unambiguous temperature notation: `-?123(.4)?oC` or `oF` not preceded by a letter and not followed by word chars
  let formatted = text.replace(
    /(?<![A-Za-z])(-?\d+(?:\.\d+)?)o([CF])(?![A-Za-z0-9])/g,
    '$1°$2'
  );

  // 2. Unambiguous angular / degree-value notation: `123(.4)?o` not preceded by a letter and ending at boundary
  formatted = formatted.replace(
    /(?<![A-Za-z])(\d+(?:\.\d+)?)o(?=$|[\s.,;?)/\-–—\u0A80-\u0AFF])/g,
    '$1°'
  );

  return formatted;
}
