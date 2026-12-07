// Usage: npx tsx scripts/compress-bol.ts <input.pdf> <output.pdf>
// Shrinks a BOL under RTS's 20 MB limit (unchanged if already small enough). Never touches the input file.
import { readFileSync, writeFileSync } from "node:fs";
import { compressPdfForRts } from "../src/lib/compress-pdf";

const [, , input, output] = process.argv;
if (!input || !output || input === output) { console.error("Usage: compress-bol.ts <input.pdf> <output.pdf> (different paths)"); process.exit(1); }
compressPdfForRts(new Uint8Array(readFileSync(input))).then((r) => {
  writeFileSync(output, r.data);
  console.log(`${(readFileSync(input).byteLength / 1048576).toFixed(1)} MB -> ${(r.data.byteLength / 1048576).toFixed(1)} MB${r.compressed ? ` (images at ${r.dpi} dpi)` : " (already under 20 MB)"}`);
}).catch((e) => { console.error(e.message); process.exit(1); });
