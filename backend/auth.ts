/**
 * Zero-dependency Web Crypto Google ID Token (RS256) verifier & HMAC-SHA256 session signer.
 * Runs identically in Cloudflare Workers / Pages Functions AND Node.js 22+!
 */

export interface GoogleTokenPayload {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  picture?: string;
  aud: string;
  iss: string;
  exp: number;
}

export interface SessionPayload {
  uid: string;
  handle: string;
  exp: number;
}

let cachedJwks: { keys: any[]; fetchedAt: number } | null = null;

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeJwtPart<T = any>(b64url: string): T {
  const bytes = base64UrlToUint8Array(b64url);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

async function getGoogleJwks(): Promise<any[]> {
  const now = Date.now();
  if (cachedJwks && now - cachedJwks.fetchedAt < 3_600_000) {
    return cachedJwks.keys;
  }
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if (!res.ok) throw new Error("Failed to fetch Google public keys");
  const data = (await res.json()) as { keys: any[] };
  cachedJwks = { keys: data.keys || [], fetchedAt: now };
  return cachedJwks.keys;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<GoogleTokenPayload> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed Google ID token");

  const header = decodeJwtPart<{ kid: string; alg: string }>(parts[0]);
  const payload = decodeJwtPart<GoogleTokenPayload>(parts[1]);

  if (header.alg !== "RS256") throw new Error("Unsupported Google token algorithm");
  if (payload.iss !== "accounts.google.com" && payload.iss !== "https://accounts.google.com") {
    throw new Error("Invalid token issuer");
  }
  if (payload.aud !== expectedClientId) {
    throw new Error("Google Client ID mismatch");
  }
  if (payload.exp * 1000 < Date.now()) {
    throw new Error("Google token expired");
  }

  const keys = await getGoogleJwks();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Matching Google JWK not found");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signedContent = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlToUint8Array(parts[2]);

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature as BufferSource,
    signedContent
  );
  if (!valid) throw new Error("Invalid Google token signature");

  return payload;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  secret: string,
  ttlSeconds = 30 * 86_400
): Promise<string> {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const bodyB64 = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(full)));
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(bodyB64));
  return `${bodyB64}.${uint8ArrayToBase64Url(new Uint8Array(sig))}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
  secret: string
): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const [bodyB64, sigB64] = token.split(".");
  if (!bodyB64 || !sigB64) return null;
  try {
    const key = await importHmacKey(secret);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToUint8Array(sigB64) as BufferSource,
      new TextEncoder().encode(bodyB64)
    );
    if (!ok) return null;
    const decoded = decodeJwtPart<SessionPayload>(bodyB64);
    if (decoded.exp * 1000 < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeHandleBase(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 18);
  return cleaned.length >= 3 ? cleaned : "kvizzer";
}
