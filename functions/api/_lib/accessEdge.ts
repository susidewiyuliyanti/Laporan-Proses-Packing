const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const MAX_BODY_BYTES = 16 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Lazily initialized inside request handlers (Cloudflare Workers disallows crypto.getRandomValues in global scope)
let ephemeralFallbackKey: Uint8Array | null = null;

export interface EdgeEnv {
  ACCESS_CODE?: string;
  SESSION_SECRET?: string;
}

export interface PagesContext {
  request: Request;
  env: EdgeEnv;
}

interface TokenPayload {
  jti: string;
  iat: number;
  exp: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const revokedTokens = new Map<string, number>();
const rateLimits = new Map<string, RateLimitEntry>();

function getConfiguredAccessCode(env: EdgeEnv): string | null {
  const val = (env?.ACCESS_CODE ?? '').trim();
  return val.length > 0 ? val : null;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(input)) return null;
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function hmacSha256(
  keyBytes: Uint8Array,
  message: string
): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes.buffer.slice(
      keyBytes.byteOffset,
      keyBytes.byteOffset + keyBytes.byteLength
    ) as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
  return new Uint8Array(sig);
}

async function sha256(message: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(message));
  return new Uint8Array(digest);
}

async function verifySecretEqual(
  input: string,
  expected: string
): Promise<boolean> {
  const [inputDigest, expectedDigest] = await Promise.all([
    sha256(input),
    sha256(expected),
  ]);
  return timingSafeEqualBytes(inputDigest, expectedDigest);
}

async function getSigningKeyBytes(env: EdgeEnv): Promise<Uint8Array> {
  const explicitSecret = (env?.SESSION_SECRET ?? '').trim();
  if (explicitSecret.length >= 16) {
    return encoder.encode(explicitSecret);
  }
  const configuredCode = getConfiguredAccessCode(env);
  if (configuredCode !== null) {
    return hmacSha256(
      encoder.encode(configuredCode),
      'paud-session-signing-key-v1'
    );
  }
  if (!ephemeralFallbackKey) {
    ephemeralFallbackKey = crypto.getRandomValues(new Uint8Array(32));
  }
  return ephemeralFallbackKey;
}

export async function deriveEdgeSyncKey(env: EdgeEnv): Promise<string | null> {
  const configuredCode = getConfiguredAccessCode(env);
  if (configuredCode === null) return null;
  const mac = await hmacSha256(
    encoder.encode(configuredCode),
    'paud-firestore-sync-v1'
  );
  return bytesToHex(mac);
}

function getClientKey(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim().length > 0) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return 'unknown';
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(clientKey);
  if (!entry) return true;
  if (now >= entry.resetAt) {
    rateLimits.delete(clientKey);
    return true;
  }
  return entry.count < RATE_LIMIT_MAX_ATTEMPTS;
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = rateLimits.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    rateLimits.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return;
  }
  entry.count += 1;
}

function clearRateLimit(clientKey: string): void {
  rateLimits.delete(clientKey);
}

function cleanupExpiredRevocations(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}

async function issueToken(env: EdgeEnv): Promise<string> {
  const now = Date.now();
  const payload: TokenPayload = {
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = bytesToBase64Url(
    encoder.encode(JSON.stringify(payload))
  );
  const keyBytes = await getSigningKeyBytes(env);
  const signature = bytesToBase64Url(await hmacSha256(keyBytes, encodedPayload));
  return `${encodedPayload}.${signature}`;
}

async function verifyBearerToken(
  authHeader: string | null,
  env: EdgeEnv
): Promise<{ valid: boolean; payload?: TokenPayload }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return { valid: false };
  }
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) {
    return { valid: false };
  }

  const keyBytes = await getSigningKeyBytes(env);
  const expectedSigBytes = await hmacSha256(keyBytes, encodedPayload);
  const providedSigBytes = base64UrlToBytes(providedSig);
  if (
    !providedSigBytes ||
    !timingSafeEqualBytes(providedSigBytes, expectedSigBytes)
  ) {
    return { valid: false };
  }

  const payloadBytes = base64UrlToBytes(encodedPayload);
  if (!payloadBytes) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(decoder.decode(payloadBytes)) as TokenPayload;
    if (
      !parsed ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false };
    }
    if (parsed.exp <= Date.now()) {
      return { valid: false };
    }
    cleanupExpiredRevocations();
    if (revokedTokens.has(parsed.jti)) {
      return { valid: false };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false };
  }
}

export function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export async function readEdgeJsonBody(
  request: Request
): Promise<Record<string, unknown> | null> {
  const contentLen = request.headers.get('content-length');
  if (contentLen) {
    const parsedLen = Number(contentLen);
    if (Number.isFinite(parsedLen) && parsedLen > MAX_BODY_BYTES) {
      return null;
    }
  }
  try {
    const raw = await request.text();
    if (encoder.encode(raw).byteLength > MAX_BODY_BYTES) {
      return null;
    }
    if (!raw.trim()) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function handleEdgeStatus(
  context: PagesContext
): Promise<Response> {
  const configured = getConfiguredAccessCode(context.env) !== null;
  const needsServerEnv = !configured;
  const tokenCheck = await verifyBearerToken(
    context.request.headers.get('authorization'),
    context.env
  );
  const syncKey = tokenCheck.valid
    ? await deriveEdgeSyncKey(context.env)
    : null;

  return jsonResponse(200, {
    configured,
    claimed: false,
    needsServerEnv,
    canEdit: tokenCheck.valid,
    ...(syncKey ? { syncKey } : {}),
  });
}

export async function handleEdgeVerify(
  context: PagesContext
): Promise<Response> {
  const clientKey = getClientKey(context.request);
  if (!checkRateLimit(clientKey)) {
    return jsonResponse(429, {
      error: 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.',
    });
  }

  const body = await readEdgeJsonBody(context.request);
  if (!body) {
    return jsonResponse(400, { error: 'Payload JSON tidak valid.' });
  }

  const rawCode = body.code;
  if (typeof rawCode !== 'string') {
    return jsonResponse(400, { error: 'Format kode akses tidak valid.' });
  }

  const code = rawCode.trim();
  if (code.length === 0 || code.length > 64) {
    return jsonResponse(400, { error: 'Masukkan kode akses yang valid.' });
  }

  const configuredCode = getConfiguredAccessCode(context.env);
  if (configuredCode === null) {
    return jsonResponse(503, {
      error:
        'Variabel ACCESS_CODE belum diatur di Cloudflare Pages. Tambahkan ACCESS_CODE di Settings → Environment Variables lalu redeploy.',
    });
  }

  const matched = await verifySecretEqual(code, configuredCode);
  if (!matched) {
    recordFailedAttempt(clientKey);
    return jsonResponse(401, {
      error: 'Kode akses salah. Silakan periksa kembali.',
    });
  }

  clearRateLimit(clientKey);
  const [token, syncKey] = await Promise.all([
    issueToken(context.env),
    deriveEdgeSyncKey(context.env),
  ]);
  return jsonResponse(200, {
    token,
    canEdit: true,
    ...(syncKey ? { syncKey } : {}),
  });
}

export function handleEdgeClaim(context: PagesContext): Response {
  const configured = getConfiguredAccessCode(context.env) !== null;
  if (configured) {
    return jsonResponse(409, { error: 'Kode akses sudah dikonfigurasi.' });
  }
  return jsonResponse(503, {
    error:
      'Variabel ACCESS_CODE belum diatur di Cloudflare Pages. Tambahkan ACCESS_CODE di Settings → Environment Variables lalu redeploy.',
  });
}

export async function handleEdgeLogout(
  context: PagesContext
): Promise<Response> {
  const tokenCheck = await verifyBearerToken(
    context.request.headers.get('authorization'),
    context.env
  );
  if (tokenCheck.valid && tokenCheck.payload) {
    revokedTokens.set(tokenCheck.payload.jti, tokenCheck.payload.exp);
  }
  return jsonResponse(200, { ok: true });
}
