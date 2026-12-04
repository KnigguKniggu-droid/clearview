import { AUDIT_EXPORT_LIMITS, parseAuditExport, type AuditExport } from '@clearview/reporting';

type ReadReportResult = { ok: true; report: AuditExport } | { ok: false; message: string };
const tooLarge = 'This report is too large. Choose a ClearView JSON export smaller than 1 MB.';
const chooseExport = 'Choose a ClearView JSON export, or save a fresh report and try again.';

/** Translate file-reading and validation failures only at the web import boundary. */
export async function readReportFile(file: File): Promise<ReadReportResult> {
  if (file.size > AUDIT_EXPORT_LIMITS.maxBytes) return { ok: false, message: tooLarge };
  let text: string;
  try {
    text = await file.text();
  } catch {
    return { ok: false, message: 'ClearView could not read this file. Choose the file again, or save a fresh ClearView JSON export and try again.' };
  }
  if (new TextEncoder().encode(text).byteLength > AUDIT_EXPORT_LIMITS.maxBytes) return { ok: false, message: tooLarge };
  try {
    return { ok: true, report: parseAuditExport(text) };
  } catch {
    // Check syntax only after rejection. Never display or interpret raw diagnostics.
    try { JSON.parse(text); } catch {
      return { ok: false, message: `This file is not valid JSON. ${chooseExport}` };
    }
    return { ok: false, message: `This file could not be opened as a ClearView report. ${chooseExport}` };
  }
}
