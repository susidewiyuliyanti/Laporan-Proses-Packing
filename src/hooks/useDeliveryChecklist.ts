import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChecklistStore,
  SchoolDeliveryMeta,
  SchoolGroup,
} from '../types/delivery';
import {
  saveSchoolChecklistsToFirestore,
  SchoolChecklistUpdate,
  subscribeSharedChecklists,
} from '../services/firestoreSync';

const STORAGE_KEY = 'paud_uniform_delivery_checklist_v1';
const META_DEBOUNCE_MS = 1000;

const DEFAULT_STORE: ChecklistStore = {
  checkedIds: {},
  schoolMeta: {},
};

function loadCachedStore(): ChecklistStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = JSON.parse(raw) as Partial<ChecklistStore>;
    return {
      checkedIds:
        parsed && typeof parsed.checkedIds === 'object' && parsed.checkedIds
          ? parsed.checkedIds
          : {},
      schoolMeta:
        parsed && typeof parsed.schoolMeta === 'object' && parsed.schoolMeta
          ? parsed.schoolMeta
          : {},
    };
  } catch {
    return DEFAULT_STORE;
  }
}

function buildSchoolUpdate(
  school: SchoolGroup,
  store: ChecklistStore
): SchoolChecklistUpdate {
  const checkedRecordIds = school.records
    .filter((rec) => Boolean(store.checkedIds[rec.id]))
    .map((rec) => rec.id);
  const existingMeta = store.schoolMeta[school.schoolId];
  return {
    schoolId: school.schoolId,
    kecamatan: school.kecamatan,
    checkedRecordIds,
    meta: {
      penerima: existingMeta?.penerima || '',
      tanggal: existingMeta?.tanggal || '',
      catatan: existingMeta?.catatan || '',
      updatedAt: existingMeta?.updatedAt || '',
    },
  };
}

function getFriendlySyncError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('Quota exceeded')) {
    return 'Batas kuota harian database cloud tercapai. Kuota akan reset otomatis besok.';
  }
  if (
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  ) {
    return 'Gagal menyimpan ke database cloud (izin ditolak). Pastikan kode akses sudah aktif dan sesuai konfigurasi server.';
  }
  if (msg.includes('Sesi edit belum aktif')) {
    return msg;
  }
  return 'Gagal menyinkronkan data dengan database cloud. Periksa koneksi internet lalu coba lagi.';
}

export function useDeliveryChecklist(allSchools: SchoolGroup[]) {
  const [store, setStore] = useState<ChecklistStore>(loadCachedStore);
  const [syncError, setSyncError] = useState<string | null>(null);

  const storeRef = useRef<ChecklistStore>(store);
  const pendingMetaTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const schoolsById = useMemo(() => {
    const map = new Map<string, SchoolGroup>();
    for (const s of allSchools) {
      map.set(s.schoolId, s);
    }
    return map;
  }, [allSchools]);

  const recordToSchoolId = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of allSchools) {
      for (const r of s.records) {
        map.set(r.id, s.schoolId);
      }
    }
    return map;
  }, [allSchools]);

  useEffect(() => {
    storeRef.current = store;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [store]);

  useEffect(() => {
    const unsubscribe = subscribeSharedChecklists(
      allSchools,
      (remoteStore) => {
        // Preserve in-flight local metadata drafts so active typing is not interrupted
        const activeTimers = pendingMetaTimers.current;
        if (activeTimers.size > 0) {
          const mergedMeta = { ...remoteStore.schoolMeta };
          for (const schoolId of activeTimers.keys()) {
            const localMeta = storeRef.current.schoolMeta[schoolId];
            if (localMeta) {
              mergedMeta[schoolId] = localMeta;
            }
          }
          setStore({
            checkedIds: remoteStore.checkedIds,
            schoolMeta: mergedMeta,
          });
        } else {
          setStore(remoteStore);
        }
        setSyncError(null);
      },
      (err) => {
        setSyncError(getFriendlySyncError(err));
      }
    );

    const timers = pendingMetaTimers.current;
    return () => {
      unsubscribe();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, [allSchools]);

  const persistUpdates = useCallback((updates: SchoolChecklistUpdate[]) => {
    if (updates.length === 0) return;
    void saveSchoolChecklistsToFirestore(updates)
      .then(() => {
        setSyncError(null);
      })
      .catch((err) => {
        setSyncError(getFriendlySyncError(err));
      });
  }, []);

  const clearMetaTimer = useCallback((schoolId: string) => {
    const existing = pendingMetaTimers.current.get(schoolId);
    if (existing) {
      clearTimeout(existing);
      pendingMetaTimers.current.delete(schoolId);
    }
  }, []);

  const toggleRecord = useCallback(
    (recordId: string) => {
      const prev = storeRef.current;
      const nextChecked = { ...prev.checkedIds };
      if (nextChecked[recordId]) {
        delete nextChecked[recordId];
      } else {
        nextChecked[recordId] = true;
      }
      const nextStore: ChecklistStore = {
        ...prev,
        checkedIds: nextChecked,
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      const schoolId = recordToSchoolId.get(recordId);
      const school = schoolId ? schoolsById.get(schoolId) : undefined;
      if (school) {
        clearMetaTimer(school.schoolId);
        persistUpdates([buildSchoolUpdate(school, nextStore)]);
      }
    },
    [clearMetaTimer, persistUpdates, recordToSchoolId, schoolsById]
  );

  const toggleSchool = useCallback(
    (school: SchoolGroup, forceChecked?: boolean) => {
      const prev = storeRef.current;
      const allChecked = school.records.every((r) => prev.checkedIds[r.id]);
      const targetState =
        typeof forceChecked === 'boolean' ? forceChecked : !allChecked;
      const nextChecked = { ...prev.checkedIds };

      for (const rec of school.records) {
        if (targetState) {
          nextChecked[rec.id] = true;
        } else {
          delete nextChecked[rec.id];
        }
      }

      const existingMeta = prev.schoolMeta[school.schoolId];
      let nextMeta = prev.schoolMeta;
      if (targetState && (!existingMeta || !existingMeta.tanggal)) {
        const today = new Date().toISOString().slice(0, 10);
        nextMeta = {
          ...prev.schoolMeta,
          [school.schoolId]: {
            penerima: existingMeta?.penerima || '',
            tanggal: today,
            catatan: existingMeta?.catatan || '',
            updatedAt: new Date().toISOString(),
          },
        };
      }

      const nextStore: ChecklistStore = {
        checkedIds: nextChecked,
        schoolMeta: nextMeta,
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      clearMetaTimer(school.schoolId);
      persistUpdates([buildSchoolUpdate(school, nextStore)]);
    },
    [clearMetaTimer, persistUpdates]
  );

  const batchSetSchools = useCallback(
    (schools: SchoolGroup[], checked: boolean) => {
      const prev = storeRef.current;
      const nextChecked = { ...prev.checkedIds };
      const nextMeta = { ...prev.schoolMeta };
      const today = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();

      for (const school of schools) {
        for (const rec of school.records) {
          if (checked) {
            nextChecked[rec.id] = true;
          } else {
            delete nextChecked[rec.id];
          }
        }
        if (checked) {
          const existing = nextMeta[school.schoolId];
          if (!existing || !existing.tanggal) {
            nextMeta[school.schoolId] = {
              penerima: existing?.penerima || '',
              tanggal: today,
              catatan: existing?.catatan || '',
              updatedAt: nowIso,
            };
          }
        }
      }

      const nextStore: ChecklistStore = {
        checkedIds: nextChecked,
        schoolMeta: nextMeta,
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      for (const school of schools) {
        clearMetaTimer(school.schoolId);
      }
      persistUpdates(schools.map((s) => buildSchoolUpdate(s, nextStore)));
    },
    [clearMetaTimer, persistUpdates]
  );

  const batchSetRecords = useCallback(
    (recordIds: string[], checked: boolean) => {
      const prev = storeRef.current;
      const nextChecked = { ...prev.checkedIds };
      const affectedSchoolIds = new Set<string>();

      for (const id of recordIds) {
        if (checked) {
          nextChecked[id] = true;
        } else {
          delete nextChecked[id];
        }
        const schoolId = recordToSchoolId.get(id);
        if (schoolId) affectedSchoolIds.add(schoolId);
      }

      const nextStore: ChecklistStore = {
        ...prev,
        checkedIds: nextChecked,
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      const updates: SchoolChecklistUpdate[] = [];
      for (const schoolId of affectedSchoolIds) {
        const school = schoolsById.get(schoolId);
        if (school) {
          clearMetaTimer(school.schoolId);
          updates.push(buildSchoolUpdate(school, nextStore));
        }
      }
      persistUpdates(updates);
    },
    [clearMetaTimer, persistUpdates, recordToSchoolId, schoolsById]
  );

  const updateSchoolMeta = useCallback(
    (schoolId: string, patch: Partial<SchoolDeliveryMeta>) => {
      const prev = storeRef.current;
      const existing = prev.schoolMeta[schoolId] || {
        penerima: '',
        tanggal: '',
        catatan: '',
        updatedAt: '',
      };
      const nextStore: ChecklistStore = {
        ...prev,
        schoolMeta: {
          ...prev.schoolMeta,
          [schoolId]: {
            ...existing,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      const school = schoolsById.get(schoolId);
      if (!school) return;

      // Debounce metadata saves so typing does not trigger a write on every keystroke
      clearMetaTimer(schoolId);
      const timer = setTimeout(() => {
        pendingMetaTimers.current.delete(schoolId);
        persistUpdates([buildSchoolUpdate(school, storeRef.current)]);
      }, META_DEBOUNCE_MS);
      pendingMetaTimers.current.set(schoolId, timer);
    },
    [clearMetaTimer, persistUpdates, schoolsById]
  );

  const resetAll = useCallback(() => {
    const prev = storeRef.current;
    const affectedSchools: SchoolGroup[] = [];

    for (const school of allSchools) {
      const hasChecked = school.records.some((r) => prev.checkedIds[r.id]);
      const meta = prev.schoolMeta[school.schoolId];
      const hasMeta = Boolean(
        meta && (meta.penerima || meta.tanggal || meta.catatan)
      );
      if (hasChecked || hasMeta) {
        affectedSchools.push(school);
      }
      clearMetaTimer(school.schoolId);
    }

    storeRef.current = DEFAULT_STORE;
    setStore(DEFAULT_STORE);

    persistUpdates(
      affectedSchools.map((s) => buildSchoolUpdate(s, DEFAULT_STORE))
    );
  }, [allSchools, clearMetaTimer, persistUpdates]);

  const restoreStore = useCallback(
    (incoming: ChecklistStore) => {
      const nextStore: ChecklistStore = {
        checkedIds: incoming.checkedIds || {},
        schoolMeta: incoming.schoolMeta || {},
      };
      storeRef.current = nextStore;
      setStore(nextStore);

      const affectedSchools: SchoolGroup[] = [];
      for (const school of allSchools) {
        clearMetaTimer(school.schoolId);
        const hasChecked = school.records.some(
          (r) => nextStore.checkedIds[r.id]
        );
        const meta = nextStore.schoolMeta[school.schoolId];
        const hasMeta = Boolean(
          meta && (meta.penerima || meta.tanggal || meta.catatan)
        );
        if (hasChecked || hasMeta) {
          affectedSchools.push(school);
        }
      }
      persistUpdates(
        affectedSchools.map((s) => buildSchoolUpdate(s, nextStore))
      );
    },
    [allSchools, clearMetaTimer, persistUpdates]
  );

  return {
    store,
    syncError,
    toggleRecord,
    toggleSchool,
    batchSetSchools,
    batchSetRecords,
    updateSchoolMeta,
    resetAll,
    restoreStore,
  };
}
