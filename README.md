# docshift

**Reads the text layer of a PDF entirely inside your browser — no upload, no server, no account — and gives you either a CSV row per document page or a checklist of likely sensitive values.**

## Work with me

I remove manual PDF and Excel entry work for small offices: invoice fields into a CSV or Excel sheet, and a redaction check before a file leaves the office. Everything is delivered by email — no calls, no meetings.

Send one sample file and I quote a fixed price before any work starts.

- Audits from $300 · builds from $600
- Builds: 30% to start, 70% on delivery
- Scanned PDFs with no text layer need OCR, which this tool does not do — ask before assuming it is covered

Contact: **iskrakr1992@gmail.com**

---

## Run it (two steps)

1. Download this repository: green **Code** button → **Download ZIP**, then unzip. (Or `git clone`.)
2. Open `index.html` in any modern browser — double-click it. That's it.

No install, no build step, no server, no internet connection needed. Keep `index.html`, `vendor/` and `samples/` as siblings in the same folder; `vendor/` holds the two local script bundles the page loads.

The interface is English. Drag a PDF onto the drop zone (or use **Choose file…**), then pick a mode:

- **Extract to table** — invoice fields into a CSV table you can open in Excel
- **Check for exposed data** — candidate sensitive values as a checklist

## What it outputs

**Extract to table** — a CSV table you can download, with one row per page of the document (a single-page invoice gives one row; a page with no recognisable fields produces no row). Seven columns, always with the same English header line:

```
document_type,date,amount,currency,issuer,document_number,source_page
```

| document_type | date | amount | currency | issuer | document_number | source_page |
|---|---|---|---|---|---|---|
| document type | date | amount | currency | issuer | document number | source page |

The header stays this fixed ASCII line whatever language the document is in. Cell values are copied out of the PDF as printed, so a Korean invoice keeps its Korean document type and issuer name.

An empty cell means *not found in the document* — the tool never guesses or fills a field from context.

**Check for exposed data** — a table of candidate sensitive values, one per row: **Page, Type, Value, Position (x, y in the page's coordinate space, plus the character range inside that line), Basis** (why it matched) and **Context** (the surrounding text). Types covered: Korean resident registration number, US SSN, email address, phone number (Korean, +82, US), account number (label-based and pattern-based), and name candidates.

This is a checklist, **not a safety verdict**: zero candidates does not mean the document is clean, and a pattern hit is not necessarily sensitive. Compare against the original yourself. The tool never modifies the PDF and never applies redaction for you.

## What it does NOT do

- **No OCR.** Scanned or photographed PDFs have no text layer and fail with a visible error ("Text layer not found") instead of producing empty rows. Try `samples/scanned-no-text.pdf` to see it.
- **No cloud, no uploads, no accounts, no telemetry.** Your file goes from the file picker into memory and stays there.
- **No server, no background process, no network dependency.** There is nothing to install and nothing running after you close the tab. If `vendor/` is missing, the page shows an error and disables the drop zone rather than fetching the library from a CDN.
- **No automatic redaction.** It points at candidates; a human decides.
- **No table reconstruction, and no splitting one PDF into several invoices.** It reads seven invoice header fields and writes the row for that page; a PDF that holds several invoices is not divided per invoice.
- **Windows is untested.** The v1 pass ran on macOS (Node 22); no Windows run is recorded.
- Only PDFs, only text-layer PDFs, and only Korean and US patterns. Non-PDF files and password-protected PDFs are rejected.

## Prove it makes zero network requests

```sh
grep -c -E "fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?://" index.html vendor/docshift.bundle.js
```

Expected output — both files zero:

```
index.html:0
vendor/docshift.bundle.js:0
```

Those two files are the page and its application code; the only other script the page loads is `vendor/pdfjs.bundle.js`, a local file. The vendored pdf.js bundle does contain pdf.js's own URL-loading transport code, but docshift never hands it a URL: your file arrives through `<input type="file">` and reaches pdf.js as bytes (`getDocument({ data })`), never as an address.

For a runtime confirmation: open DevTools → **Network** tab, clear it, drop a PDF in, run both modes, and watch that no request appears.

## Samples

Synthetic, generated for this repository — no real people or companies. The results are deterministic:

| File | Expected result |
|---|---|
| `samples/clean-invoice.pdf` | extract: 1 row — 2024-03-15 / 1320000 / KRW / TAX-2024-0142 / page 1 (document type and issuer are Korean text copied from the PDF unchanged) |
| `samples/invoice-en.pdf` | extract: 1 row — INVOICE / 2024-11-08 / 4850.00 / USD / Northwind Accounting LLP / INV-2024-2211 / page 1 |
| `samples/pii-contract.pdf` | check: 8 candidates on 2 pages (4 + 4) |
| `samples/scanned-no-text.pdf` | fails: "Text layer not found (0 characters recognized, threshold 20)" |

One invoice sample is a Korean tax invoice and the other is an English invoice. Extraction rules cover both languages, and extracted values stay exactly as printed — the header line is the only thing that is always English.

## License

MIT — see [LICENSE](LICENSE). The vendored PDF renderer is [pdf.js](https://github.com/mozilla/pdf.js), built from `pdfjs-dist` 6.5.438 and licensed Apache-2.0 by Mozilla; that license applies to `vendor/pdfjs.bundle.js`.