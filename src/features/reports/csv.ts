import Papa from "papaparse";

/** Downloads rows as a CSV file (opens fine in Excel and Google Sheets). */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  // The BOM makes Excel read ₹ and other non-English text correctly.
  const text = "\uFEFF" + Papa.unparse(rows);
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
