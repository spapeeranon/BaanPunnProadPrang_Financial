export const SESSION_COOKIE_NAME = 'fft_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function getAuthCredentials(): { username: string; password: string } {
  return {
    username: (process.env.AUTH_USERNAME || 'kunyut').trim(),
    password: process.env.AUTH_PASSWORD || '9429',
  };
}

function getSigningSecret(): string {
  const { username, password } = getAuthCredentials();
  const baseSecret =
    process.env.AUTH_SECRET || 'fft-baan-punn-proad-prang-session-secret-v1';
  return `${baseSecret}:${username}:${password}`;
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

export function verifyCredentials(username: string, password: string): boolean {
  const expected = getAuthCredentials();
  const userMatch = timingSafeEqual(username.trim(), expected.username);
  const passMatch = timingSafeEqual(password, expected.password);
  return userMatch && passMatch;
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

export async function createSessionToken(username: string): Promise<string> {
  const payload = {
    u: username,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const payloadBytes = new Uint8Array(encoder.encode(JSON.stringify(payload)));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const sigB64 = await signHmac(payloadB64);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ username: string; exp: number } | null> {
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
    const parsed = JSON.parse(payloadJson) as { u?: unknown; exp?: unknown };

    if (
      typeof parsed?.u !== 'string' ||
      typeof parsed?.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }

    return { username: parsed.u, exp: parsed.exp };
  } catch {
    return null;
  }
}
