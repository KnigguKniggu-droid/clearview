// Explicit-role catalog for image policy and conservative control ownership.
// This is not a computed browser accessibility-tree role.
// Concrete roles: ARIA 1.2 REC (2023-06-06), ARIA 1.3 WD additions (2026-06-04),
// Graphics ARIA 1.0 REC (2018-10-02), DPUB-ARIA 1.1 REC (2025-06-12).
// https://www.w3.org/TR/wai-aria-1.2/#role_definitions
// https://www.w3.org/TR/2026/WD-wai-aria-1.3-20260604/
// https://www.w3.org/TR/graphics-aria-1.0/ https://www.w3.org/TR/dpub-aria-1.1/
// Abstract tokens are absent. Recognized non-image roles still take precedence
// over a later presentation token. Browser support can differ from this catalog.
const concreteRoles = new Set(`
  alert alertdialog application article banner blockquote button caption cell checkbox
  code columnheader combobox complementary contentinfo definition deletion dialog directory document
  emphasis feed figure form generic grid gridcell group heading img insertion link list
  listbox listitem log main marquee math meter menu menubar menuitem menuitemcheckbox
  menuitemradio navigation none note option paragraph presentation progressbar radio radiogroup
  region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status
  strong subscript superscript switch tab table tablist tabpanel term textbox time timer
  toolbar tooltip tree treegrid treeitem
  comment image mark sectionfooter sectionheader suggestion
  graphics-document graphics-object graphics-symbol
  doc-abstract doc-acknowledgments doc-afterword doc-appendix doc-backlink doc-biblioentry
  doc-bibliography doc-biblioref doc-chapter doc-colophon doc-conclusion doc-cover doc-credit
  doc-credits doc-dedication doc-endnote doc-endnotes doc-epigraph doc-epilogue doc-errata
  doc-example doc-footnote doc-foreword doc-glossary doc-glossref doc-index doc-introduction
  doc-noteref doc-notice doc-pagebreak doc-pagefooter doc-pageheader doc-pagelist doc-part
  doc-preface doc-prologue doc-pullquote doc-qna doc-subtitle doc-tip doc-toc
`.trim().split(/\s+/));

// ARIA 1.2 globals plus the three ARIA 1.3 WD additions. Presence matters even
// for empty, false or unresolved values; descriptions do not become names.
const globalAttributes = `
  aria-atomic aria-busy aria-controls aria-current aria-describedby aria-details aria-disabled
  aria-dropeffect aria-errormessage aria-flowto aria-grabbed aria-haspopup aria-hidden aria-invalid
  aria-keyshortcuts aria-label aria-labelledby aria-live aria-owns aria-relevant aria-roledescription
  aria-braillelabel aria-brailleroledescription aria-description
`.trim().split(/\s+/);

export function firstRecognizedRole(element: Element): string | undefined {
  const tokens = (element.getAttribute('role') ?? '').replace(/[A-Z]/g, letter => letter.toLowerCase()).split(/[\t\n\f\r ]+/);
  return tokens.find(token => concreteRoles.has(token));
}

export function imagePresentationState(element: Element): { exempt: boolean; conflict: boolean; hasFocusSetting: boolean } {
  const role = firstRecognizedRole(element);
  const alt = element.getAttribute('alt');
  const emptyAlt = alt !== null && alt.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '') === '';
  const decorativeMarker = role === 'none' || role === 'presentation' || role === undefined && emptyAlt;
  // HTML integer parsing accepts a signed digit prefix. Negative tabindex also
  // matters; reading the attribute avoids moving focus or confusing absent/-1.
  const hasFocusSetting = /^[\t\n\f\r ]*[+-]?[0-9]/.test(element.getAttribute('tabindex') ?? '');
  const hasGlobalAria = globalAttributes.some(attribute => element.hasAttribute(attribute));
  const conflict = decorativeMarker && (hasFocusSetting || hasGlobalAria);
  return { exempt: decorativeMarker && !conflict, conflict, hasFocusSetting };
}
