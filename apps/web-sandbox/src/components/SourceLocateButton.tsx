import { useEffect, useId, useRef, type ButtonHTMLAttributes } from 'react';

export type SourceLocateContext = { commitmentId: string };
export type LocateSource = (id: string, trigger: HTMLButtonElement, context?: SourceLocateContext) => void;
export type SourceLocateError = { trigger: HTMLButtonElement; message: string; canReveal: () => boolean };

function revealFeedback(trigger: HTMLElement, message: HTMLElement) {
  const buttonRect = trigger.getBoundingClientRect();
  const messageRect = message.getBoundingClientRect();
  const top = Math.min(buttonRect.top, messageRect.top);
  const bottom = Math.max(buttonRect.bottom, messageRect.bottom);
  let clipTop = 0;
  let clipBottom = window.innerHeight;
  for (let parent = message.parentElement; parent; parent = parent.parentElement) {
    if (!/(auto|scroll|hidden|clip)/.test(getComputedStyle(parent).overflowY)) continue;
    const rect = parent.getBoundingClientRect();
    clipTop = Math.max(clipTop, rect.top + parent.clientTop);
    clipBottom = Math.min(clipBottom, rect.top + parent.clientTop + parent.clientHeight);
  }
  // Do not hide the focused control to force an oversized message into view.
  if (bottom > top && bottom - top <= clipBottom - clipTop && (top < clipTop || bottom > clipBottom)) {
    message.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
}

export function SourceLocateButton({ sourceId, commitmentId, onLocate, feedback, children, ...buttonProps }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  sourceId: string; commitmentId?: string; onLocate: LocateSource; feedback?: SourceLocateError | null;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const errorId = useId();
  const failure = feedback?.trigger === button.current ? feedback : null;
  useEffect(() => {
    if (!failure || !message.current || !failure.trigger.isConnected || !failure.canReveal() || document.activeElement !== failure.trigger) return;
    revealFeedback(failure.trigger, message.current);
  }, [failure]);
  return <>
    <button {...buttonProps} ref={button} data-cv-source={sourceId} aria-describedby={failure ? errorId : undefined} onClick={event => {
      if (commitmentId !== undefined) onLocate(sourceId, event.currentTarget, { commitmentId });
      else onLocate(sourceId, event.currentTarget);
    }}>{children}</button>
    {failure && <p ref={message} id={errorId} className="source-location-error" role="alert" aria-atomic="true">{failure.message}</p>}
  </>;
}
