// Holds content shared into FamilyShield from another app (Android "Share" menu) until a screen picks it up.
// Kept in memory only: nothing is stored or uploaded until the user chooses to check it.

type Shared = { kind: "text"; text: string } | { kind: "file"; file: File };
let pending: Shared | null = null;
const listeners = new Set<() => void>();

export function putShared(item: Shared) {
  pending = item;
  listeners.forEach((l) => l());
}

export function takeSharedText(): string | null {
  if (pending?.kind !== "text") return null;
  const t = pending.text;
  pending = null;
  return t;
}

export function takeSharedFile(): File | null {
  if (pending?.kind !== "file") return null;
  const f = pending.file;
  pending = null;
  return f;
}

export function onShared(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
