import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, normalize } from "node:path";

// File storage. Development: local folder (.data/files).
// Hosting: swap for private cloud storage (same two functions) once the host is chosen.
const ROOT = process.env.FILE_STORAGE_DIR ?? "./.data/files";

function safe(key: string) {
  const p = normalize(key).replace(/^(\.\.(\/|\\|$))+/, "");
  if (p.startsWith("/") || p.includes("..")) throw new Error("Bad storage key");
  return join(ROOT, p);
}

export async function putFile(key: string, data: Uint8Array): Promise<string> {
  const p = safe(key);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, data);
  return key;
}

export async function getFile(key: string): Promise<Buffer> {
  return readFile(safe(key));
}
