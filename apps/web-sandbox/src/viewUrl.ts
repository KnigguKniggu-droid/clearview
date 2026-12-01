export type View = 'workspace' | 'report' | 'install';

export function readView(search: string): View {
  const value = new URLSearchParams(search).get('view');
  return value === 'install' || value === 'report' ? value : 'workspace';
}

export function viewUrl(href: string, view: View): string {
  const url = new URL(href);
  if (view === 'workspace') url.searchParams.delete('view');
  else url.searchParams.set('view', view);
  // A source/inspector fragment from the previous view may not exist here.
  url.hash = '';
  return `${url.pathname}${url.search}`;
}
