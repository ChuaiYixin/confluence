// Static build only: lets client components reach the in-browser chain without importing the database layer
// (which the local app must keep out of its client bundle). boot() registers the handler.
type Rpc = (args: { method: string; params?: unknown[] }) => Promise<unknown>;

const g = globalThis as unknown as { __confluenceRpc?: Rpc };

export function registerRpc(fn: Rpc) {
  g.__confluenceRpc = fn;
}

export const staticRpc: Rpc = (args) => {
  if (!g.__confluenceRpc) return Promise.reject(new Error("Chain not ready"));
  return g.__confluenceRpc(args);
};
