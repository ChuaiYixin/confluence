// Static build only: the payment page's built-in wallet. Each visitor gets a fresh key in localStorage; it signs
// real EIP-3009 authorisations (checked by the same verifier as in the local app) on the in-browser chain.
import { generatePrivateKey } from "viem/accounts";

const KEY = "confluence:wallet";

export function builtInWalletKey(): `0x${string}` {
  let k: string | null = null;
  try {
    k = localStorage.getItem(KEY);
  } catch {
    // storage blocked
  }
  if (!k) {
    k = generatePrivateKey();
    try {
      localStorage.setItem(KEY, k);
    } catch {
      // keep it for this page only
    }
  }
  return k as `0x${string}`;
}
