import { useEffect, useRef } from 'react';
import { ArrowDownToLine, ChevronDown, FileJson, FileText } from 'lucide-react';

interface ExportMenuProps {
  disabled: boolean;
  onExport: (format: 'json' | 'markdown') => void;
}

export function ExportMenu({ disabled, onExport }: ExportMenuProps) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const ownerDocument = element.ownerDocument;
    const dismissOutside = (event: PointerEvent) => {
      if (element.open && event.target instanceof Node && !element.contains(event.target)) element.open = false;
    };
    ownerDocument.addEventListener('pointerdown', dismissOutside, true);
    return () => ownerDocument.removeEventListener('pointerdown', dismissOutside, true);
  }, []);

  function select(format: 'json' | 'markdown') {
    if (disabled) return;
    if (menu.current) menu.current.open = false;
    summary.current?.focus();
    onExport(format);
  }

  return <details ref={menu} className="export-menu" onKeyDown={event => {
    if (event.key !== 'Escape' || !event.currentTarget.open) return;
    event.preventDefault();
    event.currentTarget.open = false;
    summary.current?.focus();
  }} onBlur={event => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
  }}>
    <summary ref={summary} className="secondary-button" aria-label="Export report"><ArrowDownToLine size={16} /><span>Export report</span><ChevronDown size={13} /></summary>
    <div>
      <button type="button" disabled={disabled} onClick={() => select('json')}><FileJson size={16} />JSON · Reopen in ClearView</button>
      <button type="button" disabled={disabled} onClick={() => select('markdown')}><FileText size={16} />Markdown · Read and share</button>
    </div>
  </details>;
}
