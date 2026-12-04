/** Counts describe individual recorded property outcomes, not unique page items. */
export function formatRestoreNotice({ restored, conflicted, detached }: { restored: number; conflicted: number; detached: number }): string {
  const clauses = [restored > 0 ? `ClearView undid ${restored} of its changes.` : 'ClearView did not undo any of its changes.'];
  if (conflicted > 0) clauses.push(`It kept ${conflicted} later page ${conflicted === 1 ? 'change' : 'changes'}.`);
  if (detached > 0) clauses.push(`It skipped ${detached} of its changes because the affected page content is no longer available.`);
  return clauses.join(' ');
}
