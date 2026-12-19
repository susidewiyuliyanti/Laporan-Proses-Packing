import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const MAX_BODY_BYTES = 16 * 1024;

// Fallback ephemeral key used only when neither SESSION_SECRET nor ACCESS_CODE is set
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

export interface ClaimedCredential {
  salt: string;
  hashHex: string;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface TokenPayload {
  jti: string;
  iat: number;
  exp: number;
}

let claimedCredential: ClaimedCredential | null = null;
const revokedTokens = new Map<string, number>();
const rateLimits = new Map<string, RateLimitEntry>();

export function isServerlessRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

export function getConfiguredAccessCode(): string | null {
  const val = (process.env.ACCESS_CODE ?? '').trim();
  return val.length > 0 ? val : null;
}

function getSigningKey(): string | Buffer {
  const explicitSecret = (process.env.SESSION_SECRET ?? '').trim();
  if (explicitSecret.length >= 16) {
    return explicitSecret;
  }
  const configuredCode = getConfiguredAccessCode();
  if (configuredCode !== null) {
    return crypto
      .createHmac('sha256', configuredCode)
      .update('paud-session-signing-key-v1', 'utf8')
      .digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function deriveSyncKey(): string | null {
  const configuredCode = getConfiguredAccessCode();
  if (configuredCode !== null) {
    return crypto
      .createHmac('sha256', configuredCode)
      .update('paud-firestore-sync-v1', 'utf8')
      .digest('hex');
  }
  if (claimedCredential !== null) {
    return crypto
      .createHmac('sha256', claimedCredential.hashHex)
      .update('paud-firestore-sync-v1', 'utf8')
      .digest('hex');
  }
  return null;
}

export function getClientKeyFromHeaders(
  headers: IncomingMessage['headers'],
  fallbackAddress?: string
): string {
  const forwarded = headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  const realIp = headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim().length > 0) {
    return realIp.trim();
  }
  return fallbackAddress || 'unknown';
}

export function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(clientKey);
  if (!entry) return true;
  if (now >= entry.resetAt) {
    rateLimits.delete(clientKey);
    return true;
  }
  return entry.count < RATE_LIMIT_MAX_ATTEMPTS;
}

export function recordFailedAttempt(clientKey: string): void {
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

export function clearRateLimit(clientKey: string): void {
  rateLimits.delete(clientKey);
}

function verifySecretEqual(input: string, expected: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input, 'utf8').digest();
  const expectedDigest = crypto
    .createHash('sha256')
    .update(expected, 'utf8')
    .digest();
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

function hashCodeWithSalt(code: string, saltHex: string): Buffer {
  return crypto.scryptSync(code, Buffer.from(saltHex, 'hex'), 64);
}

function cleanupExpiredRevocations(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}

export function issueToken(): string {
  const now = Date.now();
  const payload: TokenPayload = {
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyBearerToken(
  authHeader?: string | string[]
): { valid: boolean; payload?: TokenPayload } {
  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = headerStr.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return { valid: false };
  }
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) {
    return { valid: false };
  }

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as TokenPayload;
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

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

export function handleAccessStatus(authHeader?: string | string[]): ApiResult {
  const configured = getConfiguredAccessCode() !== null;
  const claimed = claimedCredential !== null;
  const needsServerEnv = !configured && !claimed && isServerlessRuntime();
  const tokenCheck = verifyBearerToken(authHeader);
  const syncKey = tokenCheck.valid ? deriveSyncKey() : null;
  return {
    status: 200,
    body: {
      configured,
      claimed,
      needsServerEnv,
      canEdit: tokenCheck.valid,
      ...(syncKey ? { syncKey } : {}),
    },
  };
}

export function handleAccessClaim(
  rawCode: unknown,
  clientKey: string
): ApiResult {
  if (!checkRateLimit(clientKey)) {
    return {
      status: 429,
      body: {
        error: 'Terlalu banyak percobaan. Silakan tunggu beberapa menit.',
      },
    };
  }

  if (isServerlessRuntime() && getConfiguredAccessCode() === null) {
    return {
      status: 503,
      body: {
        error:
          'Variabel ACCESS_CODE belum diatur di Vercel. Tambahkan ACCESS_CODE di Settings → Environment Variables lalu redeploy.',
      },
    };
  }

  if (getConfiguredAccessCode() !== null || claimedCredential !== null) {
    return {
      status: 409,
      body: { error: 'Kode akses sudah dikonfigurasi.' },
    };
  }

  if (typeof rawCode !== 'string') {
    return {
      status: 400,
      body: { error: 'Format kode akses tidak valid.' },
    };
  }

  const code = rawCode.trim();
  if (code.length < 6 || code.length > 64) {
    return {
      status: 400,
      body: { error: 'Kode akses harus terdiri dari 6 hingga 64 karakter.' },
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashBuf = hashCodeWithSalt(code, salt);
  claimedCredential = {
    salt,
    hashHex: hashBuf.toString('hex'),
  };
  clearRateLimit(clientKey);
  const syncKey = deriveSyncKey();
  return {
    status: 200,
    body: {
      token: issueToken(),
      canEdit: true,
      ...(syncKey ? { syncKey } : {}),
    },
  };
}

export function handleAccessVerify(
  rawCode: unknown,
  clientKey: string
): ApiResult {
  if (!checkRateLimit(clientKey)) {
    return {
      status: 429,
      body: {
        error: 'Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.',
      },
    };
  }

  if (typeof rawCode !== 'string') {
    return {
      status: 400,
      body: { error: 'Format kode akses tidak valid.' },
    };
  }

  const code = rawCode.trim();
  if (code.length === 0 || code.length > 64) {
    return {
      status: 400,
      body: { error: 'Masukkan kode akses yang valid.' },
    };
  }

  const configuredCode = getConfiguredAccessCode();
  let matched = false;

  if (configuredCode !== null) {
    matched = verifySecretEqual(code, configuredCode);
  } else if (claimedCredential !== null) {
    const candidateHash = hashCodeWithSalt(code, claimedCredential.salt);
    const expectedHash = Buffer.from(claimedCredential.hashHex, 'hex');
    matched =
      candidateHash.length === expectedHash.length &&
      crypto.timingSafeEqual(candidateHash, expectedHash);
  } else if (isServerlessRuntime()) {
    return {
      status: 503,
      body: {
        error:
          'Variabel ACCESS_CODE belum diatur di Vercel. Tambahkan ACCESS_CODE di Settings → Environment Variables lalu redeploy.',
      },
    };
  } else {
    return {
      status: 409,
      body: {
        error:
          'Kode akses belum diatur. Silakan atur kode akses terlebih dahulu.',
      },
    };
  }

  if (!matched) {
    recordFailedAttempt(clientKey);
    return {
      status: 401,
      body: { error: 'Kode akses salah. Silakan periksa kembali.' },
    };
  }

  clearRateLimit(clientKey);
  const syncKey = deriveSyncKey();
  return {
    status: 200,
    body: {
      token: issueToken(),
      canEdit: true,
      ...(syncKey ? { syncKey } : {}),
    },
  };
}

export function handleAccessLogout(authHeader?: string | string[]): ApiResult {
  const tokenCheck = verifyBearerToken(authHeader);
  if (tokenCheck.valid && tokenCheck.payload) {
    revokedTokens.set(tokenCheck.payload.jti, tokenCheck.payload.exp);
  }
  return {
    status: 200,
    body: { ok: true },
  };
}

export function sendJson(
  res: ServerResponse,
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>
): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.end(JSON.stringify(body));
}

export async function readJsonBody(
  req: IncomingMessage & { body?: unknown }
): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      return parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        resolve(null);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(
          parsed && typeof parsed === 'object'
            ? (parsed as Record<string, unknown>)
            : null
        );
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      resolve(null);
    });
  });
}
