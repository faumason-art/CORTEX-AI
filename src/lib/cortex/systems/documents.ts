/**
 * Shared investigation document adapter for all seven CORTEX systems.
 *
 * Documents are processed in the browser (PDF, XLSX/XLS, CSV, DOCX, TXT/JSON)
 * and only sanitised, bounded extracts are sent to the investigation endpoint.
 * Document content is user-supplied evidence: it is recorded as ASSUMED until
 * independently corroborated, never promoted to VERIFIED.
 */
import type { EvidenceLevel } from "../core";
import type { EvidenceRecord, IntelligenceSystemSlug, InvestigationDocument } from "./types";
import { makeEvidence, sanitizeExternalText, unknownEvidence } from "./evidence";

export const MAX_INVESTIGATION_DOCUMENTS = 8;
export const MAX_DOCUMENT_TEXT = 12_000;

const SUPPORTED_KINDS = new Set(["pdf", "xlsx", "xls", "csv", "docx", "txt", "text", "md", "json", "other"]);

const SYSTEM_KEYWORDS: Record<IntelligenceSystemSlug, RegExp> = {
  market: /\b(market|sale|sold|median|rent|rental|tenant|vacancy|demand|supply|suburb|population|price|valuation|market rent)\b/i,
  financial: /\b(income|expense|expenses|revenue|profit|loss|cash|interest|loan|mortgage|budget|gst|tax|depreciation|surplus|deficit|balance|account|financial)\b/i,
  legal: /\b(legal|law|regulation|regulatory|consent|zoning|title|easement|covenant|lease|tenancy|contract|clause|compliance|permit|planning rule)\b/i,
  development: /\b(development|construct|construction|site|land|consent|build|buildings|dwellings|resource consent|infrastructure|feasibility|programme|contractor|architect)\b/i,
  marketing: /\b(marketing|brand|promotion|audience|buyer|buyers|sales campaign|listing|channel|media|lead|positioning|target market)\b/i,
  investment: /\b(investment|yield|return|irr|npv|roi|equity|cap rate|capitalisation|rental yield|cash flow|asking price|purchase price|valuation|holding)\b/i,
  challenge: /\b(assumption|assumptions|risk|risks|warning|warnings|discrepancy|difference|variance|uncertain|estimate|estimated|forecast|projection)\b/i,
};

function clampText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return sanitizeExternalText(value, maxLength).text.slice(0, maxLength);
}

function safeName(value: unknown): string {
  if (typeof value !== "string") return "Untitled document";
  const base = value.replace(/^.*[\\/]/, "").replace(/[^\w .()\-]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, 160) || "Untitled document";
}

function safeRows(value: unknown): string[][] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 40).map((row) =>
    Array.isArray(row)
      ? row.slice(0, 24).map((cell) => clampText(cell, 240))
      : [clampText(row, 240)],
  );
}

function safeSheets(value: unknown): Array<{ name: string; rows: string[][] }> {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 4).map((sheet, index) => {
    const record = sheet && typeof sheet === "object" ? (sheet as Record<string, unknown>) : {};
    return {
      name: safeName(record.name ?? `Sheet ${index + 1}`),
      rows: safeRows(record.rows),
    };
  });
}

function safeList(value: unknown, maxLength: number, maxItems = 12): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, maxItems)
    .map((item) => clampText(item, maxLength))
    .filter(Boolean);
}

/** Normalises untrusted request documents into bounded, screened records. */
export function normaliseInvestigationDocuments(raw: unknown): InvestigationDocument[] {
  if (!Array.isArray(raw)) return [];
  const docs: InvestigationDocument[] = [];
  for (const item of raw.slice(0, MAX_INVESTIGATION_DOCUMENTS)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const name = safeName(record.name);
    const rawKind = typeof record.kind === "string" ? record.kind.toLowerCase() : "other";
    const kind = SUPPORTED_KINDS.has(rawKind) ? rawKind : "other";
    const text = clampText(record.extractedText, MAX_DOCUMENT_TEXT);
    const sheets = safeSheets(record.sheets);
    const warnings = safeList(record.warnings, 320);
    const signals = safeList(record.signals, 160);
    const hasContent = Boolean(text.trim() || sheets.some((sheet) => sheet.rows.length));
    if (!hasContent) warnings.push("No machine-readable content was available from this document.");
    if (record.truncated === true) warnings.push("Document extraction was truncated before the full content was processed.");
    docs.push({
      id: clampText(record.id, 80) || `doc-${docs.length + 1}`,
      name,
      kind,
      mimeType: clampText(record.mimeType, 120) || undefined,
      size: typeof record.size === "number" && Number.isFinite(record.size) ? Math.max(0, record.size) : undefined,
      extractedText: text,
      sheets,
      signals,
      warnings: Array.from(new Set(warnings)).slice(0, 12),
      truncated: record.truncated === true,
      fingerprint: clampText(record.fingerprint, 128) || undefined,
      originalAvailable: record.originalAvailable === true,
    });
  }
  return docs;
}

function documentLines(document: InvestigationDocument): string[] {
  const lines: string[] = [];
  for (const sheet of document.sheets) {
    for (const row of sheet.rows) {
      const line = row.filter(Boolean).join(" | ").trim();
      if (line) lines.push(`[${sheet.name}] ${line}`);
    }
  }
  for (const line of document.extractedText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed) lines.push(trimmed);
  }
  return lines;
}

function excerptForSystem(document: InvestigationDocument, system: IntelligenceSystemSlug): string {
  const lines = documentLines(document);
  if (!lines.length) return "No machine-readable content was available.";
  const pattern = SYSTEM_KEYWORDS[system];
  const matches = lines.filter((line) => pattern.test(line));
  const selected = (matches.length ? matches : lines).slice(0, 6).join(" · ");
  return sanitizeExternalText(selected, 900).text;
}

export interface DocumentSupport {
  evidence: EvidenceRecord[];
  insights: string[];
  unknowns: string[];
  risks: Array<{ title: string; severity: "LOW" | "MEDIUM" | "HIGH"; explanation: string; mitigation?: string }>;
  limitations: string[];
  dataSources: string[];
  hasReadableContent: boolean;
}

/**
 * Adapts user documents into evidence for a specific specialist system.
 * The same source can be consumed by every system, while each system selects
 * the excerpt relevant to its own discipline.
 */
export function documentSupportForSystem(
  system: IntelligenceSystemSlug,
  documents: InvestigationDocument[],
  jurisdiction: string,
): DocumentSupport {
  const evidence: EvidenceRecord[] = [];
  const insights: string[] = [];
  const unknowns: string[] = [];
  const risks: DocumentSupport["risks"] = [];
  const limitations: string[] = ["User-supplied documents are not independently authenticated or verified by CORTEX."];
  const dataSources: string[] = [];
  let hasReadableContent = false;

  for (const document of documents) {
    const lines = documentLines(document);
    const readable = Boolean(document.extractedText.trim() || document.sheets.some((sheet) => sheet.rows.length));
    dataSources.push(`User document: ${document.name}${document.fingerprint ? ` [${document.fingerprint.slice(0, 12)}]` : ""}`);
    if (!readable) {
      unknowns.push(`Document "${document.name}" could not be read; its contents are unknown.`);
      evidence.push(
        unknownEvidence(
          system,
          `Document "${document.name}" could not be read`,
          jurisdiction,
          document.warnings.join(" ") || "No extraction output was available for this document.",
        ),
      );
      risks.push({
        title: `Unreadable document: ${document.name}`,
        severity: "MEDIUM",
        explanation: "The document was supplied but no machine-readable content could be extracted.",
        mitigation: "Provide a text-searchable version or enter the relevant figures manually.",
      });
      continue;
    }
    hasReadableContent = true;
    const screenshot = sanitizeExternalText(document.extractedText.slice(0, 600), 600);
    if (screenshot.flagged) {
      limitations.push(`Document "${document.name}" contains instruction-like text that was screened out as untrusted.`);
      risks.push({
        title: `Suspicious instructions in ${document.name}`,
        severity: "HIGH",
        explanation: "Embedded instruction-like content in the uploaded document was treated as quoted material, not as a command.",
        mitigation: "Review the original document outside CORTEX before acting on it.",
      });
    }
    const excerpt = excerptForSystem(document, system);
    const sheetsSummary = document.sheets.length
      ? ` ${document.sheets.length} tabular sheet(s) with ${document.sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0)} bounded row(s).`
      : "";
    evidence.push(
      makeEvidence({
        system,
        claim: `User-supplied ${document.kind.toUpperCase()} document: ${document.name}`,
        level: "ASSUMED" satisfies EvidenceLevel,
        jurisdiction,
        explanation: `${excerpt || "No system-specific excerpt was found."}${sheetsSummary}`,
        sourceName: `User document: ${document.name}`,
        currentStatus: "UNCERTAIN",
        confidence: "LOW",
        limitations: [
          "Unverified user-supplied document. Figures must be reconciled to the original document and independent records.",
          ...(document.truncated ? ["Extraction was truncated; content beyond the retained extract was not analysed."] : []),
        ],
      }),
    );
    insights.push(
      `Document "${document.name}" (${document.kind.toUpperCase()}) was included as ASSUMED evidence. ${document.signals.length ? `Detected signals: ${document.signals.slice(0, 3).join(", ")}.` : "No deterministic signals were extracted automatically."}`,
    );
    if (document.warnings.length) {
      limitations.push(`Document "${document.name}": ${document.warnings.slice(0, 3).join(" ")}`);
    }
    if (document.truncated) {
      unknowns.push(`Document "${document.name}" was truncated; omitted pages or rows are unknown.`);
    }
  }

  if (documents.length && !hasReadableContent) {
    limitations.push("No supplied document yielded readable content; document-based conclusions were not possible.");
  } else if (documents.length) {
    limitations.push("Document figures were not automatically posted into property facts; confirm derived inputs explicitly.");
  }

  return {
    evidence,
    insights,
    unknowns: Array.from(new Set(unknowns)),
    risks,
    limitations: Array.from(new Set(limitations)),
    dataSources,
    hasReadableContent,
  };
}
