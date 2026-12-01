// Static build only: transactions that exist on the public explorer (the seed data's real Base Sepolia runs).
// Anything else happened on the in-browser chain, so it is shown without an explorer link.
let known: Set<string> | null = null;

export function setKnownTx(hashes: string[]) {
  known = new Set(hashes.map((h) => h.toLowerCase()));
}

export function isPublicTx(href: string) {
  const m = href.match(/\/tx\/(0x[0-9a-fA-F]{64})/);
  if (!m || !known) return true;
  return known.has(m[1].toLowerCase());
}
