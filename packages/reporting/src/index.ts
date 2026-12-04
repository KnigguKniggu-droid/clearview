import type { AuditReport } from '@clearview/analyzer';
import type { AuditExport, AuditExportMetadata } from './types';
import { AUDIT_EXPORT_LIMITS, assertByteLimit, objectFields, validateEnvelope } from './validation';

export type { AuditExport, AuditExportMetadata, AuditExportSource } from './types';
export { AUDIT_EXPORT_LIMITS } from './validation';
export { formatAuditMarkdown } from './markdown';
export { formatRestoreNotice } from './restoreNotice';

export function createAuditExport(report: AuditReport, meta: AuditExportMetadata): AuditExport {
  const metadata = objectFields(meta, 'metadata', ['sourceLabel', 'sourceKind'], ['origin']);
  const result = validateEnvelope({
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    source: { label: metadata.sourceLabel, kind: metadata.sourceKind, ...(metadata.origin === undefined ? {} : { origin: metadata.origin }) },
    report
  });
  assertByteLimit(JSON.stringify(result, null, 2));
  return result;
}

export function parseAuditExport(text: string): AuditExport {
  if (typeof text !== 'string') throw new Error('Audit export must be JSON text.');
  assertByteLimit(text);
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('Audit export is not valid JSON. Choose a ClearView JSON export file.'); }
  return validateEnvelope(parsed);
}

/** Preserve the saved envelope while keeping JSON within the import byte limit. */
export function serializeAuditExport(value: AuditExport): string {
  const validated = validateEnvelope(value);
  const readable = JSON.stringify(validated, null, 2);
  if (new TextEncoder().encode(readable).byteLength <= AUDIT_EXPORT_LIMITS.maxBytes) return readable;
  const compact = JSON.stringify(validated);
  assertByteLimit(compact);
  return compact;
}
