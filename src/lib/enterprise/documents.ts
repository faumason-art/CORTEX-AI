import { createHash, randomUUID } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { isDivisionId } from "./catalog";
import { EnterpriseError, requireWritingRole } from "./engine";
import { mutateEnterpriseState, organisationForMember, readEnterpriseState, saveOriginalDocument, deleteOriginalDocument } from "./store";
import type { CortexIdentity } from "@/lib/cortex/server/identity";
import type { DivisionId, EnterpriseDocument, EvidenceItem, EnterpriseState } from "./types";

export const MAX_DOCUMENT_BYTES = 6 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 220_000;

type Extraction = {
  text: string;
  format: string;
  status: EnterpriseDocument["status"];
  note?: string;
};

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)));
}

function xmlText(fragment: string): string {
  const matches = fragment.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/g) ?? [];
  return matches.map((match) => decodeXml(match.replace(/<[^>]+>/g, ""))).join(" ").replace(/\s+/g, " ").trim();
}

function columnIndex(reference: string): number {
  const letters = reference.replace(/\d+/g, "").toUpperCase();
  let index = 0;
  for (const char of letters) index = index * 26 + (char.charCodeAt(0) - 64);
  return Math.max(0, index - 1);
}

function extractXlsx(buffer: Uint8Array): Extraction {
  const data = Buffer.from(buffer);
  const eocdStart = Math.max(0, data.length - 65_557);
  let eocd = -1;
  for (let index = data.length - 22; index >= eocdStart; index -= 1) {
    if (data.readUInt32LE(index) === 0x06054b50) { eocd = index; break; }
  }
  if (eocd < 0) throw new Error("Invalid XLSX archive.");

  const entries = new Map<string, { compression: number; size: number; offset: number }>();
  const total = data.readUInt16LE(eocd + 10);
  let cursor = data.readUInt32LE(eocd + 16);
  for (let i = 0; i < total && cursor + 46 <= data.length; i += 1) {
    if (data.readUInt32LE(cursor) !== 0x02014b50) break;
    const compression = data.readUInt16LE(cursor + 10);
    const size = data.readUInt32LE(cursor + 20);
    const nameLength = data.readUInt16LE(cursor + 28);
    const extraLength = data.readUInt16LE(cursor + 30);
    const commentLength = data.readUInt16LE(cursor + 32);
    const offset = data.readUInt32LE(cursor + 42);
    const name = data.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");
    entries.set(name, { compression, size, offset });
    cursor += 46 + nameLength + extraLength + commentLength;
  }

  const readEntry = (name: string): Buffer | null => {
    const entry = entries.get(name);
    if (!entry || entry.offset + 30 > data.length) return null;
    if (data.readUInt32LE(entry.offset) !== 0x04034b50) return null;
    const nameLength = data.readUInt16LE(entry.offset + 26);
    const extraLength = data.readUInt16LE(entry.offset + 28);
    const start = entry.offset + 30 + nameLength + extraLength;
    if (start + entry.size > data.length) return null;
    const compressed = data.subarray(start, start + entry.size);
    try {
      if (entry.compression === 0) return Buffer.from(compressed);
      if (entry.compression === 8) return inflateRawSync(compressed);
    } catch {
      return null;
    }
    return null;
  };

  const sharedXml = readEntry("xl/sharedStrings.xml")?.toString("utf8") ?? "";
  const shared = [...sharedXml.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map((match) => xmlText(match[1]));
  const sheetNames = [...entries.keys()].filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name)).sort();
  if (sheetNames.length === 0) throw new Error("XLSX contains no readable sheets.");

  const rows: string[] = [];
  let totalCharacters = 0;
  for (const sheetName of sheetNames.slice(0, 20)) {
    const xml = readEntry(sheetName)?.toString("utf8");
    if (!xml) continue;
    rows.push(`### ${sheetName}`);
    for (const rowMatch of xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)) {
      if (rows.length > 6000) break;
      const cells: string[] = [];
      for (const cellMatch of rowMatch[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>|<c([^>]*)\/>/g)) {
        const attrs = cellMatch[1] ?? cellMatch[3] ?? "";
        const body = cellMatch[2] ?? "";
        const reference = attrs.match(/r="([A-Z]+\d+)"/)?.[1] ?? "";
        const type = attrs.match(/t="([^"]+)"/)?.[1] ?? "";
        const raw = body.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1] ?? body.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/)?.[1] ?? "";
        let value = "";
        if (type === "s") value = shared[Number(raw)] ?? "";
        else if (type === "inlineStr") value = decodeXml(raw);
        else if (type === "b") value = raw === "1" ? "TRUE" : "FALSE";
        else value = decodeXml(raw);
        const at = columnIndex(reference);
        while (cells.length <= at && at < 80) cells.push("");
        if (value) cells[Math.min(at, 79)] = value;
      }
      const line = cells.join(" | ").trim();
      if (line) {
        rows.push(line);
        totalCharacters += line.length + 1;
      }
      if (totalCharacters > MAX_EXTRACTED_CHARACTERS) break;
    }
    if (totalCharacters > MAX_EXTRACTED_CHARACTERS) break;
  }
  return { text: rows.join("\n").slice(0, MAX_EXTRACTED_CHARACTERS), format: "xlsx", status: "EXTRACTED" };
}

async function extractPdf(buffer: Uint8Array): Promise<Extraction> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    isEvalSupported: false,
    useSystemFonts: false,
  });
  const pdf = await task.promise;
  const pages: string[] = [];
  const pageCount = Math.min(pdf.numPages, 300);
  let size = 0;
  for (let n = 1; n <= pageCount; n += 1) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) pages.push(`[Page ${n}] ${text}`);
    size += text.length + 1;
    if (size > MAX_EXTRACTED_CHARACTERS) break;
  }
  await pdf.destroy();
  const text = pages.join("\n").slice(0, MAX_EXTRACTED_CHARACTERS);
  return {
    text,
    format: "pdf",
    status: text.length > 0 ? "EXTRACTED" : "PRESERVED_ONLY",
    note: text.length > 0
      ? (pdf.numPages > pageCount ? `Extracted first ${pageCount} of ${pdf.numPages} pages.` : undefined)
      : "The PDF opened but contains no selectable text (it may be scanned). The original file is preserved; OCR is not connected.",
  };
}

async function extractDocx(buffer: Uint8Array): Promise<Extraction> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
  const text = result.value.replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_EXTRACTED_CHARACTERS);
  return {
    text,
    format: "docx",
    status: text.length > 0 ? "EXTRACTED" : "PRESERVED_ONLY",
    note: result.messages.length > 0 ? result.messages.slice(0, 3).map((item) => item.message).join(" ") : undefined,
  };
}

export async function extractDocument(buffer: Uint8Array, filename: string, mimeType: string): Promise<Extraction> {
  const extension = filename.toLowerCase().split(".").pop() ?? "";
  try {
    if (/^(csv|txt|md|json|tsv)$/.test(extension) || /^(text\/|application\/json)/.test(mimeType)) {
      const text = Buffer.from(buffer).toString("utf8").replace(/\u0000/g, "").slice(0, MAX_EXTRACTED_CHARACTERS);
      return { text, format: extension || "text", status: text.trim() ? "EXTRACTED" : "PRESERVED_ONLY" };
    }
    if (extension === "pdf" || mimeType === "application/pdf") return await extractPdf(buffer);
    if (extension === "docx") return await extractDocx(buffer);
    if (extension === "xlsx") return extractXlsx(buffer);
    if (extension === "xls") {
      return { text: "", format: "xls", status: "PRESERVED_ONLY", note: "Legacy binary .xls is preserved but cannot be read. Re-save as .xlsx, .csv or .tsv to extract content." };
    }
  } catch (error) {
    return {
      text: "",
      format: extension || "unknown",
      status: "PRESERVED_ONLY",
      note: `The original file was preserved, but text extraction failed: ${error instanceof Error ? error.message : "unknown error"}`,
    };
  }
  return { text: "", format: extension || "unknown", status: "PRESERVED_ONLY", note: "Unsupported format preserved. Supported extraction: PDF, DOCX, XLSX, CSV, TSV, TXT, MD and JSON." };
}

function inferDivision(text: string, filename: string): DivisionId {
  const haystack = `${filename} ${text.slice(0, 8000)}`.toLowerCase();
  const scores: Array<[DivisionId, number]> = [
    ["property", (haystack.match(/property|lease|rent|tenant|valuation|land|mortgage/g) ?? []).length],
    ["construction", (haystack.match(/construction|contract|progress claim|retention|variation|site|project/g) ?? []).length],
    ["finance_insurance", (haystack.match(/balance sheet|insurance|premium|claim|revenue|profit|ledger|cash flow/g) ?? []).length],
    ["manufacturing", (haystack.match(/production|quality|scrap|maintenance|capacity|oee|downtime|manufactur/g) ?? []).length],
    ["logistics", (haystack.match(/shipment|freight|supplier|lead time|inventory|warehouse|logistic/g) ?? []).length],
    ["energy", (haystack.match(/electricity|energy|kwh|megawatt|utility|emission|renewable|outage/g) ?? []).length],
    ["enterprise", (haystack.match(/capital|board|strategy|portfolio|business unit|investment committee/g) ?? []).length],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  return scores[0][1] > 0 ? scores[0][0] : "enterprise";
}

function documentEvidence(text: string, filename: string, uploadedAt: string): EvidenceItem[] {
  if (!text.trim()) {
    return [{
      id: randomUUID(),
      claim: `The original document “${filename}” is preserved intact, but its contents were not machine-read.`,
      level: "INDICATIVE",
      source: filename,
      sourceDate: uploadedAt,
      retrievedAt: uploadedAt,
      explanation: "No extracted text means no factual claim is made about the document contents.",
    }];
  }
  const lines = text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 24 && /[0-9$%]|[A-Za-z]{6}/.test(line));
  const seen = new Set<string>();
  const selected: string[] = [];
  for (const line of lines) {
    const key = line.slice(0, 80).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(line.length > 230 ? `${line.slice(0, 230)}…` : line);
    if (selected.length >= 5) break;
  }
  return selected.map((line) => ({
    id: randomUUID(),
    claim: `The uploaded document contains: “${line}”`,
    level: "INDICATIVE",
    source: filename,
    sourceDate: uploadedAt,
    retrievedAt: uploadedAt,
    explanation: "Quoted from extracted text. Presence in the document does not verify factual accuracy, completeness or applicability.",
  }));
}

export async function ingestDocument(
  identity: CortexIdentity,
  input: { organisationId?: string; requestedDivision?: DivisionId; filename: string; mimeType: string; bytes: Uint8Array },
): Promise<{ document: EnterpriseDocument; orgId: string; state: EnterpriseState }> {
  if (input.bytes.byteLength === 0) throw new EnterpriseError("EMPTY_FILE", 400, "The uploaded file is empty.");
  if (input.bytes.byteLength > MAX_DOCUMENT_BYTES) throw new EnterpriseError("FILE_TOO_LARGE", 413, "Documents are limited to 6 MB.");
  const filename = input.filename.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 180) || "document";
  const extension = filename.toLowerCase().split(".").pop() ?? "";
  if (!/^(pdf|docx|xlsx|xls|csv|tsv|txt|md|json)$/.test(extension)) {
    throw new EnterpriseError("UNSUPPORTED_FILE", 415, "Supported formats: PDF, DOCX, XLSX, CSV, TSV, TXT, Markdown and JSON. Other originals can be stored through a future archive workflow.");
  }
  const extraction = await extractDocument(input.bytes, filename, input.mimeType);
  const documentId = randomUUID();
  const uploadedAt = new Date().toISOString();
  let orgId: string | undefined;
  const document: EnterpriseDocument = {
    id: documentId,
    orgId: "",
    division: "enterprise",
    title: filename.replace(/\.[^.]+$/, ""),
    filename,
    mimeType: input.mimeType || "application/octet-stream",
    byteSize: input.bytes.byteLength,
    sha256: createHash("sha256").update(input.bytes).digest("hex"),
    format: extraction.format,
    status: extraction.status,
    extractedCharacters: extraction.text.length,
    text: extraction.text,
    summary: extraction.note ?? (extraction.text.trim().slice(0, 900) || "Original preserved without extracted text."),
    uploadedAt,
    uploadedBy: identity.userId,
    evidence: documentEvidence(extraction.text, filename, uploadedAt),
  };
  await saveOriginalDocument(identity.userId, documentId, input.bytes);
  try {
    orgId = await mutateEnterpriseState(identity.userId, (state) => {
      const org = organisationForMember(state, identity.userId, input.organisationId);
      if (!org) {
        if (input.organisationId) throw new EnterpriseError("FORBIDDEN", 403, "You do not have access to the requested organisation.");
        throw new EnterpriseError("NO_ORGANISATION", 404, "Create an organisation before uploading documents.");
      }
      requireWritingRole(identity, org, "MANAGER");
      document.orgId = org.id;
      const inferred = input.requestedDivision ?? inferDivision(extraction.text, filename);
      document.division = isDivisionId(inferred) ? inferred : inferDivision(extraction.text, filename);
      state.documents.push(document);
      state.audits.push({
        id: randomUUID(), orgId: org.id, userId: identity.userId,
        action: "document.upload", target: document.id,
        detail: `${filename} (${extraction.status}, ${extraction.text.length} chars)`, createdAt: uploadedAt,
      });
      return org.id;
    });
  } catch (error) {
    await deleteOriginalDocument(identity.userId, documentId);
    throw error;
  }
  const state = await readEnterpriseState(identity.userId);
  return { document, orgId, state };
}

export function documentForOrganisation(state: EnterpriseState, identity: CortexIdentity, documentId: string, orgId?: string): EnterpriseDocument {
  const org = organisationForMember(state, identity.userId, orgId);
  if (!org) {
    if (orgId) throw new EnterpriseError("FORBIDDEN", 403, "You do not have access to the requested organisation.");
    throw new EnterpriseError("NO_ORGANISATION", 404, "Organisation not found.");
  }
  const document = state.documents.find((item) => item.id === documentId && item.orgId === org.id);
  if (!document) throw new EnterpriseError("NOT_FOUND", 404, "Document not found in this organisation.");
  return document;
}
