// Keep currency prefixes, signs, and local billing units in the cited token.
export const priceToken = /(?:[-+−]\s*)?(?:(?:US|CA|AU|NZ|HK|SG)\s*\$|[A-Z]{1,3}\$|(?:USD|CAD|AUD|NZD|EUR|GBP)\s*[$€£]?|[$€£])\s*[-+−]?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?:\s*\/(?:mo(?:nth)?|yr|year|kWh|seat|user|unit|person|license|GB|minute|hour))?/gi;

/** Reject a maximal match's unfinished number; never retry a shorter prefix. */
export function isCompletePriceToken(text: string, token: string, offset: number): boolean {
  const amount = /\d[\d,]*(?:\.\d{1,2})?/.exec(token);
  if (!amount) return false;
  const afterNumber = text.slice(offset + amount.index + amount[0].length);
  // A complete billing unit separates its following quantity from the amount.
  // Unsupported grouping/decimals and bare adjacent digits remain ambiguous.
  return !/^(?:\d|[.,]\s*\d|\s+(?:[.,]\s*)?\d)/.test(afterNumber);
}

export function hasPriceToken(text: string): boolean {
  // matchAll copies the regex state, so checking a label cannot shift extraction.
  // Even an unsupported amount marks a separately priced choice. Its checkbox
  // must not be lent to an outside price when the amount itself is excluded.
  return !text.matchAll(priceToken).next().done;
}
