import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createDefaultStagesMap,
  DEFAULT_PRODUCTION_TARGET,
  PRODUCTION_STAGE_IDS,
  ProductionStageId,
  ProductionStagesMap,
  ProductionStageState,
  ProductionStatus,
} from '../data/productionStages';
import {
  saveProductionStageToFirestore,
  subscribeProductionStages,
} from '../services/productionSync';

const CACHE_KEY = 'paud_production_stages_v1';
const SAVE_DEBOUNCE_MS = 1000;

function loadCachedStages(): ProductionStagesMap {
  const fallback = createDefaultStagesMap();
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ProductionStagesMap>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    for (const id of PRODUCTION_STAGE_IDS) {
      const entry = parsed[id];
      if (!entry || typeof entry !== 'object') continue;
      fallback[id] = {
        status:
          entry.status === 'proses' || entry.status === 'selesai' || entry.status === 'belum'
            ? entry.status
            : 'belum',
        completedQty:
          typeof entry.completedQty === 'number' && Number.isFinite(entry.completedQty)
            ? Math.max(0, Math.round(entry.completedQty))
            : 0,
        targetQty:
          typeof entry.targetQty === 'number' && Number.isFinite(entry.targetQty)
            ? Math.max(1, Math.round(entry.targetQty))
            : DEFAULT_PRODUCTION_TARGET,
        pic: typeof entry.pic === 'string' ? entry.pic : '',
        startDate: typeof entry.startDate === 'string' ? entry.startDate : '',
        targetDate: typeof entry.targetDate === 'string' ? entry.targetDate : '',
        note: typeof entry.note === 'string' ? entry.note : '',
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : '',
      };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function saveCachedStages(stages: ProductionStagesMap): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(stages));
  } catch {
    // Ignore storage quota errors
  }
}

function formatWriteError(err: unknown): string {
  if (err instanceof Error && err.message.includes('Sesi edit belum aktif')) {
    return err.message;
  }
  if (err instanceof Error && err.message.includes('permission-denied')) {
    return 'Perubahan proses produksi gagal disimpan ke server (akses ditolak). Pastikan kode akses benar.';
  }
  return 'Gagal menyimpan perubahan proses produksi ke server. Periksa koneksi internet Anda.';
}

export function useProductionStages() {
  const [stages, setStages] = useState<ProductionStagesMap>(loadCachedStages);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [savingStageId, setSavingStageId] = useState<ProductionStageId | null>(null);

  const stagesRef = useRef<ProductionStagesMap>(stages);
  stagesRef.current = stages;

  const timersRef = useRef<Partial<Record<ProductionStageId, number>>>({});
  const inFlightCountRef = useRef<number>(0);

  useEffect(() => {
    const unsubscribe = subscribeProductionStages(
      (remoteStages) => {
        setSyncError(null);
        setStages((prev) => {
          const next: ProductionStagesMap = { ...remoteStages };
          // Preserve active local typing/number drafts for stages with pending debounce timers
          for (const id of PRODUCTION_STAGE_IDS) {
            if (timersRef.current[id] !== undefined) {
              next[id] = prev[id];
            }
          }
          saveCachedStages(next);
          return next;
        });
      },
      () => {
        setSyncError(
          'Tidak dapat memuat data monitoring proses dari server. Menampilkan data terakhir tersimpan.'
        );
      }
    );

    const timers = timersRef.current;
    return () => {
      unsubscribe();
      for (const id of PRODUCTION_STAGE_IDS) {
        if (timers[id] !== undefined) {
          window.clearTimeout(timers[id]);
          delete timers[id];
        }
      }
    };
  }, []);

  const persistStage = useCallback(
    async (stageId: ProductionStageId, state: ProductionStageState) => {
      inFlightCountRef.current += 1;
      setSavingStageId(stageId);
      try {
        await saveProductionStageToFirestore(stageId, state);
        setSyncError(null);
      } catch (err) {
        setSyncError(formatWriteError(err));
      } finally {
        inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
        if (inFlightCountRef.current === 0) {
          setSavingStageId(null);
        }
      }
    },
    []
  );

  const updateStage = useCallback(
    (
      stageId: ProductionStageId,
      patch: Partial<ProductionStageState>,
      immediate = false
    ) => {
      const current = stagesRef.current[stageId];
      const nextState: ProductionStageState = {
        ...current,
        ...patch,
        updatedAt: new Date().toISOString(),
      };

      const nextMap: ProductionStagesMap = {
        ...stagesRef.current,
        [stageId]: nextState,
      };
      stagesRef.current = nextMap;
      setStages(nextMap);
      saveCachedStages(nextMap);

      if (timersRef.current[stageId] !== undefined) {
        window.clearTimeout(timersRef.current[stageId]);
        delete timersRef.current[stageId];
      }

      if (immediate) {
        void persistStage(stageId, nextState);
      } else {
        timersRef.current[stageId] = window.setTimeout(() => {
          delete timersRef.current[stageId];
          void persistStage(stageId, stagesRef.current[stageId]);
        }, SAVE_DEBOUNCE_MS);
      }
    },
    [persistStage]
  );

  const setStageStatus = useCallback(
    (stageId: ProductionStageId, status: ProductionStatus) => {
      const current = stagesRef.current[stageId];
      const patch: Partial<ProductionStageState> = { status };
      if (status === 'selesai') {
        patch.completedQty = current.targetQty;
      } else if (status === 'belum' && current.completedQty === current.targetQty) {
        patch.completedQty = 0;
      }
      updateStage(stageId, patch, true);
    },
    [updateStage]
  );

  return {
    stages,
    syncError,
    savingStageId,
    updateStage,
    setStageStatus,
  };
}
