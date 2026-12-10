export type UserRole = 'admin' | 'member';

export interface SessionPayload {
  username: string;
  role: UserRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'fft_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET || 'fft-baan-punn-proad-prang-session-secret-v2'
  );
}

export function timingSafeEqual(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;

  for (let i = 0; i < maxLen; i++) {
    const byteA = i < aBytes.length ? aBytes[i] : 0;
    const byteB = i < bBytes.length ? bBytes[i] : 0;
    diff |= byteA ^ byteB;
  }

  return diff === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) {
    throw new Error('Invalid hex string');
  }
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(
  password: string,
  saltHex?: string
): Promise<{ hash: string; salt: string }> {
  const salt = saltHex || generateSaltHex(16);
  const passwordBytes = new Uint8Array(encoder.encode(password));
  const saltBytes = new Uint8Array(hexToBytes(salt));

  const baseKey = await crypto.subtle.importKey(
    'raw',
    passwordBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );

  return {
    hash: bytesToHex(new Uint8Array(derived)),
    salt,
  };
}

export async function verifyPasswordHash(
  password: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  if (!password || !saltHex || !expectedHashHex) return false;
  try {
    const { hash } = await hashPassword(password, saltHex);
    return timingSafeEqual(hash, expectedHashHex);
  } catch {
    return false;
  }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function signHmac(message: string): Promise<string> {
  const keyBytes = new Uint8Array(encoder.encode(getSigningSecret()));
  const msgBytes = new Uint8Array(encoder.encode(message));

  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign('HMAC', key, msgBytes);
  return bytesToBase64Url(new Uint8Array(signatureBuffer));
}

export async function createSessionToken(
  username: string,
  role: UserRole
): Promise<string> {
  const payload = {
    u: username,
    r: role,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadBytes = new Uint8Array(encoder.encode(JSON.stringify(payload)));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const sigB64 = await signHmac(payloadB64);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = await signHmac(payloadB64);
    if (!timingSafeEqual(sigB64, expectedSig)) {
      return null;
    }

    const payloadJson = decoder.decode(base64UrlToBytes(payloadB64));
    const parsed = JSON.parse(payloadJson) as {
      u?: unknown;
      r?: unknown;
      exp?: unknown;
    };

    if (
      typeof parsed?.u !== 'string' ||
      (parsed?.r !== 'admin' && parsed?.r !== 'member') ||
      typeof parsed?.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return { username: parsed.u, role: parsed.r, exp: parsed.exp };
  } catch {
    return null;
  }
}
