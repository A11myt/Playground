// Transfer link: the backup travels in the URL fragment (`#daten=…`), which
// browsers never send to the server. Compressed with deflate-raw where the
// browser can (CompressionStream), base64url so it survives QR codes and
// messengers.
import { createBackup, type StoredValues } from "./backup";

export const TRANSFER_PARAM = "daten";
const COMPRESSED = "z";
const PLAIN = "j";

/**
 * Largest QR version offered (137×137 modules, up to 1732 bytes at level L).
 * Bigger codes exist but are hard to scan from a screen.
 */
export const MAX_QR_VERSION = 30;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function pipe(bytes: Uint8Array, stream: TransformStream<Uint8Array, Uint8Array>): Promise<Uint8Array> {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

const canCompress = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

/** Payload for `#daten=`: `z.<base64url deflate-raw>` or `j.<base64url json>`. */
export async function encodeTransfer(values: StoredValues, now: Date): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(createBackup(values, now)));
  if (canCompress()) return `${COMPRESSED}.${toBase64Url(await pipe(json, new CompressionStream("deflate-raw")))}`;
  return `${PLAIN}.${toBase64Url(json)}`;
}

export type DecodedTransfer = { ok: true; text: string } | { ok: false; error: string };

/** Backup JSON from a payload; check it with `parseBackup` afterwards. */
export async function decodeTransfer(payload: string): Promise<DecodedTransfer> {
  const broken: DecodedTransfer = { ok: false, error: "Der Übertragungs-Link ist unvollständig oder beschädigt." };
  const dot = payload.indexOf(".");
  const kind = payload.slice(0, dot);
  let bytes: Uint8Array;
  try {
    bytes = fromBase64Url(payload.slice(dot + 1));
  } catch {
    return broken;
  }
  if (kind === PLAIN) return { ok: true, text: new TextDecoder().decode(bytes) };
  if (kind !== COMPRESSED) return broken;
  if (!canCompress()) return { ok: false, error: "Dieser Browser kann den Übertragungs-Link nicht entpacken. Bitte eine Sicherungsdatei nutzen." };
  try {
    return { ok: true, text: new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw"))) };
  } catch {
    return broken;
  }
}

/** The payload if the hash is a transfer link (`#daten=…`), else null. */
export function transferFromHash(hash: string): string | null {
  const match = /^#?daten=(.+)$/.exec(hash);
  return match ? match[1] : null;
}

/** Full link for the current page, without any existing hash. */
export function transferLink(base: string, payload: string): string {
  return `${base.replace(/#.*$/, "")}#${TRANSFER_PARAM}=${payload}`;
}
