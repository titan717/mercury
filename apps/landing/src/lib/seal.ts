/** Real AES-GCM in the visitor's browser, for the sealing demo only. */
let keyP: Promise<CryptoKey> | null = null;
const key = () =>
  (keyP ??= crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]) as Promise<CryptoKey>);

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/=+$/, "");

export const hasCrypto = () => typeof crypto !== "undefined" && !!crypto.subtle;

export async function sealReal(text: string) {
  const k = await key();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(text)));
  const opened = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, ct));
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", k));
  const fp = [...raw.slice(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  return { cipher: b64(ct), iv: b64(iv), fingerprint: fp.match(/.{4}/g)!.join(" "), opened };
}
