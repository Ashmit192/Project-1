# CIN & LLPIN Checker

[Open the live checker](https://rawcdn.githack.com/Ashmit192/Project-1/89eb48be0d048a43ce993888a03a2b219c11d0e3/dist/index.html)

A browser-only bulk format checker for Indian company and LLP identifiers. This is an independent design exercise for FileSure. No account, API key, external fonts, analytics or registry connection is required. Input stays in the page.

## Run locally

Serve the contents of `dist/` over HTTP. For example, run `python3 -m http.server 3000 --directory dist` and visit http://localhost:3000. ES modules require a server in most browsers. There is no build step. Run `node --test` from the repository root with Node.js 20 or newer.

## Use

Paste one identifier per line or select **Try sample data**. Click **Check numbers** or press Ctrl/Command + Enter. Filter the results, download the filtered set as CSV or use **Edit line** to select a bad entry. Editing the input removes outdated results. Empty lines are skipped. Repeats keep their own line numbers. Case is normalised for validation and the CSV retains the trimmed original input.

## What “valid” means

A valid result means the identifier passed local format checks. The tool cannot verify issuance, ownership, the actual industry assignment, current listing, or registry status. A syntactically valid serial number can be unassigned. A stale CIN may describe a company before a change of state, class or listing.

| CIN positions | Example | Check |
| --- | --- | --- |
| 1 | L | L for listed or U for unlisted |
| 2–6 | 17110 | Five digits for the industry |
| 7–8 | MH | Recognised state, territory or regional registry code |
| 9–12 | 1973 | Four digits from 1850 to the device's current year |
| 13–15 | PLC | Recognised company type |
| 16–21 | 019786 | Six registration digits, including leading zeros |

The year bounds are a plausibility rule. The code tables include regional and common alternate abbreviations. They are maintained locally and may miss rare or new codes. A code being recognised does not establish that the MCA assigned it in that year. No assumption is made about which combinations of listing and class are legally possible.

An LLPIN uses three ASCII letters, a literal hyphen and four digits. It has no state or incorporation year fields. Company listing status does not apply. See MCA master data for registry details. Foreign LLP registration numbers are outside this format.

## Implementation

- `dist/checker.mjs` holds the tables, independent field checks, line tracking and CSV escaping.
- `dist/app.mjs` manages form state, a scrolling line-number gutter, filters and 25-row pages. It uses text nodes for pasted strings. The CSV escapes quotes and prefixes formula-like values with an apostrophe. Import serial-number columns as text in spreadsheets to preserve leading zeros.
- `dist/index.html` and `dist/style.css` define the form, keyboard-accessible guide and responsive result layout. `city.svg` and `mark.svg` are original illustrations. The local Inter variable font is distributed under the accompanying Open Font License.
- `tests/checker.test.mjs` covers examples, edge cases, duplicate lines, formula prefixes and a 50,001-entry batch. Processing and export run on the main thread, so exceptionally large pastes can pause the browser.

## References

- [Ministry of Corporate Affairs statement on CIN](https://pib.gov.in/newsite/PrintRelease.aspx?relid=73930)
- [TaxGuru’s explanation of the six sections](https://taxguru.in/company-law/corporate-identification-number-cin.html)
- [CIN structure overview](https://en.wikipedia.org/wiki/Corporate_Identification_Number)
- Sample records for [L17110MH1973PLC019786](https://www.zaubacorp.com/company/L17110MH1973PLC019786) and [AAA-1234](https://www.zaubacorp.com/llp/AAA-1234)
- Cross-checks for [GAP](https://www.zaubacorp.com/company/U74999MH1921GAP000906), [GAT](https://www.zaubacorp.com/company/U74210MH1977GAT019689) and [PN / FLC](https://www.zaubacorp.com/company/U29240PN2004FLC129486)
