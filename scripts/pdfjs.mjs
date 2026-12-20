// Runs before dev/build: the PDF reader's worker, fonts and decoders are served from /pdfjs.
import { cpSync } from "node:fs";
const from = "node_modules/pdfjs-dist/";
cpSync(from + "legacy/build/pdf.worker.min.mjs", "public/pdfjs/pdf.worker.min.mjs");
for (const d of ["cmaps", "standard_fonts", "wasm", "iccs"]) cpSync(from + d, "public/pdfjs/" + d, { recursive: true });
