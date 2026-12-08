import { readPdf } from "./pdftext.mjs";
import { textLayerStats, extractRows, scanPages, toCsv, MIN_TEXT_CHARS } from "./core.mjs";

export { CSV_COLUMNS } from "./core.mjs";

export class NoTextLayerError extends Error {
  constructor(stats) {
    super(
      `Text layer not found (${stats.chars} characters recognized, threshold ${MIN_TEXT_CHARS}). ` +
        `This looks like a scanned image PDF, and this version does not support OCR.`
    );
    this.name = "NoTextLayerError";
    this.stats = stats;
  }
}

export const MODES = ["csv", "check"];

/**
 * @param {object} pdfjsLib pdf.js library (injected in both browser and Node)
 * @param {Uint8Array} bytes PDF bytes
 * @param {"csv"|"check"} mode
 */
export async function runMode(pdfjsLib, bytes, mode) {
  if (!MODES.includes(mode)) throw new Error(`Unknown mode: ${mode}`);
  const pages = await readPdf(pdfjsLib, bytes);
  const stats = textLayerStats(pages);
  if (!stats.hasTextLayer) throw new NoTextLayerError(stats);
  if (mode === "csv") {
    const rows = extractRows(pages);
    return { mode, stats, rows, csv: toCsv(rows) };
  }
  const findings = scanPages(pages);
  return { mode, stats, findings };
}
