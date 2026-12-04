import type { AuditReport } from '@clearview/analyzer';

export const PAGE_LOADING_NOTE = 'The page was still loading when scanned. These results cover the content available then. After loading finishes, select the scan button to start a new scan.';

export type GuardAction = 'scan' | 'apply' | 'revert' | 'locate';
export type OperationResult = { action: 'apply'; applied: number; appliedNodes: number; skipped: number; conflicted: number } | { action: 'revert'; restored: number; conflicted: number; detached: number };
export interface GuardRequest {
  source: 'clearview-panel';
  action: GuardAction;
  documentToken?: string;
  reportId?: string;
  clearviewId?: string;
  findingIds?: string[];
}
export type LocateStaleDiagnostic = {
  phase: 'before-highlight' | 'after-highlight';
  category: 'report-identity' | 'source-binding' | 'url' | 'automatic-evidence' | 'price-evidence' | 'repair-state';
};
export type GuardResponse = {
  ok: true;
  documentToken: string;
  reportId: string;
  url: string;
  title: string;
  report: AuditReport;
  pageLoading?: boolean;
  operation?: OperationResult;
  selectedMonthlyOptionIds: string[];
  removedMonthlyOptionIds: string[];
} | { ok: false; error: string; code: 'STALE_REPORT'; locateStale?: LocateStaleDiagnostic }
  | { ok: false; error: string; code?: 'PAGE_CHANGED' | 'PAGE_NOT_READY' | 'SOURCE_CLIPPED'; locateStale?: never };

export function isGuardRequest(value: unknown): value is GuardRequest {
  if (typeof value !== 'object' || value === null) return false;
  const request = value as Record<string, unknown>;
  if (request.source !== 'clearview-panel' || !['scan', 'apply', 'revert', 'locate'].includes(String(request.action))) return false;
  if (request.action !== 'scan' && typeof request.documentToken !== 'string') return false;
  if (request.action === 'apply' && (typeof request.reportId !== 'string' || !Array.isArray(request.findingIds) || request.findingIds.length > 10000 || !request.findingIds.every(id => typeof id === 'string'))) return false;
  if (request.action === 'locate' && (typeof request.reportId !== 'string' || request.reportId.length === 0 || typeof request.clearviewId !== 'string' || !/^cv-\d+$/.test(request.clearviewId))) return false;
  return true;
}
