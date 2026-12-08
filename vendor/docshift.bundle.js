(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // core.mjs
  var core_exports = {};
  __export(core_exports, {
    CSV_COLUMNS: () => CSV_COLUMNS,
    MIN_TEXT_CHARS: () => MIN_TEXT_CHARS,
    displayWidth: () => displayWidth,
    extractRowFromLines: () => extractRowFromLines,
    extractRows: () => extractRows,
    formatFindingsTable: () => formatFindingsTable,
    itemsToLines: () => itemsToLines,
    normalizeCurrency: () => normalizeCurrency,
    normalizeDate: () => normalizeDate,
    padEndW: () => padEndW,
    scanLine: () => scanLine,
    scanPages: () => scanPages,
    textLayerStats: () => textLayerStats,
    toCsv: () => toCsv,
    xAt: () => xAt
  });
  var CSV_COLUMNS = ["\uBB38\uC11C\uBA85", "\uB0A0\uC9DC", "\uAE08\uC561", "\uD1B5\uD654", "\uBC1C\uD589\uCC98", "\uBB38\uC11C\uBC88\uD638", "\uC6D0\uBCF8\uD398\uC774\uC9C0"];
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
  var DATE_RE = /(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/;
  function normalizeDate(s) {
    if (!s) return "";
    const m = DATE_RE.exec(s);
    if (!m) return "";
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return "";
    return `${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  var AMOUNT_LABELS_PRIORITY = [
    /(?:합계\s*금액|총\s*금액|총액|청구\s*금액|결제\s*금액|grand\s*total|total\s*amount|amount\s*due|balance\s*due|total)\s*[:：]?/i,
    /(?:계약\s*금액|공급\s*가액|공급가|보증금|금액|subtotal|deposit|amount)\s*[:：]?/i
  ];
  var AMOUNT_TOKEN = /([₩$€¥]\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)/;
  var AMOUNT_EXCLUDE = /(계좌|주민|사업자|전화|연락처|휴대|팩스|번호|비율|율|%|tel|fax|phone|account|ssn|no\.|reg\.)/i;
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
    if (/원\b|원화|￦/.test(t)) return "KRW";
    for (const [sym, c] of Object.entries(CURRENCY_SYMBOL)) if (t.includes(sym)) return c;
    return "";
  }
  function findCurrency(lines, amountSymbol) {
    const labeled = labeledValue(lines, [/(?:통화|통화\s*코드|currency|ccy)\s*[:：]?/i]);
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
      const sym = /[₩$€¥]|원화|￦/.exec(line.text);
      if (sym) {
        const c = normalizeCurrency(sym[0]);
        if (c) return { value: c, line, at: sym.index };
      }
    }
    return null;
  }
  var DOCNO_LABELS = [
    /(?:문서\s*번호|계산서\s*번호|인보이스\s*번호|승인\s*번호|관리\s*번호|invoice\s*(?:no\.?|number|#)|document\s*(?:no\.?|number|#)|doc(?:ument)?\s*#|ref(?:erence)?(?:\s*no\.?)?)\s*[:：]?/i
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
    /(?:발행처|발행자|공급자명|공급자|공급\s*법인|상호|법인명|회사명|업체명|issuer|vendor|seller|biller|supplier)\s*[:：]?/i
  ];
  function findIssuer(lines) {
    const labeled = labeledValue(lines, ISSUER_LABELS);
    if (labeled) return { value: labeled.value, line: labeled.line, at: labeled.at };
    for (const line of lines) {
      if (/[:：]/.test(line.text)) continue;
      if (line.text.length > 50) continue;
      if (/(주식회사|\(주\)|㈜|회계법인|세무법인|법무법인|Inc\.|Ltd\.|LLC|LLP|Corp\.|Co\.)/.test(line.text)) {
        return { value: line.text.trim(), line, at: 0 };
      }
    }
    return null;
  }
  function findDocTitle(lines) {
    const labeled = labeledValue(lines, [/(?:문서명|제목|건명|subject|title|document\s*(?:name|type))\s*[:：]?/i]);
    if (labeled) return { value: labeled.value, line: labeled.line, at: labeled.at };
    for (const line of lines) {
      const t = line.text.trim();
      if (!t || t.length > 40) continue;
      if (/[:：]/.test(t)) continue;
      if (/\d{3,}/.test(t)) continue;
      if (/(합계|금액|total|amount|date|날짜|페이지|page)/i.test(t)) continue;
      return { value: t, line, at: 0 };
    }
    return null;
  }
  function extractRowFromLines(lines, { page, isFirstPage }) {
    const title = isFirstPage ? findDocTitle(lines) : null;
    const date = labeledValue(lines, [/(?:발행일|작성일|계약일|거래일|청구일|결제\s*기한|일자|invoice\s*date|issue\s*date|date\s*of\s*issue|document\s*date|date)\s*[:：]?/i]);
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
        \uBB38\uC11C\uBA85: title ? title.value : "",
        \uB0A0\uC9DC: dateVal,
        \uAE08\uC561: amount ? amount.value : "",
        \uD1B5\uD654: currency ? currency.value : "",
        \uBC1C\uD589\uCC98: issuer ? issuer.value : "",
        \uBB38\uC11C\uBC88\uD638: docNo ? docNo.value : "",
        \uC6D0\uBCF8\uD398\uC774\uC9C0: String(page)
      },
      located: { title, amount, currency, docNo, issuer }
    };
  }
  function extractRows(pages) {
    const rows = [];
    pages.forEach((p, i) => {
      const { row } = extractRowFromLines(p.lines, { page: p.page ?? i + 1, isFirstPage: i === 0 });
      const filled = CSV_COLUMNS.filter((c) => c !== "\uC6D0\uBCF8\uD398\uC774\uC9C0" && row[c]).length;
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
        \uD398\uC774\uC9C0: page,
        \uC720\uD615: type,
        \uAC12: value,
        \uC704\uCE58: `x ${xAt(line, s)}, y ${Math.round(line.y)} (\uC904 \uC548 \uBB38\uC790 ${s + 1}~${e})`,
        \uBB38\uB9E5: text.length > 43 ? text.slice(0, 40) + "\u2026" : text,
        \uC2E0\uB8B0: confidence
      });
    };
    for (const m of text.matchAll(/\b\d{6}\s?[-–]\s?[1-8]\d{6}\b/g)) {
      add("\uC8FC\uBBFC\uB4F1\uB85D\uBC88\uD638", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uC77C\uCE58");
    }
    for (const m of text.matchAll(/(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g)) {
      add("SSN", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uC77C\uCE58");
    }
    for (const m of text.matchAll(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g)) {
      add("\uC774\uBA54\uC77C", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uC77C\uCE58");
    }
    for (const m of text.matchAll(/(?:\+82[\s-]?)?\b0\d{1,2}[-–.\s]?\d{3,4}[-–.\s]?\d{4}\b/g)) {
      add("\uC804\uD654\uBC88\uD638", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uC77C\uCE58");
    }
    for (const m of text.matchAll(/(?:\+1[\s-]?)?\(?\b\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g)) {
      add("\uC804\uD654\uBC88\uD638", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uC77C\uCE58(\uBBF8\uAD6D)");
    }
    const acctLabel = /(?:계좌\s*번호|입금\s*계좌|계좌|account\s*(?:no\.?|number)?|acct|iban)\s*[:：]?/i.exec(text);
    if (acctLabel) {
      const from = acctLabel.index + acctLabel[0].length;
      const rest = text.slice(from);
      const m = /\d[\d\-–\s]{5,}\d/.exec(rest);
      if (m) {
        const value = m[0].trim();
        const digits = value.replace(/\D/g, "");
        if (digits.length >= 8 && digits.length <= 20) {
          add("\uACC4\uC88C\uBC88\uD638", from + m.index, from + m.index + m[0].length, value, "\uB77C\uBCA8+\uD328\uD134");
        }
      }
    }
    for (const m of text.matchAll(/(?<![\d-])\d{2,6}-\d{2,6}-\d{3,8}(?![\d-])/g)) {
      if (!isTaken(m.index, m.index + m[0].length)) {
        add("\uACC4\uC88C\uBC88\uD638", m.index, m.index + m[0].length, m[0], "\uD328\uD134 \uCD94\uC815(\uD6C4\uBCF4)");
      }
    }
    const nameLabel = /(?:성명|이름|담당자|대표자|수신자|수신|계약자|고객명|연락\s*담당|attn|name|contact)\s*[:：]?/i.exec(text);
    if (nameLabel) {
      const from = nameLabel.index + nameLabel[0].length;
      const rest = text.slice(from).trim();
      const korean = /^[가-힣]{2,4}(?=\s|$)/.exec(rest);
      const latin = /^[A-Z][a-z]+(?:\s[A-Z][a-z]+){1,2}/.exec(rest);
      const hit = korean || latin;
      if (hit) {
        const start = from + (rest.length - rest.trimStart().length);
        add("\uC774\uB984 \uD6C4\uBCF4", start, start + hit[0].length, hit[0], "\uB77C\uBCA8 \uAE30\uBC18(\uD655\uC778 \uD544\uC694)");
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
          const key = `${f.\uD398\uC774\uC9C0}|${f.\uC720\uD615}|${f.\uAC12}`;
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
  function displayWidth(s) {
    let w = 0;
    for (const ch of String(s)) {
      const c = ch.codePointAt(0);
      w += c >= 4352 && (c <= 4447 || c >= 11904 && c <= 42191 || c >= 44032 && c <= 55203 || c >= 63744 && c <= 64255 || c >= 65280 && c <= 65376 || c >= 65504 && c <= 65510) ? 2 : 1;
    }
    return w;
  }
  function padEndW(s, width) {
    return String(s) + " ".repeat(Math.max(0, width - displayWidth(s)));
  }
  function formatFindingsTable(findings) {
    const cols = ["\uD398\uC774\uC9C0", "\uC720\uD615", "\uAC12", "\uC704\uCE58", "\uC2E0\uB8B0"];
    const rows = findings.map((f) => [String(f.\uD398\uC774\uC9C0), f.\uC720\uD615, f.\uAC12, f.\uC704\uCE58, f.\uC2E0\uB8B0]);
    const widths = cols.map((c, i) => Math.max(displayWidth(c), ...rows.map((r) => displayWidth(r[i]))));
    const line = (cells) => cells.map((c, i) => padEndW(c, widths[i])).join("  ");
    return [line(cols), widths.map((w) => "-".repeat(w)).join("  "), ...rows.map(line)].join("\n");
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
        `\uD14D\uC2A4\uD2B8 \uB808\uC774\uC5B4\uB97C \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4 (\uC778\uC2DD\uB41C \uBB38\uC790 ${stats.chars}\uC790, \uAE30\uC900 ${MIN_TEXT_CHARS}\uC790). \uC2A4\uCE94 \uC774\uBBF8\uC9C0 PDF\uB85C \uBCF4\uC774\uBA70 \uC774 \uBC84\uC804\uC740 OCR\uC744 \uC9C0\uC6D0\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.`
      );
      this.name = "NoTextLayerError";
      this.stats = stats;
    }
  };
  var MODES = ["csv", "check"];
  async function runMode(pdfjsLib, bytes, mode) {
    if (!MODES.includes(mode)) throw new Error(`\uC54C \uC218 \uC5C6\uB294 \uBAA8\uB4DC: ${mode}`);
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

  // src/docshift-entry.js
  globalThis.DocShift = { ...core_exports, readPdf, runMode, NoTextLayerError };
})();
