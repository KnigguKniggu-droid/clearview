import { isVisible, visibleText } from './dom';
import { hasPriceToken } from './priceToken';

export const AMBIGUOUS_PRICE_CHOICE_REASON = 'This price cannot be linked to one choice. Check the page before choosing.';

export interface PriceChoice {
  context: HTMLElement;
  kind: 'none' | 'unique' | 'ambiguous';
  checkbox: HTMLInputElement | null;
}

function priceContext(element: HTMLElement): HTMLElement {
  const row = element.closest<HTMLElement>('label, [data-charge], [data-price-row], tr, li');
  if (row) return row;
  if (['SPAN', 'STRONG', 'B', 'EM', 'SMALL'].includes(element.tagName) && element.parentElement) return element.parentElement;
  return element;
}

/** Resolve choice identity only; this does not authorize a repair or prove a bill. */
export function resolvePriceChoice(element: HTMLElement): PriceChoice {
  const context = priceContext(element);
  const result = (kind: PriceChoice['kind'], checkbox: HTMLInputElement | null = null): PriceChoice => ({ context, kind, checkbox });
  const boxes = Array.from(context.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  // A nested row can narrow price text, but cannot override its enclosing label.
  const label = element.closest('label');
  if (label) {
    const candidates = new Set([...boxes, ...label.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]);
    const control = label.control;
    if (label.hasAttribute('for')) {
      const scope = label.getRootNode() as ParentNode;
      const matches = [...scope.querySelectorAll<HTMLElement>('[id]')].filter(node => node.id === label.htmlFor);
      if (!control || matches.length !== 1 || matches[0] !== control) return result('ambiguous');
    }
    if (control?.tagName === 'INPUT' && (control as HTMLInputElement).type === 'checkbox') {
      // Native label.control chooses one control even in malformed broad labels.
      if ([...candidates].some(candidate => candidate !== control)) return result('ambiguous');
      return result('unique', control as HTMLInputElement);
    }
    return result(candidates.size ? 'ambiguous' : 'none');
  }
  if (boxes.length > 1) return result('ambiguous');
  if (!boxes.length) return result('none');
  const checkbox = boxes[0];
  // A separately priced label bounds that choice. An outside row price must
  // not inherit its state merely because no second checkbox is nearby.
  const separatelyPriced = Array.from(checkbox.labels ?? []).some(ownedLabel => !ownedLabel.contains(element)
    && isVisible(ownedLabel) && hasPriceToken(visibleText(ownedLabel)));
  return separatelyPriced ? result('ambiguous') : result('unique', checkbox);
}
