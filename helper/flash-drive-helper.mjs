// Dispatch Portal flash drive helper (runs on Denis's laptop, Windows).
// Every minute it asks the portal for new files and saves them to the D: drive.
//
// Rules:
//  - It NEVER deletes anything.
//  - Paystub PDFs (in a \Paystubs\ folder) are overwritten with the newest version.
//  - Any other file that already exists is left alone (not overwritten).
//  - Files can only go under D:\Safety and Compliance\.
//
// Setup: install Node.js, then in this folder create helper.config.json:
//   { "portalUrl": "https://<portal address>", "token": "<HELPER_TOKEN from the portal settings>" }
// Run: node flash-drive-helper.mjs   (or set it to start with Windows, see README)

import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { dirname, join, win32 } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(readFileSync(join(here, "helper.config.json"), "utf8"));
const ROOT = (cfg.driveRoot ?? "D:\\Safety and Compliance").toLowerCase();
const headers = { Authorization: `Bearer ${cfg.token}` };

function allowed(p) {
  const n = win32.normalize(p);
  return n.toLowerCase().startsWith(ROOT + "\\") && !n.includes("..");
}

async function once() {
  if (!existsSync(cfg.driveRoot ?? "D:\\Safety and Compliance")) {
    console.log(new Date().toLocaleString(), "Flash drive not plugged in, will try again.");
    return;
  }
  const r = await fetch(`${cfg.portalUrl}/api/helper/queue`, { headers });
  if (!r.ok) throw new Error(`Portal said ${r.status}`);
  const items = await r.json();
  for (const it of items) {
    let error;
    try {
      const target = win32.normalize(it.targetPath);
      if (!allowed(target)) throw new Error("Path outside the Safety and Compliance folder");
      const isPaystub = target.toLowerCase().includes("\\paystubs\\");
      if (existsSync(target) && !isPaystub) {
        console.log("Already there, left alone:", target);
      } else {
        const f = await fetch(`${cfg.portalUrl}/api/helper/file/${it.id}`, { headers });
        if (!f.ok) throw new Error(`Download failed ${f.status}`);
        const buf = Buffer.from(await f.arrayBuffer());
        mkdirSync(win32.dirname(target), { recursive: true });
        const tmp = target + ".part";
        writeFileSync(tmp, buf);
        renameSync(tmp, target); // replaces the old paystub version in one step
        console.log(new Date().toLocaleString(), "Saved:", target);
      }
    } catch (e) {
      error = String(e?.message ?? e);
      console.error("Could not save", it.targetPath, error);
    }
    await fetch(`${cfg.portalUrl}/api/helper/done/${it.id}`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(error ? { error } : {}) });
  }
}

async function loop() {
  try { await once(); } catch (e) { console.error(new Date().toLocaleString(), String(e?.message ?? e)); }
  setTimeout(loop, 60_000);
}
console.log("Dispatch Portal flash drive helper started.");
loop();
