import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/** RTS rejects uploads over 20 MB; stay safely under it. */
export const RTS_MAX_BYTES = 19 * 1024 * 1024;

// Tried in order until the file fits. Scanned BOLs are images, so lowering image
// resolution is what shrinks them; 150 dpi keeps handwriting and stamps readable.
const STEPS: { dpi: number; quality?: string }[] = [
  { dpi: 200 },
  { dpi: 150 },
  { dpi: 120 },
  { dpi: 100 },
];

/**
 * Returns the PDF unchanged if it is already small enough, otherwise a compressed copy
 * (needs Ghostscript `gs` on the machine). Throws if it can't get under the limit.
 */
export async function compressPdfForRts(pdf: Uint8Array, maxBytes = RTS_MAX_BYTES): Promise<{ data: Uint8Array; compressed: boolean; dpi?: number }> {
  if (pdf.byteLength <= maxBytes) return { data: pdf, compressed: false };
  const dir = await mkdtemp(join(tmpdir(), "bol-"));
  try {
    const input = join(dir, "in.pdf");
    await writeFile(input, pdf);
    let best: Uint8Array | null = null;
    for (const s of STEPS) {
      const out = join(dir, `out-${s.dpi}.pdf`);
      await run("gs", [
        "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.5",
        "-dDetectDuplicateImages=true", "-dDownsampleColorImages=true", "-dDownsampleGrayImages=true", "-dDownsampleMonoImages=true",
        "-dColorImageDownsampleType=/Bicubic", "-dGrayImageDownsampleType=/Bicubic",
        `-dColorImageResolution=${s.dpi}`, `-dGrayImageResolution=${s.dpi}`, `-dMonoImageResolution=${Math.max(s.dpi * 2, 300)}`,
        "-dAutoFilterColorImages=false", "-dColorImageFilter=/DCTEncode", "-dAutoFilterGrayImages=false", "-dGrayImageFilter=/DCTEncode",
        `-sOutputFile=${out}`, input,
      ], { timeout: 180_000, maxBuffer: 10 * 1024 * 1024 });
      const data = new Uint8Array(await readFile(out));
      if (!best || data.byteLength < best.byteLength) best = data;
      if (data.byteLength <= maxBytes) return { data, compressed: true, dpi: s.dpi };
    }
    throw new Error(`BOL is still ${(best!.byteLength / 1048576).toFixed(1)} MB after compression; needs splitting by hand.`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
