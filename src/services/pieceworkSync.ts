import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  PIECEWORK_LIMITS,
  PieceworkJobStatus,
  PieceworkLog,
  PieceworkLogInput,
  PieceworkPaymentStatus,
  PieceworkWorker,
  PieceworkWorkerInput,
  WorkerStatus,
} from '../data/piecework';
import { getSyncKey } from './accessAuth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  formatUpdatedAt,
  generateProofId,
  isPermissionDeniedError,
  sha256Bytes,
} from './firestoreSync';

const COLLECTION_WORKERS = 'piecework_workers';
const COLLECTION_LOGS = 'piecework_logs';
const COLLECTION_PROOFS = 'write_proofs';
const GUARD_COLLECTION = 'sync_guard';
const GUARD_DOC_ID = 'config';

const VISIBLE_WORKER_STATUSES: WorkerStatus[] = ['aktif', 'nonaktif'];
const VISIBLE_JOB_STATUSES: PieceworkJobStatus[] = ['proses', 'selesai'];

function clampString(value: string, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function normalizeWorkerStatus(raw: unknown): WorkerStatus {
  if (raw === 'aktif' || raw === 'nonaktif' || raw === 'dihapus') return raw;
  return 'aktif';
}

function normalizeJobStatus(raw: unknown): PieceworkJobStatus {
  if (raw === 'proses' || raw === 'selesai' || raw === 'dihapus') return raw;
  return 'proses';
}

function normalizePaymentStatus(raw: unknown): PieceworkPaymentStatus {
  if (raw === 'lunas' || raw === 'belum_bayar') return raw;
  return 'belum_bayar';
}

export function generateEntityId(prefix: 'wk' | 'pw'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function subscribePieceworkWorkers(
  onData: (workers: PieceworkWorker[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_WORKERS),
    where('status', 'in', VISIBLE_WORKER_STATUSES),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: PieceworkWorker[] = [];
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        const status = normalizeWorkerStatus(data.status);
        if (status === 'dihapus') continue;

        list.push({
          workerId: docSnap.id,
          name: clampString(typeof data.name === 'string' ? data.name : '', PIECEWORK_LIMITS.maxNameLen),
          role: clampString(typeof data.role === 'string' ? data.role : '', PIECEWORK_LIMITS.maxRoleLen),
          defaultRate:
            typeof data.defaultRate === 'number'
              ? clampInt(data.defaultRate, 0, PIECEWORK_LIMITS.maxPrice)
              : 0,
          status,
          note: clampString(typeof data.note === 'string' ? data.note : '', PIECEWORK_LIMITS.maxNoteLen),
          createdAt: formatUpdatedAt(data.createdAt),
          updatedAt: formatUpdatedAt(data.updatedAt),
        });
      }

      list.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onData(list);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_WORKERS);
      } catch {
        // Error surfaced via onError
      }
    }
  );
}

export function subscribePieceworkLogs(
  onData: (logs: PieceworkLog[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_LOGS),
    where('status', 'in', VISIBLE_JOB_STATUSES),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: PieceworkLog[] = [];
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        const status = normalizeJobStatus(data.status);
        if (status === 'dihapus') continue;

        list.push({
          logId: docSnap.id,
          workerId: typeof data.workerId === 'string' ? data.workerId : '',
          workerName: clampString(
            typeof data.workerName === 'string' ? data.workerName : '',
            PIECEWORK_LIMITS.maxNameLen
          ),
          jobType: clampString(
            typeof data.jobType === 'string' ? data.jobType : '',
            PIECEWORK_LIMITS.maxJobTypeLen
          ),
          description: clampString(
            typeof data.description === 'string' ? data.description : '',
            PIECEWORK_LIMITS.maxDescriptionLen
          ),
          dateIn: clampString(
            typeof data.dateIn === 'string' ? data.dateIn : '',
            PIECEWORK_LIMITS.maxDateLen
          ),
          qtyIn:
            typeof data.qtyIn === 'number'
              ? clampInt(data.qtyIn, 0, PIECEWORK_LIMITS.maxQty)
              : 0,
          dateOut: clampString(
            typeof data.dateOut === 'string' ? data.dateOut : '',
            PIECEWORK_LIMITS.maxDateLen
          ),
          qtyOut:
            typeof data.qtyOut === 'number'
              ? clampInt(data.qtyOut, 0, PIECEWORK_LIMITS.maxQty)
              : 0,
          unitPrice:
            typeof data.unitPrice === 'number'
              ? clampInt(data.unitPrice, 0, PIECEWORK_LIMITS.maxPrice)
              : 0,
          paymentStatus: normalizePaymentStatus(data.paymentStatus),
          status,
          note: clampString(
            typeof data.note === 'string' ? data.note : '',
            PIECEWORK_LIMITS.maxNoteLen
          ),
          createdAt: formatUpdatedAt(data.createdAt),
          updatedAt: formatUpdatedAt(data.updatedAt),
        });
      }

      list.sort((a, b) => {
        const byDate = (b.dateIn || '').localeCompare(a.dateIn || '');
        if (byDate !== 0) return byDate;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
      onData(list);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_LOGS);
      } catch {
        // Error surfaced via onError
      }
    }
  );
}

async function runProofGatedBatch(
  collectionPath: string,
  syncKey: string,
  applyMutation: (batch: ReturnType<typeof writeBatch>, proofId: string) => void
): Promise<void> {
  const execute = async (includeInitialGuard: boolean) => {
    const batch = writeBatch(db);
    const proofId = generateProofId();

    if (includeInitialGuard) {
      const keyHash = await sha256Bytes(syncKey);
      batch.set(doc(db, GUARD_COLLECTION, GUARD_DOC_ID), {
        keyHash,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, COLLECTION_PROOFS, proofId), {
      key: syncKey,
      createdAt: serverTimestamp(),
    });

    applyMutation(batch, proofId);
    await batch.commit();
  };

  try {
    await execute(false);
  } catch (firstErr) {
    if (isPermissionDeniedError(firstErr)) {
      try {
        await execute(true);
        return;
      } catch (retryErr) {
        handleFirestoreError(retryErr, OperationType.WRITE, collectionPath);
      }
    }
    handleFirestoreError(firstErr, OperationType.WRITE, collectionPath);
  }
}

function getRequiredSyncKey(): string {
  const syncKey = getSyncKey();
  if (!syncKey) {
    throw new Error(
      'Sesi edit belum aktif. Silakan buka akses edit menggunakan kode rahasia terlebih dahulu.'
    );
  }
  return syncKey;
}

export async function createPieceworkWorker(
  workerId: string,
  input: PieceworkWorkerInput
): Promise<void> {
  const syncKey = getRequiredSyncKey();
  const cleanName = clampString(input.name, PIECEWORK_LIMITS.maxNameLen);
  if (!cleanName) {
    throw new Error('Nama pekerja wajib diisi.');
  }

  await runProofGatedBatch(COLLECTION_WORKERS, syncKey, (batch, proofId) => {
    batch.set(doc(db, COLLECTION_WORKERS, workerId), {
      workerId,
      name: cleanName,
      role: clampString(input.role, PIECEWORK_LIMITS.maxRoleLen),
      defaultRate: clampInt(input.defaultRate, 0, PIECEWORK_LIMITS.maxPrice),
      status: normalizeWorkerStatus(input.status),
      note: clampString(input.note, PIECEWORK_LIMITS.maxNoteLen),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastProofId: proofId,
    });
  });
}

export async function updatePieceworkWorker(
  workerId: string,
  input: PieceworkWorkerInput
): Promise<void> {
  const syncKey = getRequiredSyncKey();
  const cleanName = clampString(input.name, PIECEWORK_LIMITS.maxNameLen);
  if (!cleanName) {
    throw new Error('Nama pekerja wajib diisi.');
  }

  await runProofGatedBatch(COLLECTION_WORKERS, syncKey, (batch, proofId) => {
    batch.update(doc(db, COLLECTION_WORKERS, workerId), {
      name: cleanName,
      role: clampString(input.role, PIECEWORK_LIMITS.maxRoleLen),
      defaultRate: clampInt(input.defaultRate, 0, PIECEWORK_LIMITS.maxPrice),
      status: normalizeWorkerStatus(input.status),
      note: clampString(input.note, PIECEWORK_LIMITS.maxNoteLen),
      updatedAt: serverTimestamp(),
      lastProofId: proofId,
    });
  });
}

export async function createPieceworkLog(
  logId: string,
  input: PieceworkLogInput
): Promise<void> {
  const syncKey = getRequiredSyncKey();
  const cleanWorkerName = clampString(input.workerName, PIECEWORK_LIMITS.maxNameLen);
  const cleanJobType = clampString(input.jobType, PIECEWORK_LIMITS.maxJobTypeLen);
  if (!input.workerId || !cleanWorkerName) {
    throw new Error('Pekerja wajib dipilih.');
  }
  if (!cleanJobType) {
    throw new Error('Jenis pekerjaan wajib diisi.');
  }

  await runProofGatedBatch(COLLECTION_LOGS, syncKey, (batch, proofId) => {
    batch.set(doc(db, COLLECTION_LOGS, logId), {
      logId,
      workerId: input.workerId,
      workerName: cleanWorkerName,
      jobType: cleanJobType,
      description: clampString(input.description, PIECEWORK_LIMITS.maxDescriptionLen),
      dateIn: clampString(input.dateIn, PIECEWORK_LIMITS.maxDateLen),
      qtyIn: clampInt(input.qtyIn, 0, PIECEWORK_LIMITS.maxQty),
      dateOut: clampString(input.dateOut, PIECEWORK_LIMITS.maxDateLen),
      qtyOut: clampInt(input.qtyOut, 0, PIECEWORK_LIMITS.maxQty),
      unitPrice: clampInt(input.unitPrice, 0, PIECEWORK_LIMITS.maxPrice),
      paymentStatus: normalizePaymentStatus(input.paymentStatus),
      status: normalizeJobStatus(input.status),
      note: clampString(input.note, PIECEWORK_LIMITS.maxNoteLen),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastProofId: proofId,
    });
  });
}

export async function updatePieceworkLog(
  logId: string,
  input: PieceworkLogInput
): Promise<void> {
  const syncKey = getRequiredSyncKey();
  const cleanWorkerName = clampString(input.workerName, PIECEWORK_LIMITS.maxNameLen);
  const cleanJobType = clampString(input.jobType, PIECEWORK_LIMITS.maxJobTypeLen);
  if (!input.workerId || !cleanWorkerName) {
    throw new Error('Pekerja wajib dipilih.');
  }
  if (!cleanJobType) {
    throw new Error('Jenis pekerjaan wajib diisi.');
  }

  await runProofGatedBatch(COLLECTION_LOGS, syncKey, (batch, proofId) => {
    batch.update(doc(db, COLLECTION_LOGS, logId), {
      workerId: input.workerId,
      workerName: cleanWorkerName,
      jobType: cleanJobType,
      description: clampString(input.description, PIECEWORK_LIMITS.maxDescriptionLen),
      dateIn: clampString(input.dateIn, PIECEWORK_LIMITS.maxDateLen),
      qtyIn: clampInt(input.qtyIn, 0, PIECEWORK_LIMITS.maxQty),
      dateOut: clampString(input.dateOut, PIECEWORK_LIMITS.maxDateLen),
      qtyOut: clampInt(input.qtyOut, 0, PIECEWORK_LIMITS.maxQty),
      unitPrice: clampInt(input.unitPrice, 0, PIECEWORK_LIMITS.maxPrice),
      paymentStatus: normalizePaymentStatus(input.paymentStatus),
      status: normalizeJobStatus(input.status),
      note: clampString(input.note, PIECEWORK_LIMITS.maxNoteLen),
      updatedAt: serverTimestamp(),
      lastProofId: proofId,
    });
  });
}
