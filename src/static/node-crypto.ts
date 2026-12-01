// Static build only (aliased over "node:crypto"): the two functions the app uses, on browser primitives.
import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha2";

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

class Bytes extends Uint8Array {
  toString(encoding?: string) {
    if (encoding === "hex") return hex(this);
    return super.toString();
  }
}

export function randomBytes(n: number) {
  const b = new Bytes(n);
  crypto.getRandomValues(b);
  return b;
}

export function createHmac(_alg: "sha256", key: string) {
  const enc = new TextEncoder();
  let data = new Uint8Array(0);
  const api = {
    update(chunk: string) {
      const next = enc.encode(chunk);
      const merged = new Uint8Array(data.length + next.length);
      merged.set(data);
      merged.set(next, data.length);
      data = merged;
      return api;
    },
    digest(_encoding: "hex") {
      return hex(hmac(sha256, enc.encode(key), data));
    },
  };
  return api;
}

export function timingSafeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export default { randomBytes, createHmac, timingSafeEqual };
