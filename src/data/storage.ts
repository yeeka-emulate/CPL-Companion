import type { Workspace } from "../domain/types";
import { blank, migrate } from "./workspace";
const DB = "cpl-companion-v2:" + new URL(".", location.href).pathname,
  STORE = "workspace";
let knownCurrent: string | undefined;
async function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function save(w: Workspace) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite"),
        s = tx.objectStore(STORE),
        r = s.get("current");
      r.onsuccess = () => {
        const actual = JSON.stringify(r.result ?? null),
          next = JSON.stringify(w);
        if (actual === next) return;
        if (knownCurrent !== undefined && actual !== knownCurrent) {
          tx.abort();
          return;
        }
        if (r.result) s.put(r.result, "previous");
        s.put(w, "current");
      };
      tx.oncomplete = () => {
        knownCurrent = JSON.stringify(w);
        resolve();
      };
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(
          tx.error ??
            new Error(
              "Workspace changed in another tab. Export your edits or reload before saving.",
            ),
        );
    });
  } finally {
    db.close();
  }
}
// A pinned recovery point survives all subsequent autosaves, including edits
// immediately after an import. Failed writes abort the entire transaction.
export async function checkpoint(w: Workspace) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(w, "before-replace");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function load(key = "current"): Promise<Workspace | null> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const r = db.transaction(STORE).objectStore(STORE).get(key);
      r.onsuccess = () => {
        try {
          if (key === "current")
            knownCurrent = JSON.stringify(r.result ?? null);
          resolve(r.result ? migrate(r.result) : null);
        } catch (e) {
          reject(e);
        }
      };
      r.onerror = () => reject(r.error);
    });
  } finally {
    db.close();
  }
}
export function legacyBackup(): Workspace | null {
  const preferred = [
    "teamPlannerStable",
    "teamPlannerV110RC13",
    "teamPlannerV110RC1",
    "teamPlannerV100RC13_9_2",
  ];
  const keys = [
    ...preferred,
    ...Object.keys(localStorage)
      .filter((k) => /^teamPlannerV/.test(k) && !preferred.includes(k))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
  ];
  let failure: unknown;
  for (const key of keys) {
    const raw = localStorage.getItem(key);
    if (raw)
      try {
        return migrate(JSON.parse(raw));
      } catch (e) {
        failure = e;
      }
  }
  if (failure) throw failure;
  return null;
}
export async function initialize() {
  return (await load()) ?? blank();
}
export function exportBackup(w: Workspace) {
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(w, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = "CPL-Companion-v2.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

export function exportLegacy(w: Workspace) {
  if (!w.legacy) throw new Error("No V1 archive");
  const u = URL.createObjectURL(
    new Blob([JSON.stringify(w.legacy, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = "CPL-Companion-original-v1.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
