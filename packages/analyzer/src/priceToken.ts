// Keep currency prefixes, signs, and local billing units in the cited token.
export const priceToken = /(?:[-+−]\s*)?(?:(?:US|CA|AU|NZ|HK|SG)\s*\$|[A-Z]{1,3}\$|(?:USD|CAD|AUD|NZD|EUR|GBP)\s*[$€£]?|[$€£])\s*[-+−]?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?(?:\s*\/(?:mo(?:nth)?|yr|year|kWh|seat|user|unit|person|license|GB|minute|hour))?/gi;

export function hasPriceToken(text: string): boolean {
  // matchAll copies the regex state, so checking a label cannot shift extraction.
  return !text.matchAll(priceToken).next().done;
}
