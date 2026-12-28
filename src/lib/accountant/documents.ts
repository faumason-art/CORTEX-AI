"use client";

import { nowIso, stripUnsafe } from "./tax-nz";
import type {
  DocumentRecord,
  NumericSummary,
  SheetSummary,
} from "./types";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_CHARS = 120_000;
const MAX_SHEET_ROWS = 200;
const MAX_SHEETS = 10;

export type DocumentKind = DocumentRecord["kind"];

export type ProcessedDocument = DocumentRecord & {
  fingerprint: string;
  originalAvailable: boolean;
};

export type DocumentComparison = {
  names: [string, string];
  numeric: {
    label: string;
    left: number | null;
    right: number | null;
    change: number | null;
  }[];
  sharedSignals: string[];
  onlyLeft: string[];
  onlyRight: string[];
  note: string;
};

export type StoredDocumentOriginal = {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  url: string;
  fingerprint: string;
};

const originals = new Map<string, StoredDocumentOriginal>();

export function getOriginalDocument(id: string): StoredDocumentOriginal | null {
  return originals.get(id) ?? null;
}

export function releaseOriginalDocument(id: string) {
  const existing = originals.get(id);
  if (!existing) return;
  try {
    URL.revokeObjectURL(existing.url);
  } catch {
    // Object URLs may already have been released by the browser.
  }
  originals.delete(id);
}

export function newDocumentId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `doc-${crypto.randomUUID()}`;
  }
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function detectDocumentKind(name: string, mimeType: string): DocumentKind {
  const lower = name.toLowerCase();
  const mime = mimeType.toLowerCase();
  if (mime.startsWith("application/pdf") || lower.endsWith(".pdf")) return "pdf";
  if (
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xlsm") ||
    lower.endsWith(".xls") ||
    mime.includes("spreadsheetml") ||
    mime === "application/vnd.ms-excel"
  ) {
    return "xlsx";
  }
  if (lower.endsWith(".csv") || mime === "text/csv" || mime === "application/csv") {
    return "csv";
  }
  if (
    lower.endsWith(".docx") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (
    mime.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".json") ||
    lower.endsWith(".tsv")
  ) {
    return "text";
  }
  return "unsupported";
}

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  pdf: "PDF",
  xlsx: "Spreadsheet",
  csv: "CSV",
  docx: "Word document",
  text: "Text",
  unsupported: "Unsupported",
};

/* -------------------------------------------------------------------------- */
/* Number + text extraction heuristics                                        */
/* -------------------------------------------------------------------------- */

const CURRENCY_TOKENS: { token: string; label: string }[] = [
  { token: "NZ$", label: "NZD" },
  { token: "USD", label: "USD" },
  { token: "AUD", label: "AUD" },
  { token: "GBP", label: "GBP" },
  { token: "$", label: "$" },
  { token: "€", label: "EUR" },
  { token: "£", label: "GBP" },
];

const SIGNAL_PATTERNS: { label: string; pattern: RegExp }[] = [
  { label: "GST / goods and services tax", pattern: /\bgst\b|goods and services tax/i },
  { label: "Tax invoice", pattern: /tax invoice/i },
  { label: "Invoice", pattern: /\binvoice\b/i },
  { label: "Receipt", pattern: /\breceipt\b/i },
  { label: "Bank statement", pattern: /bank statement|account statement|opening balance|closing balance/i },
  { label: "Trial balance", pattern: /trial balance/i },
  { label: "Balance sheet", pattern: /balance sheet|statement of financial position/i },
  { label: "Income statement", pattern: /income statement|profit and loss|profit & loss|statement of profit/i },
  { label: "Cash flow", pattern: /cash ?flow|statement of cash flows/i },
  { label: "Depreciation", pattern: /depreciation|accumulated depreciation|depreciation schedule/i },
  { label: "Interest", pattern: /interest (?:expense|income|rate|paid|charged)|mortgage/i },
  { label: "Rent / lease", pattern: /\brent\b|rental|lease|tenancy/i },
  { label: "Loan / mortgage", pattern: /\bloan\b|mortgage|principal|amortis/i },
  { label: "Accounts receivable", pattern: /accounts receivable|trade debtors|debtor/i },
  { label: "Accounts payable", pattern: /accounts payable|trade creditors|creditor/i },
  { label: "Equity", pattern: /retained earnings|share capital|shareholder|equity/i },
  { label: "Valuation", pattern: /valuation|valuation report|market value|appraisal/i },
  { label: "Construction / development", pattern: /construction|development budget|progress claim|builders/i },
  { label: "Tax", pattern: /\btax\b|income tax|provisional tax|withholding/i },
];

export function detectSignals(text: string): string[] {
  const haystack = text.slice(0, 200_000);
  return SIGNAL_PATTERNS.filter((signal) => signal.pattern.test(haystack)).map(
    (signal) => signal.label,
  );
}

function currencySymbolsOf(text: string): string[] {
  const found = new Set<string>();
  for (const item of CURRENCY_TOKENS) {
    if (text.includes(item.token)) found.add(item.label);
  }
  return [...found];
}

function parseNumericToken(raw: string): number | null {
  let value = raw.replace(/[^0-9.,()\-]/g, "").trim();
  if (!value) return null;
  let negative = false;
  if (value.startsWith("(") && value.endsWith(")")) {
    negative = true;
    value = value.slice(1, -1);
  }
  if (value.startsWith("-")) {
    negative = true;
    value = value.slice(1);
  }
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      value = value.replace(/\./g, "").replace(/,/g, ".");
    } else {
      value = value.replace(/,/g, "");
    }
  } else if (lastComma >= 0) {
    const decimals = value.length - lastComma - 1;
    value = decimals === 3 && value.split(",").length === 2
      ? value.replace(/,/g, "")
      : value.replace(/,/g, ".");
  } else {
    const dots = value.split(".").length - 1;
    if (dots > 1) value = value.replace(/\./g, "");
  }
  if (!/^\d*\.?\d+$/.test(value) && !/^\d+\.$/.test(value)) return null;
  const parsed = Number(value.endsWith(".") ? value.slice(0, -1) : value);
  if (!Number.isFinite(parsed)) return null;
  return negative ? -parsed : parsed;
}

export function summariseNumbersFromText(text: string): NumericSummary {
  const tokens = text.match(/\(?[-+]?[$€£]?\s?\d[\d,.]*\)?/g) ?? [];
  const values: number[] = [];
  for (const token of tokens) {
    if (!/\d/.test(token)) continue;
    const parsed = parseNumericToken(token);
    if (parsed !== null) values.push(parsed);
  }
  return buildNumericSummary(values, currencySymbolsOf(text));
}

function buildNumericSummary(values: number[], currencySymbols: string[]): NumericSummary {
  if (!values.length) {
    return {
      count: 0,
      total: 0,
      minimum: null,
      maximum: null,
      currencySymbols,
    };
  }
  let total = 0;
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const value of values) {
    total += value;
    if (value < minimum) minimum = value;
    if (value > maximum) maximum = value;
  }
  return {
    count: values.length,
    total: round2(total),
    minimum: round2(minimum),
    maximum: round2(maximum),
    currencySymbols,
  };
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/* -------------------------------------------------------------------------- */
/* CSV / spreadsheet parsing                                                  */
/* -------------------------------------------------------------------------- */

export function parseCsvRows(input: string): (string | number | boolean | null)[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const text = input.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
  }

  return rows.slice(0, MAX_SHEET_ROWS + 1).map((cells) =>
    cells.map((cell) => {
      const trimmed = cell.trim();
      if (!trimmed) return null;
      const numeric = parseNumericToken(trimmed);
      if (
        numeric !== null &&
        /^\(?[-+]?[$€£]?\s?\d[\d,.\s]*\)?$/.test(trimmed) &&
        trimmed.replace(/[^0-9]/g, "").length <= 14
      ) {
        return numeric;
      }
      return trimmed;
    }),
  );
}

function rowsToSheet(
  name: string,
  rawRows: (string | number | boolean | null)[][],
): SheetSummary {
  const rows = rawRows.filter(
    (row) => Array.isArray(row) && row.some((cell) => cell !== null && cell !== ""),
  );
  if (!rows.length) {
    return {
      name,
      rowCount: 0,
      columnCount: 0,
      headers: [],
      rows: [],
      numericColumns: [],
    };
  }
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const headerRow = rows[0] ?? [];
  const headers: string[] = [];
  for (let i = 0; i < width; i += 1) {
    const raw = headerRow[i];
    const label = raw === null || raw === undefined ? "" : String(raw).trim();
    headers.push(label || `Column ${i + 1}`);
  }
  const dataRows = rows.slice(1, MAX_SHEET_ROWS + 1);
  const objects: Record<string, string | number | boolean | null>[] = dataRows.map(
    (row) => {
      const object: Record<string, string | number | boolean | null> = {};
      headers.forEach((header, index) => {
        const cell = row[index];
        object[header] =
          typeof cell === "number" || typeof cell === "boolean" || cell === null
            ? cell
            : cell === undefined
              ? null
              : String(cell);
      });
      return object;
    },
  );

  const numericColumns: SheetSummary["numericColumns"] = [];
  headers.forEach((header) => {
    const values = objects
      .map((row) => row[header])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (!values.length) return;
    numericColumns.push({
      column: header,
      count: values.length,
      total: round2(values.reduce((sum, v) => sum + v, 0)),
      minimum: round2(Math.min(...values)),
      maximum: round2(Math.max(...values)),
    });
  });

  return {
    name: stripUnsafe(name, 120) || "Sheet",
    rowCount: rows.length - 1,
    columnCount: width,
    headers: headers.slice(0, 80),
    rows: objects,
    numericColumns,
  };
}

export function workbookSheetsFromRows(
  sheets: { name: string; rows: (string | number | boolean | null)[][] }[],
): SheetSummary[] {
  return sheets.slice(0, MAX_SHEETS).map((sheet) => rowsToSheet(sheet.name, sheet.rows));
}

function summariseSheets(sheets: SheetSummary[], text: string): NumericSummary {
  const values: number[] = [];
  for (const sheet of sheets) {
    for (const column of sheet.numericColumns) {
      // Each numeric column contributes its observed values; avoid double-counting totals.
      const columnValues = sheet.rows
        .map((row) => row[column.column])
        .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      values.push(...columnValues);
    }
  }
  const symbols = currencySymbolsOf(text);
  if (!symbols.length) {
    const headerText = sheets.flatMap((s) => s.headers).join(" ").toLowerCase();
    if (/(nzd|new zealand dollar)/.test(headerText) || /nz\$/.test(text)) symbols.push("NZD");
    if (/(usd|us\$)/.test(headerText)) symbols.push("USD");
    if (/(aud|a\$)/.test(headerText)) symbols.push("AUD");
    if (/(gbp|£)/.test(headerText)) symbols.push("GBP");
    if (/(eur|€)/.test(headerText)) symbols.push("EUR");
  }
  return buildNumericSummary(values, symbols);
}

/* -------------------------------------------------------------------------- */
/* Per-format extractors                                                      */
/* -------------------------------------------------------------------------- */

async function extractPdf(buffer: ArrayBuffer): Promise<{ text: string; pages: number }> {
  const pdfjs = (await import("pdfjs-dist")) as typeof import("pdfjs-dist");
  if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;
  const pages = doc.numPages;
  const chunks: string[] = [];
  let length = 0;
  const pageLimit = Math.min(pages, 120);
  for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
    if (length >= MAX_TEXT_CHARS) break;
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    const items = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    const pageText = items.join(" ").replace(/\s+/g, " ").trim();
    if (pageText) {
      chunks.push(`[Page ${pageNumber}]\n${pageText}`);
      length += pageText.length;
    }
  }
  await doc.destroy();
  return {
    text: chunks.join("\n\n").slice(0, MAX_TEXT_CHARS),
    pages,
  };
}

async function extractDocx(buffer: ArrayBuffer): Promise<string> {
  const rawModule = await import("mammoth");
  const mammoth = (rawModule as unknown as { default?: typeof rawModule }).default ?? rawModule;
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return String(result.value ?? "").replace(/\n{3,}/g, "\n\n").slice(0, MAX_TEXT_CHARS);
}

type ZipEntry = {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
};

function readZipEntries(buffer: ArrayBuffer): Map<string, ZipEntry> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  const minimum = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= minimum; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Invalid XLSX file: ZIP directory not found.");
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder("utf-8");
  const entries = new Map<string, ZipEntry>();
  for (let i = 0; i < count; i += 1) {
    if (offset + 46 > view.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("Invalid XLSX file: damaged ZIP directory.");
    }
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    entries.set(name, { name, method, compressedSize, localHeaderOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

async function inflateZipData(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser cannot decompress XLSX workbooks.");
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(
    new DecompressionStream("deflate-raw" as never),
  );
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipText(
  buffer: ArrayBuffer,
  entry: ZipEntry | undefined,
): Promise<string> {
  if (!entry) return "";
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const offset = entry.localHeaderOffset;
  if (offset + 30 > view.byteLength || view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error("Invalid XLSX file: damaged ZIP entry.");
  }
  const nameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const start = offset + 30 + nameLength + extraLength;
  const end = start + entry.compressedSize;
  if (end > bytes.length) throw new Error("Invalid XLSX file: truncated ZIP entry.");
  const compressed = bytes.subarray(start, end);
  let data: Uint8Array;
  if (entry.method === 0) data = compressed;
  else if (entry.method === 8) data = await inflateZipData(compressed);
  else throw new Error("Unsupported XLSX compression method.");
  return new TextDecoder("utf-8", { fatal: false }).decode(data);
}

function parseSpreadsheetXml(text: string, label: string): Document {
  if (!text) throw new Error(`The workbook is missing its ${label}.`);
  const document_ = new DOMParser().parseFromString(text, "application/xml");
  if (document_.getElementsByTagName("parsererror").length) {
    throw new Error(`The workbook ${label} could not be parsed.`);
  }
  return document_;
}

function resolveWorkbookTarget(target: string): string {
  const clean = target.replace(/\\/g, "/");
  const parts = clean.startsWith("/") ? clean.slice(1).split("/") : `xl/${clean}`.split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  }
  return resolved.join("/");
}

function spreadsheetColumnIndex(letters: string): number {
  let index = 0;
  for (const letter of letters.toUpperCase()) {
    index = index * 26 + (letter.charCodeAt(0) - 64);
  }
  return Math.max(0, index - 1);
}

async function readXlsxSheets(buffer: ArrayBuffer): Promise<{ name: string; rows: unknown[][] }[]> {
  const entries = readZipEntries(buffer);
  const workbookEntry = entries.get("xl/workbook.xml");
  const workbookXml = await readZipText(buffer, workbookEntry);
  const workbook = workbookXml ? parseSpreadsheetXml(workbookXml, "workbook.xml") : null;

  const sharedXml = await readZipText(buffer, entries.get("xl/sharedStrings.xml"));
  const sharedStrings: string[] = [];
  if (sharedXml) {
    const sharedDoc = parseSpreadsheetXml(sharedXml, "shared strings");
    for (const item of Array.from(sharedDoc.getElementsByTagName("si"))) {
      const texts = Array.from(item.getElementsByTagName("t"));
      sharedStrings.push(texts.map((node) => node.textContent ?? "").join(""));
    }
  }

  const relationships = new Map<string, string>();
  const relXml = await readZipText(buffer, entries.get("xl/_rels/workbook.xml.rels"));
  if (relXml) {
    const relDoc = parseSpreadsheetXml(relXml, "relationships");
    for (const rel of Array.from(relDoc.getElementsByTagName("Relationship"))) {
      const id = rel.getAttribute("Id");
      const target = rel.getAttribute("Target");
      if (id && target) relationships.set(id, resolveWorkbookTarget(target));
    }
  }

  const sheetRefs: { name: string; target: string }[] = [];
  if (workbook) {
    const relationshipNamespace = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    for (const sheet of Array.from(workbook.getElementsByTagName("sheet"))) {
      const name = sheet.getAttribute("name") ?? `Sheet ${sheetRefs.length + 1}`;
      const relId = sheet.getAttribute("r:id") ?? sheet.getAttributeNS(relationshipNamespace, "id") ?? "";
      const target = relationships.get(relId);
      if (target && entries.has(target)) sheetRefs.push({ name, target });
    }
  }
  if (!sheetRefs.length) {
    const fallbackTargets = [...entries.keys()]
      .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
      .sort((a, b) => {
        const numberA = Number(a.match(/(\d+)\.xml$/)?.[1] ?? 0);
        const numberB = Number(b.match(/(\d+)\.xml$/)?.[1] ?? 0);
        return numberA - numberB;
      });
    fallbackTargets.forEach((target, index) => {
      sheetRefs.push({ name: `Sheet ${index + 1}`, target });
    });
  }
  if (!sheetRefs.length) throw new Error("No worksheets were found in this XLSX workbook.");

  const output: { name: string; rows: unknown[][] }[] = [];
  for (const sheetRef of sheetRefs.slice(0, MAX_SHEETS)) {
    const xml = await readZipText(buffer, entries.get(sheetRef.target));
    const sheetDoc = parseSpreadsheetXml(xml, `sheet "${sheetRef.name}"`);
    const rows: unknown[][] = [];
    for (const rowElement of Array.from(sheetDoc.getElementsByTagName("row")).slice(0, MAX_SHEET_ROWS + 1)) {
      const values: unknown[] = [];
      let nextColumn = 0;
      for (const cell of Array.from(rowElement.getElementsByTagName("c"))) {
        const reference = cell.getAttribute("r") ?? "";
        const columnLetters = /^([A-Za-z]+)/.exec(reference)?.[1];
        const columnIndex = columnLetters ? spreadsheetColumnIndex(columnLetters) : nextColumn;
        nextColumn = columnIndex + 1;
        const cellType = cell.getAttribute("t") ?? "";
        const rawValue = cell.getElementsByTagName("v")[0]?.textContent ?? "";
        let value: unknown = null;
        if (cellType === "inlineStr") {
          value = Array.from(cell.getElementsByTagName("t")).map((node) => node.textContent ?? "").join("");
        } else if (cellType === "s") {
          const sharedIndex = Number(rawValue);
          value = Number.isInteger(sharedIndex) ? sharedStrings[sharedIndex] ?? "" : "";
        } else if (cellType === "b") {
          value = rawValue === "1";
        } else if (cellType === "str") {
          value = rawValue;
        } else if (cellType === "e") {
          value = null;
        } else if (rawValue !== "") {
          const numeric = Number(rawValue);
          value = Number.isFinite(numeric) ? numeric : rawValue;
        }
        while (values.length < columnIndex) values.push(null);
        values[columnIndex] = value;
      }
      rows.push(values);
    }
    output.push({ name: sheetRef.name, rows });
  }
  return output;
}

async function extractSpreadsheet(
  buffer: ArrayBuffer,
): Promise<{ sheets: SheetSummary[]; text: string }> {
  const workbookSheets = await readXlsxSheets(buffer);
  const sheets: SheetSummary[] = [];
  const textParts: string[] = [];
  for (const sheet of workbookSheets) {
    const normalised = sheet.rows
      .slice(0, MAX_SHEET_ROWS + 1)
      .map((row) =>
        (Array.isArray(row) ? row : []).map((cell) => {
          if (cell === null || cell === undefined || cell === "") return null;
          if (typeof cell === "number" || typeof cell === "boolean") return cell;
          const value = String(cell).trim();
          if (!value) return null;
          const numeric = parseNumericToken(value);
          if (numeric !== null && /^\(?[-+]?[$€£]?\s?\d[\d,.\s]*\)?$/.test(value)) {
            return numeric;
          }
          return value;
        }),
      );
    const summary = rowsToSheet(sheet.name, normalised);
    sheets.push(summary);
    textParts.push(
      `[Sheet: ${summary.name}]\n` +
        summary.headers.join(" | ") +
        "\n" +
        summary.rows
          .slice(0, 40)
          .map((row) => summary.headers.map((h) => row[h] ?? "").join(" | "))
          .join("\n"),
    );
  }
  return {
    sheets,
    text: textParts.join("\n\n").slice(0, MAX_TEXT_CHARS),
  };
}

async function fingerprintOf(buffer: ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      return [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Digest is informational; extraction continues without it.
  }
  return "";
}

export async function processDocumentFile(
  file: File,
  userId: string,
): Promise<ProcessedDocument> {
  const id = newDocumentId();
  const kind = detectDocumentKind(file.name, file.type);
  const warnings: string[] = [];
  const base: ProcessedDocument = {
    id,
    userId,
    name: stripUnsafe(file.name, 200) || "Untitled document",
    mimeType: stripUnsafe(file.type || "application/octet-stream", 120),
    size: file.size,
    kind,
    uploadedAt: nowIso(),
    extractedText: "",
    sheets: [],
    pages: null,
    numericSummary: {
      count: 0,
      total: 0,
      minimum: null,
      maximum: null,
      currencySymbols: [],
    },
    signals: [],
    warnings,
    truncated: false,
    fingerprint: "",
    originalAvailable: false,
  };

  if (file.size > MAX_UPLOAD_BYTES) {
    warnings.push(
      "This file exceeds the 20 MB browser limit. It was not processed or retained.",
    );
    return base;
  }
  if (kind === "unsupported") {
    warnings.push(
      "This file type is not supported in the browser workspace (supported: PDF, XLSX/XLS, CSV, DOCX, TXT/MD/JSON). The original was not read.",
    );
    return base;
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    warnings.push("The browser could not read this file.");
    return base;
  }

  const fingerprint = await fingerprintOf(buffer);
  let extractedText = "";
  let sheets: SheetSummary[] = [];
  let pages: number | null = null;
  let truncated = false;

  try {
    if (kind === "pdf") {
      const result = await extractPdf(buffer);
      extractedText = result.text;
      pages = result.pages;
      if (result.pages > 120) {
        truncated = true;
        warnings.push("Only the first 120 pages were scanned for text.");
      }
      if (!extractedText.trim()) {
        warnings.push(
          "No selectable text was found. This may be a scanned or image-only PDF; OCR is not connected.",
        );
      }
    } else if (kind === "docx") {
      extractedText = (await extractDocx(buffer)).slice(0, MAX_TEXT_CHARS);
      if (!extractedText.trim()) {
        warnings.push("No paragraph text was found in this Word document.");
      }
    } else if (kind === "xlsx") {
      const result = await extractSpreadsheet(buffer);
      sheets = result.sheets;
      extractedText = result.text;
      truncated = true;
      warnings.push(
        "Spreadsheet preview is limited to the first 10 sheets and 200 data rows per sheet for analysis.",
      );
    } else if (kind === "csv" || kind === "text") {
      const decoder = new TextDecoder("utf-8", { fatal: false });
      const text = decoder.decode(buffer);
      const clipped = text.slice(0, MAX_TEXT_CHARS);
      truncated = text.length > MAX_TEXT_CHARS;
      extractedText = clipped;
      if (kind === "csv") {
        sheets = workbookSheetsFromRows([
          { name: base.name.replace(/\.[^.]+$/, ""), rows: parseCsvRows(clipped) },
        ]);
      }
      if (truncated) warnings.push("Extracted text was truncated at 120,000 characters.");
      if (!text.trim()) warnings.push("The document is empty.");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown extraction error";
    warnings.push(
      `Text extraction could not complete for this ${DOCUMENT_KIND_LABELS[kind]}: ${stripUnsafe(message, 180)}`,
    );
  }

  const numericSummary = sheets.length
    ? summariseSheets(sheets, extractedText)
    : summariseNumbersFromText(extractedText);

  if (extractedText.length >= MAX_TEXT_CHARS) truncated = true;

  try {
    const blob = new Blob([buffer], { type: file.type || "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    releaseOriginalDocument(id);
    originals.set(id, {
      id,
      name: base.name,
      mimeType: base.mimeType,
      blob,
      url,
      fingerprint,
    });
  } catch {
    warnings.push("The processed original could not be retained in browser memory.");
  }

  return {
    ...base,
    extractedText,
    sheets,
    pages,
    numericSummary,
    signals: detectSignals(extractedText),
    warnings,
    truncated,
    fingerprint,
    originalAvailable: originals.has(id),
  };
}

export function compareDocuments(
  left: { record: ProcessedDocument; sheets: SheetSummary[] },
  right: { record: ProcessedDocument; sheets: SheetSummary[] },
): DocumentComparison {
  const numeric: DocumentComparison["numeric"] = [
    {
      label: "Numeric values found",
      left: left.record.numericSummary.count,
      right: right.record.numericSummary.count,
      change: delta(left.record.numericSummary.count, right.record.numericSummary.count),
    },
    {
      label: "Sum of numeric values",
      left: left.record.numericSummary.total,
      right: right.record.numericSummary.total,
      change: delta(left.record.numericSummary.total, right.record.numericSummary.total),
    },
    {
      label: "Minimum value",
      left: left.record.numericSummary.minimum,
      right: right.record.numericSummary.minimum,
      change: delta(left.record.numericSummary.minimum, right.record.numericSummary.minimum),
    },
    {
      label: "Maximum value",
      left: left.record.numericSummary.maximum,
      right: right.record.numericSummary.maximum,
      change: delta(left.record.numericSummary.maximum, right.record.numericSummary.maximum),
    },
  ];

  const leftNumeric = left.sheets.flatMap((sheet) =>
    sheet.numericColumns.map((column) => `${sheet.name}: ${column.column}`),
  );
  const rightNumeric = right.sheets.flatMap((sheet) =>
    sheet.numericColumns.map((column) => `${sheet.name}: ${column.column}`),
  );
  const sharedNumeric = leftNumeric.filter((label) => rightNumeric.includes(label));
  const additionalNumeric = sharedNumeric.slice(0, 12).map((label) => {
    const [sheetName, column] = splitColumnLabel(label);
    const leftColumn = findColumn(left.sheets, sheetName, column);
    const rightColumn = findColumn(right.sheets, sheetName, column);
    return {
      label,
      left: leftColumn?.total ?? null,
      right: rightColumn?.total ?? null,
      change: leftColumn && rightColumn ? delta(leftColumn.total, rightColumn.total) : null,
    };
  });
  for (const row of additionalNumeric) {
    if (!numeric.some((item) => item.label === row.label)) numeric.push(row);
  }

  const leftSignals = new Set(left.record.signals);
  const rightSignals = new Set(right.record.signals);
  return {
    names: [left.record.name, right.record.name],
    numeric,
    sharedSignals: [...leftSignals].filter((signal) => rightSignals.has(signal)),
    onlyLeft: [...leftSignals].filter((signal) => !rightSignals.has(signal)),
    onlyRight: [...rightSignals].filter((signal) => !leftSignals.has(signal)),
    note:
      "Comparison is based on extracted signals and numeric totals. Column sums may include header noise or unrelated numeric columns; review the source documents before relying on any difference.",
  };
}

function splitColumnLabel(label: string): [string, string] {
  const index = label.indexOf(": ");
  if (index < 0) return ["", label];
  return [label.slice(0, index), label.slice(index + 2)];
}

function findColumn(sheets: SheetSummary[], sheetName: string, column: string) {
  const sheet = sheets.find((item) => item.name === sheetName);
  return sheet?.numericColumns.find((item) => item.column === column) ?? null;
}

function delta(left: number | null, right: number | null): number | null {
  if (left === null || right === null) return null;
  return round2(right - left);
}
