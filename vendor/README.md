# Vendored officeparser

`officeparser.browser.slim.mjs` is the unmodified **officeparser 8.9.1** `dist/officeparser.browser.slim.mjs` build (MIT) from
<https://www.npmjs.com/package/officeparser> (source: <https://github.com/harshankur/officeParser>).

It is committed here so local document parsing works without installing `officeparser` and its
transitive `tesseract.js` dependency, whose `postinstall` script is blocked by pnpm's build-script approval
in DSH profiles. The slim bundle is self-contained; this plugin always calls it with OCR disabled.
Its embedded license notices are retained, and the upstream license text is in `officeparser.LICENSE`.
