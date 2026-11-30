const DIGITS: Record<string, string> = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };

/** A matching copy only. Callers retain the exact original transcript separately. */
export function normalizeRegionalText(input: string): string {
  return input.normalize("NFKC")
    .replace(/[०-९]/g, (digit) => DIGITS[digit] ?? digit)
    .toLocaleLowerCase("en-IN")
    .replace(/[’']/g, "'")
    .replace(/[।,!?;:()[\]{}"`~_\-/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
