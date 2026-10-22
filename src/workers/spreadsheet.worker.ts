import * as XLSX from "xlsx";
import { engine } from "../lib/mail-engine.mjs";

let workbook: XLSX.WorkBook | null = null;
self.onmessage = (
  event: MessageEvent<{ buffer?: ArrayBuffer; sheetName?: string }>,
) => {
  try {
    if (event.data.buffer) {
      workbook = XLSX.read(event.data.buffer, {
        type: "array",
        sheetRows: 50002,
        cellFormula: false,
        cellHTML: false,
        cellStyles: false,
      });
    }
    if (!workbook?.SheetNames.length)
      throw new Error("The file contains no worksheets.");
    const sheetName =
      event.data.sheetName ||
      workbook.SheetNames.find((name) => name !== "_AutoSheets_SendLog") ||
      "";
    if (sheetName === "_AutoSheets_SendLog")
      throw new Error("Select a data worksheet, not the delivery log.");
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) throw new Error("Worksheet not found.");
    const range = XLSX.utils.decode_range(
      worksheet["!fullref"] || worksheet["!ref"] || "A1",
    );
    if (
      range.e.r >= 50001 ||
      range.e.c >= 200 ||
      (range.e.r + 1) * (range.e.c + 1) > 1000000
    ) {
      throw new Error(
        "Use at most 50,000 data rows, 200 columns, and 1,000,000 cells per worksheet.",
      );
    }
    const matrix = XLSX.utils.sheet_to_json<string[]>(worksheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: true,
      range: 0,
    });
    const sheet = engine.normalize(matrix);
    self.postMessage({
      sheetName,
      sheetNames: workbook.SheetNames.filter(
        (name) => name !== "_AutoSheets_SendLog",
      ),
      sheet,
    });
  } catch (error) {
    self.postMessage({
      sheetName:
        event.data.sheetName ||
        workbook?.SheetNames.find((name) => name !== "_AutoSheets_SendLog") ||
        "",
      sheetNames:
        workbook?.SheetNames.filter((name) => name !== "_AutoSheets_SendLog") ||
        [],
      error:
        error instanceof Error
          ? error.message
          : "Unable to read this spreadsheet.",
    });
  }
};
