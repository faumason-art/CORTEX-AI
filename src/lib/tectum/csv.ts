/**
 * TECTUM CSV parser for user-authorised knowledge imports.
 * Pure and browser-safe; no external request is performed.
 */
export const CSV_MAX_ROWS = 2_000;
export const CSV_MAX_CHARS = 1_000_000;

export const CSV_METADATA_COLUMNS = [
  "provider_id",
  "source_url",
  "source_title",
  "publisher",
  "published_at",
  "retrieved_at",
  "jurisdiction",
  "address",
  "suburb",
  "city",
  "region",
  "postcode",
  "property_type",
  "title_id",
  "valuation_id",
  "parcel_id",
  "latitude",
  "longitude",
  "attribute",
  "value",
  "unit",
  "currency",
  "effective_from",
  "effective_to",
  "as_of",
  "notes",
  "source_class",
] as const;

export interface CsvRow {
  rowNumber: number;
  cells: Record<string, string>;
}

export interface CsvParseError {
  row?: number;
  code?: string;
  message: string;
}

export interface CsvParseResult {
  headers: string[];
  rows: CsvRow[];
  errors: CsvParseError[];
  truncated: boolean;
}

export function normaliseHeader(header: string): string {
  return header
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function parseCsv(input: string, maxRows = CSV_MAX_ROWS): CsvParseResult {
  const errors: CsvParseError[] = [];
  if (typeof input !== "string" || !input.trim()) {
    return { headers: [], rows: [], errors: [{ code: "EMPTY_CSV", message: "The uploaded CSV is empty." }], truncated: false };
  }
  if (input.length > CSV_MAX_CHARS) {
    errors.push({ code: "CSV_TOO_LARGE", message: `The CSV exceeds the ${CSV_MAX_CHARS.toLocaleString()} character limit.` });
    return { headers: [], rows: [], errors, truncated: true };
  }

  const records: string[][] = [];
  let record: string[] = [];
  let cell = "";
  let inQuotes = false;
  let line = 1;
  let recordStartLine = 1;
  let truncated = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
        if (char === "\n") line += 1;
      }
      continue;
    }

    if (char === '"') {
      if (cell.length === 0) {
        inQuotes = true;
      } else {
        cell += char;
      }
    } else if (char === ",") {
      record.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      record.push(cell);
      if (record.some((value) => value.trim() !== "")) {
        if (records.length >= maxRows + 1) {
          truncated = true;
          break;
        }
        records.push(record);
      }
      record = [];
      cell = "";
      line += 1;
      recordStartLine = line;
    } else {
      cell += char;
    }
  }

  if (inQuotes) {
    errors.push({ row: recordStartLine, code: "UNCLOSED_QUOTE", message: "A quoted CSV field is not closed." });
  }
  if (cell.length > 0 || record.length > 0) {
    record.push(cell);
    if (record.some((value) => value.trim() !== "")) {
      if (records.length >= maxRows + 1) {
        truncated = true;
      } else {
        records.push(record);
      }
    }
  }
  if (truncated) {
    errors.push({ code: "ROW_LIMIT", message: `CSV import is limited to ${maxRows.toLocaleString()} data rows per job. Split the file and continue in another job.` });
  }
  if (!records.length) {
    errors.push({ code: "NO_HEADER", message: "No CSV header row was found." });
    return { headers: [], rows: [], errors, truncated };
  }

  const rawHeaders = records[0].map(normaliseHeader);
  const seen = new Set<string>();
  const headers = rawHeaders.map((header, index) => {
    let next = header || `column_${index + 1}`;
    if (seen.has(next)) {
      errors.push({ code: "DUPLICATE_HEADER", message: `Duplicate header "${next}" has been renamed to "${next}_${index + 1}".` });
      next = `${next}_${index + 1}`;
    }
    seen.add(next);
    return next;
  });

  const rows: CsvRow[] = [];
  records.slice(1).forEach((values, index) => {
    const rowNumber = index + 2;
    if (values.length > headers.length) {
      errors.push({ row: rowNumber, code: "EXTRA_CELLS", message: `Row ${rowNumber} has ${values.length - headers.length} extra cell(s); they were ignored.` });
    }
    const cells: Record<string, string> = {};
    headers.forEach((header, headerIndex) => {
      cells[header] = (values[headerIndex] ?? "").trim();
    });
    rows.push({ rowNumber, cells });
  });

  return { headers, rows, errors, truncated };
}

export function csvTemplate(): string {
  return [
    "provider_id,source_title,publisher,source_url,published_at,retrieved_at,jurisdiction,address,suburb,city,region,postcode,property_type,title_id,valuation_id,parcel_id,latitude,longitude,attribute,value,unit,currency,effective_from,effective_to,as_of,notes,source_class",
    "linz-data-service,LINZ parcel extract (downloaded),LINZ,https://data.linz.govt.nz/,2026-01-15,2026-12-30,NZ,14 Harbour View Road,Wellington Central,Wellington,Wellington,6011,residential,,,DP 12345,,-41.2865,174.7762,land_area_sqm,420,m²,NZD,2026-01-15,,2026-01-15,Replace this example with your own authorised extract.",
  ].join("\n");
}
