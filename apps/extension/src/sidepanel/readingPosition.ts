/** A single existing inspector text element, never an element on the source page. */
export type ReadingPosition = {
  element: HTMLElement;
  text: string;
  top: number;
  left: number;
  width: number;
  height: number;
  viewport: number[];
  focused: Element | null;
};

function viewport(): number[] {
  const visual = window.visualViewport;
  return [window.innerWidth, window.innerHeight, document.documentElement.clientWidth,
    document.documentElement.clientHeight, visual?.width ?? 0, visual?.height ?? 0,
    visual?.offsetLeft ?? 0, visual?.offsetTop ?? 0, visual?.scale ?? 1];
}

export function captureReadingPosition(panel: HTMLElement): ReadingPosition | null {
  if (document.hidden || !document.hasFocus()) return null;
  // Summary category labels survive both ordinary scans and stale-report recovery.
  // Other summary wording is eligible only outside the stale recovery state.
  const selectors = ['.summary-card .review-summary dt'];
  if (!panel.querySelector('.recovery-scan')) selectors.push('.summary-card .safe-button span',
    '.summary-card .action-scope', '.summary-card .first-step', '#summary-title', '.summary-card > p:first-of-type');
  for (const selector of selectors) for (const element of panel.querySelectorAll<HTMLElement>(selector)) {
    const text = element.textContent;
    if (!text?.trim() || !element.isConnected || getComputedStyle(element).visibility !== 'visible') continue;
    const rect = element.getBoundingClientRect();
    if (![rect.top, rect.left, rect.width, rect.height].every(Number.isFinite)
      || rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.top >= window.innerHeight
      || rect.right <= 0 || rect.left >= window.innerWidth) continue;
    return { element, text, top: rect.top, left: rect.left, width: rect.width, height: rect.height,
      viewport: viewport(), focused: document.activeElement };
  }
  return null;
}

export function preserveReadingPosition(position: ReadingPosition, stillCurrent: () => boolean): void {
  const eligible = () => stillCurrent() && !document.hidden && document.hasFocus()
    && position.element.isConnected && position.element.textContent === position.text
    && document.activeElement === position.focused
    && viewport().every((value, index) => value === position.viewport[index]);
  if (!eligible()) return;
  // The layout read includes native anchoring. Correct only the remaining displacement.
  const rect = position.element.getBoundingClientRect();
  if (!eligible() || rect.width !== position.width || rect.height !== position.height || rect.left !== position.left) return;
  const residual = rect.top - position.top;
  if (!Number.isFinite(residual) || Math.abs(residual) <= 1) return;
  window.scrollBy({ left: 0, top: residual, behavior: 'instant' });
}
