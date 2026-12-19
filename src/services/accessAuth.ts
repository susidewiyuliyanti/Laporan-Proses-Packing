export interface AccessStatus {
  configured: boolean;
  claimed: boolean;
  needsServerEnv?: boolean;
  canEdit: boolean;
  syncKey?: string;
}

// Held strictly in JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;
let inMemorySyncKey: string | null = null;

export function getSyncKey(): string | null {
  return inMemorySyncKey;
}

function buildAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return headers;
}

export async function fetchAccessStatus(): Promise<AccessStatus> {
  const res = await fetch('/api/access/status', {
    method: 'GET',
    headers: buildAuthHeaders(),
  });
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    throw new Error(
      'Endpoint verifikasi akses tidak tersedia. Pastikan API server aktif dan kode akses sudah diatur.'
    );
  }
  const data = (await res.json()) as AccessStatus;
  if (!data.canEdit) {
    inMemoryToken = null;
    inMemorySyncKey = null;
  } else if (typeof data.syncKey === 'string' && data.syncKey.length === 64) {
    inMemorySyncKey = data.syncKey;
  }
  return data;
}

export async function claimAccessCode(code: string): Promise<boolean> {
  const res = await fetch('/api/access/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    canEdit?: boolean;
    syncKey?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Gagal menyimpan kode akses.');
  }
  inMemoryToken = data.token;
  inMemorySyncKey =
    typeof data.syncKey === 'string' && data.syncKey.length === 64
      ? data.syncKey
      : null;
  return Boolean(data.canEdit);
}

export async function verifyAccessCode(code: string): Promise<boolean> {
  const res = await fetch('/api/access/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    token?: string;
    canEdit?: boolean;
    syncKey?: string;
    error?: string;
  };
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Kode akses tidak valid.');
  }
  inMemoryToken = data.token;
  inMemorySyncKey =
    typeof data.syncKey === 'string' && data.syncKey.length === 64
      ? data.syncKey
      : null;
  return Boolean(data.canEdit);
}

export async function lockAccess(): Promise<void> {
  const currentToken = inMemoryToken;
  inMemoryToken = null;
  inMemorySyncKey = null;
  if (!currentToken) return;
  try {
    await fetch('/api/access/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${currentToken}`,
      },
    });
  } catch {
    // Token is already cleared from memory
  }
}
