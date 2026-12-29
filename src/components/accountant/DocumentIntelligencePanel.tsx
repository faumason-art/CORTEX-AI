"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Download, GitCompareArrows, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  compareDocuments,
  detectDocumentKind,
  DOCUMENT_KIND_LABELS,
  MAX_UPLOAD_BYTES,
  processDocumentFile,
  releaseOriginalDocument,
  type DocumentComparison,
  type ProcessedDocument,
} from "@/lib/accountant/documents";
import {
  deleteOriginalDocument,
  loadOriginalDocument,
  saveOriginalDocument,
  type StoredOriginal,
} from "@/lib/accountant/document-store";
import {
  AssumptionList,
  Callout,
  EvidenceBadge,
  Panel,
  SectionIntro,
  TABLE_CLASS,
  TD_CLASS,
  TD_NUM,
  TH_CLASS,
  EmptyState,
} from "./ui";
import { formatDateTime, useAccountantWorkspace } from "./workspace-context";
import { useEffect } from "react";

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const ACCEPT =
  ".pdf,.xlsx,.xlsm,.xls,.csv,.docx,.txt,.md,.json,.tsv,application/pdf,text/csv,text/plain";

export function DocumentIntelligencePanel() {
  const { userId, addRecord, removeRecord } = useAccountantWorkspace();
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [documents, setDocuments] = useState<ProcessedDocument[]>([]);
  const [originals, setOriginals] = useState<StoredOriginal[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "warn" | "success"; text: string } | null>(null);
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [comparison, setComparison] = useState<DocumentComparison | null>(null);
  const [recordIds, setRecordIds] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!userId || typeof indexedDB === "undefined") return;
      const ids = await listStoredOriginals(userId);
      const loaded: StoredOriginal[] = [];
      for (const id of ids) {
        const item = await loadOriginalDocument(id, userId);
        if (item) loaded.push(item);
      }
      if (active) setOriginals(loaded);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const handleFiles = async (fileList: FileList | null) => {
    const files = fileList ? Array.from(fileList) : [];
    if (!files.length) return;
    setBusy(true);
    setNotice(null);
    const added: ProcessedDocument[] = [];
    for (const file of files.slice(0, 8)) {
      try {
        const processed = await processDocumentFile(file, userId);
        added.push(processed);
        if (file.size <= MAX_UPLOAD_BYTES && detectDocumentKind(file.name, file.type) !== "unsupported") {
          const stored: StoredOriginal = {
            id: processed.id,
            userId,
            name: processed.name,
            mimeType: processed.mimeType,
            size: processed.size,
            blob: file,
            fingerprint: processed.fingerprint,
            savedAt: new Date().toISOString(),
          };
          const saved = await saveOriginalDocument(stored);
          if (saved) {
            setOriginals((prev) => [stored, ...prev.filter((item) => item.id !== stored.id)].slice(0, 20));
          }
        }
        const recordId = addRecord({
          kind: "document",
          title: `Document — ${processed.name}`,
          summary: `${DOCUMENT_KIND_LABELS[processed.kind]} · ${formatBytes(processed.size)} · ${processed.numericSummary.count} numeric values found`,
          data: {
            id: processed.id,
            kind: processed.kind,
            size: processed.size,
            mimeType: processed.mimeType,
            signals: processed.signals,
            numericSummary: processed.numericSummary,
            uploadedAt: processed.uploadedAt,
          },
        });
        if (recordId) {
          setRecordIds((prev) => ({ ...prev, [processed.id]: recordId }));
        }
      } catch {
        setNotice({ tone: "warn", text: `Could not process ${file.name}. The file may be unsupported or unreadable.` });
      }
    }
    setDocuments((prev) => [...added, ...prev]);
    setBusy(false);
    if (added.length) {
      setNotice({
        tone: "added" in {} ? "info" : "success",
        text: `${added.length} document${added.length === 1 ? "" : "s"} processed. Extraction is heuristic and should be checked against the original.`,
      });
      if (!leftId && added[0]) setLeftId(added[0].id);
      if (!rightId && added[1]) setRightId(added[1].id);
    }
    if (fileInput.current) fileInput.current.value = "";
  };

  const removeDocument = async (doc: ProcessedDocument) => {
    await deleteOriginalDocument(doc.id);
    releaseOriginalDocument(doc.id);
    setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
    setOriginals((prev) => prev.filter((item) => item.id !== doc.id));
    const recordId = recordIds[doc.id];
    if (recordId) removeRecord(recordId);
    if (leftId === doc.id) setLeftId("");
    if (rightId === doc.id) setRightId("");
    setComparison(null);
  };

  const downloadOriginal = useCallback((original: StoredOriginal) => {
    const url = URL.createObjectURL(original.blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = original.name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }, []);

  const runComparison = () => {
    const left = documents.find((doc) => doc.id === leftId);
    const right = documents.find((doc) => doc.id === rightId);
    if (!left || !right || left.id === right.id) {
      setNotice({ tone: "warn", text: "Choose two different processed documents to compare." });
      setComparison(null);
      return;
    }
    const result = compareDocuments(
      { record: left, sheets: left.sheets },
      { record: right, sheets: right.sheets },
    );
    setComparison(result);
    setNotice(null);
  };

  const totalSignals = useMemo(
    () => documents.reduce((sum, doc) => sum + doc.signals.length, 0),
    [documents],
  );

  return (
    <div>
      <SectionIntro
        eyebrow="Document Intelligence"
        title="Upload, extract and compare financial documents"
        description="Process PDF, spreadsheet, CSV, Word and text documents in your browser. Original files are preserved unmodified in this browser's private storage for your account. Extraction and numeric summaries are heuristic aids, not audited results."
      />

      <div className="space-y-5">
        <Panel
          title="Upload documents"
          subtitle={`Accepted: PDF, XLSX/XLS, CSV, DOCX, TXT/MD/JSON · maximum ${formatBytes(MAX_UPLOAD_BYTES)} per file`}
        >
          <div
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void handleFiles(event.dataTransfer.files);
            }}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-50/80 text-emerald-700">
              <Upload size={18} />
            </div>
            <p className="mt-3 text-[13px] font-medium text-slate-700">
              {busy ? "Processing documents…" : "Drop files here or choose files to process"}
            </p>
            <p className="mt-1 max-w-md text-[11.5px] leading-relaxed text-slate-500">
              Files are read locally in the browser. Nothing is uploaded to a server or sent to an AI provider.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Upload size={13} /> Choose files
            </button>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              onChange={(event) => void handleFiles(event.target.files)}
            />
          </div>
          {notice && (
            <div className="mt-4">
              <Callout tone={notice.tone === "success" ? "success" : notice.tone === "warn" ? "warn" : "info"}>
                {notice.text}
              </Callout>
            </div>
          )}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Processed</p>
              <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{documents.length}</p>
            </div>
            <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Financial signals</p>
              <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{totalSignals}</p>
            </div>
            <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Originals retained</p>
              <p className="mt-1.5 text-[19px] font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{originals.length}</p>
            </div>
          </div>
        </Panel>

        {documents.length === 0 ? (
          <Panel title="Processed documents">
            <EmptyState>
              No documents processed in this session. Add a financial report, bank statement, invoice, budget or spreadsheet to extract text, signals and numeric summaries.
            </EmptyState>
          </Panel>
        ) : (
          <div className="space-y-4">
            {documents.map((doc) => (
              <Panel
                key={doc.id}
                title={`${doc.name}`}
                subtitle={`${DOCUMENT_KIND_LABELS[doc.kind]} · ${formatBytes(doc.size)} · uploaded ${formatDateTime(doc.uploadedAt)}`}
                actions={
                  <button
                    type="button"
                    onClick={() => void removeDocument(doc)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  {doc.truncated && <EvidenceBadge level="UNKNOWN" />}
                  {doc.signals.slice(0, 10).map((signal) => (
                    <span
                      key={signal}
                      className="rounded-full border border-emerald-500/25 bg-emerald-50/60 px-2 py-0.5 text-[10px] text-emerald-800"
                    >
                      {signal}
                    </span>
                  ))}
                </div>
                {doc.warnings.length > 0 && (
                  <div className="mt-3">
                    <Callout tone="warn" title="Extraction notes">
                      <ul className="space-y-1">
                        {doc.warnings.map((warning, i) => (
                          <li key={i}>• {warning}</li>
                        ))}
                      </ul>
                    </Callout>
                  </div>
                )}
                <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
                  <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Numeric values</p>
                    <p className="mt-1.5 text-[17px] font-semibold tabular-nums tracking-[-0.015em] text-slate-900">{doc.numericSummary.count}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Numeric total</p>
                    <p className="mt-1.5 text-[17px] font-semibold tabular-nums tracking-[-0.015em] text-slate-900">{doc.numericSummary.total.toLocaleString()}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Pages</p>
                    <p className="mt-1.5 text-[17px] font-semibold tabular-nums tracking-[-0.015em] text-slate-900">{doc.pages ?? "—"}</p>
                  </div>
                  <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Sheets</p>
                    <p className="mt-1.5 text-[17px] font-semibold tabular-nums tracking-[-0.015em] text-slate-900">{doc.sheets.length}</p>
                  </div>
                </div>

                {doc.sheets.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {doc.sheets.slice(0, 2).map((sheet) => (
                      <div key={sheet.name} className="overflow-hidden rounded-xl border border-slate-200/70">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-3.5 py-2">
                          <p className="text-[12px] font-semibold text-slate-700">{sheet.name}</p>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
                            {sheet.rowCount} rows · {sheet.columnCount} columns
                          </p>
                        </div>
                        <div className="max-h-64 overflow-auto">
                          <table className={TABLE_CLASS}>
                            <thead>
                              <tr>
                                {sheet.headers.slice(0, 8).map((header, i) => (
                                  <th key={i} className={TH_CLASS}>{header}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {sheet.rows.slice(0, 8).map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                  {sheet.headers.slice(0, 8).map((header) => (
                                    <td
                                      key={header}
                                      className={cn(
                                        typeof row[header] === "number" ? TD_NUM : TD_CLASS,
                                      )}
                                    >
                                      {String(row[header] ?? "")}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {doc.extractedText && (
                  <details className="mt-4 rounded-xl border border-slate-200/70 bg-white/60 px-3.5 py-3">
                    <summary className="cursor-pointer font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
                      Extracted text preview
                    </summary>
                    <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-slate-600">
                      {doc.extractedText.slice(0, 2000)}
                    </pre>
                  </details>
                )}
              </Panel>
            ))}
          </div>
        )}

        <Panel
          title="Compare two documents"
          subtitle="Compare numeric totals, extracted signals and financial columns across two processed files."
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-1.5 block font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
                Document A
              </span>
              <select
                value={leftId}
                onChange={(event) => setLeftId(event.target.value)}
                className="w-full rounded-lg border border-slate-200/90 bg-white/85 px-3 py-2 text-[12px] text-slate-700 outline-none focus:border-emerald-500/50"
              >
                <option value="">Select document…</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>{doc.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-slate-500">
                Document B
              </span>
              <select
                value={rightId}
                onChange={(event) => setRightId(event.target.value)}
                className="w-full rounded-lg border border-slate-200/90 bg-white/85 px-3 py-2 text-[12px] text-slate-700 outline-none focus:border-emerald-500/50"
              >
                <option value="">Select document…</option>
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>{doc.name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={runComparison}
              disabled={documents.length < 2}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-[11.5px] font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <GitCompareArrows className="h-3.5 w-3.5" /> Compare
            </button>
          </div>
          {documents.length < 2 && (
            <p className="mt-2 text-[11.5px] text-slate-400">
              Process at least two documents to enable comparison.
            </p>
          )}
        </Panel>

        {comparison && (
          <Panel title={`Comparison — ${comparison.names[0]} vs ${comparison.names[1]}`}>
            <div className="overflow-x-auto">
              <table className={TABLE_CLASS}>
                <thead>
                  <tr>
                    <th className={TH_CLASS}>Measure</th>
                    <th className={cn(TH_CLASS, "text-right")}>Document A</th>
                    <th className={cn(TH_CLASS, "text-right")}>Document B</th>
                    <th className={cn(TH_CLASS, "text-right")}>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.numeric.map((row) => (
                    <tr key={row.label}>
                      <td className={TD_CLASS}>{row.label}</td>
                      <td className={TD_NUM}>{row.left === null ? "—" : row.left.toLocaleString()}</td>
                      <td className={TD_NUM}>{row.right === null ? "—" : row.right.toLocaleString()}</td>
                      <td
                        className={cn(
                          TD_NUM,
                          row.change !== null && row.change > 0 && "text-emerald-700",
                          row.change !== null && row.change < 0 && "text-rose-600",
                        )}
                      >
                        {row.change === null ? "—" : row.change.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Shared signals</p>
                <p className="mt-1.5 text-[12px] text-slate-600">{comparison.sharedSignals.join(", ") || "None"}</p>
              </div>
              <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Only in A</p>
                <p className="mt-1.5 text-[12px] text-slate-600">{comparison.onlyLeft.join(", ") || "None"}</p>
              </div>
              <div className="rounded-[18px] border border-slate-900/[0.07] bg-white/70 px-4 py-4">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.11em] text-slate-500">Only in B</p>
                <p className="mt-1.5 text-[12px] text-slate-600">{comparison.onlyRight.join(", ") || "None"}</p>
              </div>
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">{comparison.note}</p>
          </Panel>
        )}

        {originals.length > 0 && (
          <Panel
            title="Retained original files"
            subtitle="Unmodified originals stored locally in IndexedDB and scoped to your account. Download to verify extracted figures against the source."
          >
            <div className="space-y-2">
              {originals.map((original) => (
                <div
                  key={original.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-medium text-slate-700">{original.name}</p>
                    <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-slate-500">
                      {formatBytes(original.size)} · saved {formatDateTime(original.savedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadOriginal(original)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                  >
                    <Download className="h-3.5 w-3.5" /> Original
                  </button>
                </div>
              ))}
            </div>
          </Panel>
        )}

        <AssumptionList
          assumptions={[
            "Files are processed locally in the browser for the signed-in user's own workspace only.",
            "Numeric summaries sum detected numeric tokens and may include dates, account numbers or header noise.",
            "Original uploads are kept unmodified in browser IndexedDB; clearing site data removes them.",
          ]}
          limitations={[
            "Extraction is heuristic and does not read scanned image-only PDFs without a text layer.",
            "Document comparison is indicative only and requires manual reconciliation to source documents.",
          ]}
        />
      </div>
    </div>
  );
}

async function listStoredOriginals(userId: string): Promise<string[]> {
  const { listOriginalIdsForUser } = await import("@/lib/accountant/document-store");
  return listOriginalIdsForUser(userId);
}
