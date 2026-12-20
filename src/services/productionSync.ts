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
  createDefaultStagesMap,
  DEFAULT_PRODUCTION_TARGET,
  PRODUCTION_STAGE_IDS,
  ProductionStageId,
  ProductionStagesMap,
  ProductionStageState,
  ProductionStatus,
} from '../data/productionStages';
import { getSyncKey } from './accessAuth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  formatUpdatedAt,
  generateProofId,
  isPermissionDeniedError,
  sha256Bytes,
} from './firestoreSync';

const COLLECTION_PRODUCTION = 'production_stages';
const COLLECTION_PROOFS = 'write_proofs';
const GUARD_COLLECTION = 'sync_guard';
const GUARD_DOC_ID = 'config';

const ALLOWED_STATUSES: ProductionStatus[] = ['belum', 'proses', 'selesai'];
const STAGE_ID_SET = new Set<string>(PRODUCTION_STAGE_IDS);

const MAX_QTY = 100000;
const MAX_PIC_LEN = 120;
const MAX_DATE_LEN = 20;
const MAX_NOTE_LEN = 500;

function clampString(value: string, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function normalizeStatus(raw: unknown): ProductionStatus {
  if (raw === 'proses' || raw === 'selesai' || raw === 'belum') {
    return raw;
  }
  return 'belum';
}

export function subscribeProductionStages(
  onData: (stages: ProductionStagesMap) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_PRODUCTION),
    where('status', 'in', ALLOWED_STATUSES),
    limit(20)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const merged = createDefaultStagesMap();

      for (const docSnap of snapshot.docs) {
        if (!STAGE_ID_SET.has(docSnap.id)) continue;
        const stageId = docSnap.id as ProductionStageId;
        const data = docSnap.data();

        merged[stageId] = {
          status: normalizeStatus(data.status),
          completedQty:
            typeof data.completedQty === 'number'
              ? clampInt(data.completedQty, 0, MAX_QTY)
              : 0,
          targetQty:
            typeof data.targetQty === 'number'
              ? clampInt(data.targetQty, 1, MAX_QTY)
              : DEFAULT_PRODUCTION_TARGET,
          pic: typeof data.pic === 'string' ? clampString(data.pic, MAX_PIC_LEN) : '',
          startDate:
            typeof data.startDate === 'string'
              ? clampString(data.startDate, MAX_DATE_LEN)
              : '',
          targetDate:
            typeof data.targetDate === 'string'
              ? clampString(data.targetDate, MAX_DATE_LEN)
              : '',
          note:
            typeof data.note === 'string' ? clampString(data.note, MAX_NOTE_LEN) : '',
          updatedAt: formatUpdatedAt(data.updatedAt),
        };
      }

      onData(merged);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_PRODUCTION);
      } catch {
        // Error is surfaced through onError
      }
    }
  );
}

async function commitStageBatch(
  stageId: ProductionStageId,
  state: ProductionStageState,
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

  batch.set(doc(db, COLLECTION_PRODUCTION, stageId), {
    stageId,
    status: normalizeStatus(state.status),
    completedQty: clampInt(state.completedQty, 0, MAX_QTY),
    targetQty: clampInt(state.targetQty, 1, MAX_QTY),
    pic: clampString(state.pic, MAX_PIC_LEN),
    startDate: clampString(state.startDate, MAX_DATE_LEN),
    targetDate: clampString(state.targetDate, MAX_DATE_LEN),
    note: clampString(state.note, MAX_NOTE_LEN),
    updatedAt: serverTimestamp(),
    lastProofId: proofId,
  });

  await batch.commit();
}

export async function saveProductionStageToFirestore(
  stageId: ProductionStageId,
  state: ProductionStageState
): Promise<void> {
  const syncKey = getSyncKey();
  if (!syncKey) {
    throw new Error(
      'Sesi edit belum aktif. Silakan buka akses edit menggunakan kode rahasia terlebih dahulu.'
    );
  }

  try {
    await commitStageBatch(stageId, state, syncKey, false);
  } catch (firstErr) {
    if (isPermissionDeniedError(firstErr)) {
      try {
        await commitStageBatch(stageId, state, syncKey, true);
        return;
      } catch (retryErr) {
        handleFirestoreError(
          retryErr,
          OperationType.WRITE,
          COLLECTION_PRODUCTION
        );
      }
    }
    handleFirestoreError(firstErr, OperationType.WRITE, COLLECTION_PRODUCTION);
  }
}
