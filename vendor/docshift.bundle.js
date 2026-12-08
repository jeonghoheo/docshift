var DocShift = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // app.mjs
  var app_exports = {};
  __export(app_exports, {
    CSV_COLUMNS: () => CSV_COLUMNS,
    MODES: () => MODES,
    NoTextLayerError: () => NoTextLayerError,
    runMode: () => runMode
  });

  // core.mjs
  var CSV_COLUMNS = ["document_type", "date", "amount", "currency", "issuer", "document_number", "source_page"];
  function itemsToLines(items) {
    const raw = [];
    for (const it of items) {
      const str = typeof it?.str === "string" ? it.str : "";
      if (!str.trim()) continue;
      const tr = Array.isArray(it.transform) ? it.transform : [1, 0, 0, 1, 0, 0];
      const x = Number(tr[4]) || 0;
      const y = Number(tr[5]) || 0;
      const size = Math.abs(Number(tr[3]) || Number(tr[0]) || 10) || 10;
      const w = Number(it.width) || str.length * size * 0.5;
      raw.push({ str: str.replace(/\s+/g, " "), x, y, size, w });
    }
    raw.sort((a, b) => Math.abs(b.y - a.y) > 0.5 ? b.y - a.y : a.x - b.x);
    const lines = [];
    for (const it of raw) {
      const tol = Math.max(2, it.size * 0.55);
      let line = null;
      for (let i = lines.length - 1; i >= 0 && i >= lines.length - 6; i--) {
        if (Math.abs(lines[i].y - it.y) <= tol) {
          line = lines[i];
          break;
        }
      }
      if (!line) {
        line = { y: it.y, x: it.x, size: it.size, items: [] };
        lines.push(line);
      }
      line.items.push(it);
      line.y = Math.min(line.y, it.y);
      line.x = Math.min(line.x, it.x);
    }
    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      let text = "";
      const spans = [];
      let prevEnd = null;
      for (const it of line.items) {
        if (prevEnd !== null && it.x - prevEnd > it.size * 0.18) text += " ";
        const start = text.length;
        text += it.str;
        spans.push({ start, end: text.length, x: Math.round(it.x), y: Math.round(line.y) });
        prevEnd = it.x + (it.w || 0);
      }
      line.text = text.replace(/\s+/g, " ").trim();
      line.spans = spans;
    }
    lines.sort((a, b) => Math.abs(b.y - a.y) > 0.5 ? b.y - a.y : a.x - b.x);
    return lines.filter((l) => l.text);
  }
  function xAt(line, index) {
    const spans = line.spans || [];
    for (const s of spans) if (index >= s.start && index < s.end) return s.x;
    return spans.length ? spans[spans.length - 1].x : Math.round(line.x);
  }
  var MIN_TEXT_CHARS = 20;
  function textLayerStats(pages) {
    let chars = 0;
    let lines = 0;
    for (const p of pages) {
      for (const l of p.lines) {
        chars += l.text.replace(/\s/g, "").length;
        lines += 1;
      }
    }
    return { chars, lines, pages: pages.length, hasTextLayer: chars >= MIN_TEXT_CHARS };
  }
  function labeledValue(lines, patterns) {
    for (const pattern of patterns) {
      for (const line of lines) {
        const m = pattern.exec(line.text);
        if (!m) continue;
        const after = m.index + m[0].length;
        const rest = line.text.slice(after).replace(/^[\s:：\-–—=]+/, "").trim();
        if (rest) return { value: rest, line, at: after };
        const idx = lines.indexOf(line);
        if (idx >= 0 && idx + 1 < lines.length) {
          const next = lines[idx + 1].text.trim();
          if (next && !/[:：]/.test(next.slice(0, 6))) return { value: next, line: lines[idx + 1], at: 0 };
        }
      }
    }
    return null;
  }
  var DATE_RE = /(\d{4})\s*[-./\uB144]\s*(\d{1,2})\s*[-./\uC6D4]\s*(\d{1,2})\s*\uC77C?/;
  function normalizeDate(s) {
    if (!s) return "";
    const m = DATE_RE.exec(s);
    if (!m) return "";
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
    return `${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  var AMOUNT_LABELS_PRIORITY = [
    /(?:\uD569\uACC4\s*\uAE08\uC561|\uCD1D\s*\uAE08\uC561|\uCD1D\uC561|\uCCAD\uAD6C\s*\uAE08\uC561|\uACB0\uC81C\s*\uAE08\uC561|grand\s*total|total\s*amount|amount\s*due|balance\s*due|total)\s*[:：]?/i,
    /(?:\uACC4\uC57D\s*\uAE08\uC561|\uACF5\uAE09\s*\uAC00\uC561|\uACF5\uAE09\uAC00|\uBCF4\uC99D\uAE08|\uAE08\uC561|subtotal|deposit|amount)\s*[:：]?/i
  ];
  var AMOUNT_TOKEN = /([₩$€¥]\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/;
  var AMOUNT_EXCLUDE = /(\uACC4\uC88C|\uC8FC\uBBFC|\uC0AC\uC5C5\uC790|\uC804\uD654|\uC5F0\uB77D\uCC98|\uD734\uB300|\uD329\uC2A4|\uBC88\uD638|\uBE44\uC728|\uC728|%|tel|fax|phone|account|ssn|no\.|reg\.)/i;
  function parseAmount(text) {
    const m = AMOUNT_TOKEN.exec(text || "");
    if (!m) return null;
    const symbol = (m[1] || "").trim();
    const normalized = m[2].replace(/,/g, "");
    return { value: normalized, symbol, raw: m[0].trim() };
  }
  function findAmount(lines) {
    for (const pattern of AMOUNT_LABELS_PRIORITY) {
      for (const line of lines) {
        const m = pattern.exec(line.text);
        if (!m) continue;
        const rest = line.text.slice(m.index + m[0].length);
        const parsed = parseAmount(rest);
        if (parsed) return { ...parsed, line, at: m.index + m[0].length };
      }
    }
    let best = null;
    for (const line of lines) {
      if (AMOUNT_EXCLUDE.test(line.text)) continue;
      const re = new RegExp(AMOUNT_TOKEN.source, "g");
      let m;
      while (m = re.exec(line.text)) {
        const normalized = m[2].replace(/,/g, "");
        const num = Number(normalized);
        if (!Number.isFinite(num)) continue;
        const looksLikeYear = /^(19|20)\d{2}$/.test(normalized) && !m[1];
        if (looksLikeYear) continue;
        if (num < 1e3 && !/\.\d{2}$/.test(normalized)) continue;
        if (!best || num > best.num) best = { value: normalized, symbol: (m[1] || "").trim(), raw: m[0], num, line, at: m.index };
      }
    }
    return best;
  }
  var CURRENCY_SYMBOL = { "\u20A9": "KRW", "$": "USD", "\u20AC": "EUR", "\xA5": "JPY" };
  function normalizeCurrency(s) {
    if (!s) return "";
    const t = String(s).trim();
    const code = /\b(KRW|USD|EUR|JPY|CNY|GBP|AUD|CAD|CHF|HKD|SGD)\b/i.exec(t);
    if (code) return code[1].toUpperCase();
    if (/\uC6D0\b|\uC6D0\uD654|￦/.test(t)) return "KRW";
    for (const [sym, c] of Object.entries(CURRENCY_SYMBOL)) if (t.includes(sym)) return c;
    return "";
  }
  function findCurrency(lines, amountSymbol) {
    const labeled = labeledValue(lines, [/(?:\uD1B5\uD654|\uD1B5\uD654\s*\uCF54\uB4DC|currency|ccy)\s*[:：]?/i]);
    if (labeled) {
      const c = normalizeCurrency(labeled.value);
      if (c) return { value: c, line: labeled.line, at: labeled.at };
    }
    for (const line of lines) {
      const code = /\b(KRW|USD|EUR|JPY|CNY|GBP|AUD|CAD|CHF|HKD|SGD)\b/i.exec(line.text);
      if (code) return { value: code[1].toUpperCase(), line, at: code.index };
    }
    if (amountSymbol) {
      const c = normalizeCurrency(amountSymbol);
      if (c) return { value: c, line: null, at: 0 };
    }
    for (const line of lines) {
      const sym = /[₩$€¥]|\uC6D0\uD654|￦/.exec(line.text);
      if (sym) {
        const c = normalizeCurrency(sym[0]);
        if (c) return { value: c, line, at: sym.index };
      }
    }
    return null;
  }
  var DOCNO_LABELS = [
    /(?:\uBB38\uC11C\s*\uBC88\uD638|\uACC4\uC0B0\uC11C\s*\uBC88\uD638|\uC778\uBCF4\uC774\uC2A4\s*\uBC88\uD638|\uC2B9\uC778\s*\uBC88\uD638|\uAD00\uB9AC\s*\uBC88\uD638|invoice\s*(?:no\.?|number|#)|document\s*(?:no\.?|number|#)|doc(?:ument)?\s*#|ref(?:erence)?(?:\s*no\.?)?)\s*[:：]?/i
  ];
  function findDocNo(lines) {
    const labeled = labeledValue(lines, DOCNO_LABELS);
    if (labeled) {
      const token = /[A-Za-z0-9][A-Za-z0-9._\-\/]{1,}/.exec(labeled.value);
      if (token) return { value: token[0].replace(/[.,;]+$/, ""), line: labeled.line, at: labeled.at };
    }
    for (const line of lines) {
      const m = /\b[A-Z]{2,6}[-/]\d{4}[-/]\d{3,6}\b/.exec(line.text);
      if (m) return { value: m[0], line, at: m.index };
    }
    return null;
  }
  var ISSUER_LABELS = [
    /(?:\uBC1C\uD589\uCC98|\uBC1C\uD589\uC790|\uACF5\uAE09\uC790\uBA85|\uACF5\uAE09\uC790|\uACF5\uAE09\s*\uBC95\uC778|\uC0C1\uD638|\uBC95\uC778\uBA85|\uD68C\uC0AC\uBA85|\uC5C5\uCCB4\uBA85|issuer|vendor|seller|biller|supplier)\s*[:：]?/i
  ];
  function findIssuer(lines) {
    const labeled = labeledValue(lines, ISSUER_LABELS);
    if (labeled) return { value: labeled.value, line: labeled.line, at: labeled.at };
    for (const line of lines) {
      if (/[:：]/.test(line.text)) continue;
      if (line.text.length > 50) continue;
      if (/(\uC8FC\uC2DD\uD68C\uC0AC|\(\uC8FC\)|㈜|\uD68C\uACC4\uBC95\uC778|\uC138\uBB34\uBC95\uC778|\uBC95\uBB34\uBC95\uC778|Inc\.|Ltd\.|LLC|LLP|Corp\.|Co\.)/.test(line.text)) {
        return { value: line.text.trim(), line, at: 0 };
      }
    }
    return null;
  }
  function findDocTitle(lines) {
    const labeled = labeledValue(lines, [/(?:\uBB38\uC11C\uBA85|\uC81C\uBAA9|\uAC74\uBA85|subject|title|document\s*(?:name|type))\s*[:：]?/i]);
    if (labeled) return { value: labeled.value, line: labeled.line, at: labeled.at };
    for (const line of lines) {
      const t = line.text.trim();
      if (!t || t.length > 40) continue;
      if (/[:：]/.test(t)) continue;
      if (/\d{3,}/.test(t)) continue;
      if (/(\uD569\uACC4|\uAE08\uC561|total|amount|date|\uB0A0\uC9DC|\uD398\uC774\uC9C0|page)/i.test(t)) continue;
      return { value: t, line, at: 0 };
    }
    return null;
  }
  function extractRowFromLines(lines, { page, isFirstPage }) {
    const title = isFirstPage ? findDocTitle(lines) : null;
    const date = labeledValue(lines, [/(?:\uBC1C\uD589\uC77C|\uC791\uC131\uC77C|\uACC4\uC57D\uC77C|\uAC70\uB798\uC77C|\uCCAD\uAD6C\uC77C|\uACB0\uC81C\s*\uAE30\uD55C|\uC77C\uC790|invoice\s*date|issue\s*date|date\s*of\s*issue|document\s*date|date)\s*[:：]?/i]);
    const dateVal = normalizeDate(date?.value || "") || (() => {
      for (const line of lines) {
        const v = normalizeDate(line.text);
        if (v) return v;
      }
      return "";
    })();
    const amount = findAmount(lines);
    const currency = findCurrency(lines, amount?.symbol);
    const docNo = findDocNo(lines);
    const issuer = findIssuer(lines);
    return {
      row: {
        document_type: title ? title.value : "",
        date: dateVal,
        amount: amount ? amount.value : "",
        currency: currency ? currency.value : "",
        issuer: issuer ? issuer.value : "",
        document_number: docNo ? docNo.value : "",
        source_page: String(page)
      },
      located: { title, amount, currency, docNo, issuer }
    };
  }
  function extractRows(pages) {
    const rows = [];
    pages.forEach((p, i) => {
      const { row } = extractRowFromLines(p.lines, { page: p.page ?? i + 1, isFirstPage: i === 0 });
      const filled = CSV_COLUMNS.filter((c) => c !== "source_page" && row[c]).length;
      if (filled > 0) rows.push(row);
    });
    return rows;
  }
  function scanLine(line, page) {
    const findings = [];
    const text = line.text;
    const taken = [];
    const isTaken = (s, e) => taken.some(([a, b]) => s < b && e > a);
    const add = (type, s, e, value, confidence) => {
      if (isTaken(s, e)) return;
      taken.push([s, e]);
      findings.push({
        page,
        type,
        value,
        location: `x ${xAt(line, s)}, y ${Math.round(line.y)} (chars ${s + 1}-${e} in line)`,
        context: text.length > 43 ? text.slice(0, 40) + "\u2026" : text,
        confidence
      });
    };
    for (const m of text.matchAll(/\b\d{6}\s?[-–]\s?[1-8]\d{6}\b/g)) {
      add("Korean RRN", m.index, m.index + m[0].length, m[0], "pattern match");
    }
    for (const m of text.matchAll(/(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g)) {
      add("SSN", m.index, m.index + m[0].length, m[0], "pattern match");
    }
    for (const m of text.matchAll(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g)) {
      add("Email", m.index, m.index + m[0].length, m[0], "pattern match");
    }
    for (const m of text.matchAll(/(?:\+82[\s-]?)?\b0\d{1,2}[-–.\s]?\d{3,4}[-–.\s]?\d{4}\b/g)) {
      add("Phone", m.index, m.index + m[0].length, m[0], "pattern match");
    }
    for (const m of text.matchAll(/(?:\+1[\s-]?)?\(?\b\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g)) {
      add("Phone", m.index, m.index + m[0].length, m[0], "pattern match (US)");
    }
    const acctLabel = /(?:\uACC4\uC88C\s*\uBC88\uD638|\uC785\uAE08\s*\uACC4\uC88C|\uACC4\uC88C|account\s*(?:no\.?|number)?|acct|iban)\s*[:：]?/i.exec(text);
    if (acctLabel) {
      const from = acctLabel.index + acctLabel[0].length;
      const rest = text.slice(from);
      const m = /\d[\d\-–\s]{5,}\d/.exec(rest);
      if (m) {
        const value = m[0].trim();
        const digits = value.replace(/\D/g, "");
        if (digits.length >= 8 && digits.length <= 20) {
          add("Account number", from + m.index, from + m.index + m[0].length, value, "label + pattern");
        }
      }
    }
    for (const m of text.matchAll(/(?<![\d-])\d{2,6}-\d{2,6}-\d{3,8}(?![\d-])/g)) {
      if (!isTaken(m.index, m.index + m[0].length)) {
        add("Account number", m.index, m.index + m[0].length, m[0], "pattern guess (candidate)");
      }
    }
    const nameLabel = /(?:\uC131\uBA85|\uC774\uB984|\uB2F4\uB2F9\uC790|\uB300\uD45C\uC790|\uC218\uC2E0\uC790|\uC218\uC2E0|\uACC4\uC57D\uC790|\uACE0\uAC1D\uBA85|\uC5F0\uB77D\s*\uB2F4\uB2F9|attn|name|contact)\s*[:：]?/i.exec(text);
    if (nameLabel) {
      const from = nameLabel.index + nameLabel[0].length;
      const rest = text.slice(from).trim();
      const korean = /^[\uAC00-\uD7A3]{2,4}(?=\s|$)/.exec(rest);
      const latin = /^[A-Z][a-z]+(?:\s[A-Z][a-z]+){1,2}/.exec(rest);
      const hit = korean || latin;
      if (hit) {
        const start = from + (rest.length - rest.trimStart().length);
        add("Name candidate", start, start + hit[0].length, hit[0], "label-based (verify)");
      }
    }
    return findings;
  }
  function scanPages(pages) {
    const out = [];
    const seen = /* @__PURE__ */ new Set();
    pages.forEach((p, i) => {
      const page = p.page ?? i + 1;
      for (const line of p.lines) {
        for (const f of scanLine(line, page)) {
          const key = `${f.page}|${f.type}|${f.value}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push(f);
        }
      }
    });
    return out;
  }
  function toCsv(rows) {
    const esc = (v) => {
      const s = v == null ? "" : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [CSV_COLUMNS.join(",")];
    for (const r of rows) lines.push(CSV_COLUMNS.map((c) => esc(r[c])).join(","));
    return "\uFEFF" + lines.join("\r\n") + "\r\n";
  }

  // pdftext.mjs
  async function readPdf(pdfjsLib, data) {
    const loading = pdfjsLib.getDocument({
      data: new Uint8Array(data),
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      verbosity: 0
    });
    const doc = await loading.promise;
    const pages = [];
    try {
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const tc = await page.getTextContent();
        pages.push({ page: i, lines: itemsToLines(tc.items) });
        page.cleanup();
      }
    } finally {
      await loading.destroy();
    }
    return pages;
  }

  // app.mjs
  var NoTextLayerError = class extends Error {
    constructor(stats) {
      super(
        `Text layer not found (${stats.chars} characters recognized, threshold ${MIN_TEXT_CHARS}). This looks like a scanned image PDF, and this version does not support OCR.`
      );
      this.name = "NoTextLayerError";
      this.stats = stats;
    }
  };
  var MODES = ["csv", "check"];
  async function runMode(pdfjsLib, bytes, mode) {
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
  return __toCommonJS(app_exports);
})();
