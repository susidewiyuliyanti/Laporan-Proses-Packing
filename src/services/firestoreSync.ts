import {
  Bytes,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { KECAMATAN_LIST, Kecamatan } from '../data/uniformData';
import { ChecklistStore, SchoolDeliveryMeta, SchoolGroup } from '../types/delivery';
import { getSyncKey } from './accessAuth';
import { db, handleFirestoreError, OperationType } from './firebase';

const COLLECTION_SCHOOLS = 'school_checklists';
const COLLECTION_PROOFS = 'write_proofs';
const GUARD_COLLECTION = 'sync_guard';
const GUARD_DOC_ID = 'config';

const MAX_CHECKED_IDS = 50;
const MAX_PENERIMA_LEN = 120;
const MAX_TANGGAL_LEN = 20;
const MAX_CATATAN_LEN = 500;
const MAX_RECORD_ID_LEN = 32;

const ALLOWED_KECAMATAN: Kecamatan[] = [...KECAMATAN_LIST];

export interface SchoolChecklistUpdate {
  schoolId: string;
  kecamatan: Kecamatan;
  checkedRecordIds: string[];
  meta: SchoolDeliveryMeta;
}

export function toFirestoreSchoolId(schoolId: string): string {
  return schoolId
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function generateProofId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pf-${crypto.randomUUID()}`;
  }
  return `pf-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function sha256Bytes(text: string): Promise<Bytes> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Bytes.fromUint8Array(new Uint8Array(digest));
}

function clampString(value: string, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function sanitizeRecordIds(ids: string[]): string[] {
  const uniq = Array.from(
    new Set(
      ids
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= MAX_RECORD_ID_LEN)
    )
  );
  return uniq.slice(0, MAX_CHECKED_IDS);
}

export function formatUpdatedAt(raw: unknown): string {
  if (raw instanceof Timestamp) {
    return raw.toDate().toISOString();
  }
  if (typeof raw === 'string') {
    return raw;
  }
  return '';
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return (err as { code?: unknown }).code === 'permission-denied';
  }
  return (
    err instanceof Error &&
    (err.message.includes('permission-denied') ||
      err.message.includes('Missing or insufficient permissions'))
  );
}

export function subscribeSharedChecklists(
  allSchools: SchoolGroup[],
  onData: (store: ChecklistStore) => void,
  onError: (err: unknown) => void
): () => void {
  const docIdToSchoolId = new Map<string, string>();
  for (const school of allSchools) {
    docIdToSchoolId.set(toFirestoreSchoolId(school.schoolId), school.schoolId);
  }

  const q = query(
    collection(db, COLLECTION_SCHOOLS),
    where('kecamatan', 'in', ALLOWED_KECAMATAN),
    limit(300)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const checkedIds: Record<string, boolean> = {};
      const schoolMeta: Record<string, SchoolDeliveryMeta> = {};

      for (const docSnap of snapshot.docs) {
        const schoolId = docIdToSchoolId.get(docSnap.id);
        if (!schoolId) continue;

        const data = docSnap.data();
        const recordIds = Array.isArray(data.checkedRecordIds)
          ? data.checkedRecordIds
          : [];
        for (const recId of recordIds) {
          if (typeof recId === 'string' && recId.length > 0) {
            checkedIds[recId] = true;
          }
        }

        const penerima =
          typeof data.penerima === 'string' ? data.penerima : '';
        const tanggal = typeof data.tanggal === 'string' ? data.tanggal : '';
        const catatan = typeof data.catatan === 'string' ? data.catatan : '';
        const updatedAt = formatUpdatedAt(data.updatedAt);

        if (penerima || tanggal || catatan || updatedAt) {
          schoolMeta[schoolId] = {
            penerima,
            tanggal,
            catatan,
            updatedAt,
          };
        }
      }

      onData({ checkedIds, schoolMeta });
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_SCHOOLS);
      } catch {
        // Error is logged by handleFirestoreError and surfaced via onError
      }
    }
  );
}

async function commitUpdatesBatch(
  updates: SchoolChecklistUpdate[],
  syncKey: string,
  includeInitialGuard: boolean
): Promise<void> {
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

  for (const item of updates) {
    const docId = toFirestoreSchoolId(item.schoolId);
    batch.set(doc(db, COLLECTION_SCHOOLS, docId), {
      kecamatan: item.kecamatan,
      checkedRecordIds: sanitizeRecordIds(item.checkedRecordIds),
      penerima: clampString(item.meta.penerima, MAX_PENERIMA_LEN),
      tanggal: clampString(item.meta.tanggal, MAX_TANGGAL_LEN),
      catatan: clampString(item.meta.catatan, MAX_CATATAN_LEN),
      updatedAt: serverTimestamp(),
      lastProofId: proofId,
    });
  }

  await batch.commit();
}

export async function saveSchoolChecklistsToFirestore(
  updates: SchoolChecklistUpdate[]
): Promise<void> {
  if (updates.length === 0) return;

  const syncKey = getSyncKey();
  if (!syncKey) {
    throw new Error(
      'Sesi edit belum aktif. Silakan buka akses edit menggunakan kode rahasia terlebih dahulu.'
    );
  }

  try {
    await commitUpdatesBatch(updates, syncKey, false);
  } catch (firstErr) {
    if (isPermissionDeniedError(firstErr)) {
      // First save in a brand-new database initializes sync_guard/config atomically
      try {
        await commitUpdatesBatch(updates, syncKey, true);
        return;
      } catch (retryErr) {
        handleFirestoreError(
          retryErr,
          OperationType.WRITE,
          COLLECTION_SCHOOLS
        );
      }
    }
    handleFirestoreError(firstErr, OperationType.WRITE, COLLECTION_SCHOOLS);
  }
}
