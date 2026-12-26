import { useCallback, useEffect, useState } from 'react';
import {
  PieceworkLog,
  PieceworkLogInput,
  PieceworkPaymentStatus,
  PieceworkWorker,
  PieceworkWorkerInput,
} from '../data/piecework';
import {
  createPieceworkLog,
  createPieceworkWorker,
  generateEntityId,
  subscribePieceworkLogs,
  subscribePieceworkWorkers,
  updatePieceworkLog,
  updatePieceworkWorker,
} from '../services/pieceworkSync';

const CACHE_WORKERS_KEY = 'paud_piecework_workers_v1';
const CACHE_LOGS_KEY = 'paud_piecework_logs_v1';

function readCache<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeCache<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function formatWriteError(err: unknown): string {
  if (err instanceof Error) {
    if (
      err.message.includes('Sesi edit belum aktif') ||
      err.message.includes('wajib')
    ) {
      return err.message;
    }
    if (err.message.includes('permission-denied')) {
      return 'Perubahan data borongan gagal disimpan ke server (akses ditolak). Pastikan kode akses benar.';
    }
  }
  return 'Gagal menyimpan data pekerja borongan ke server. Periksa koneksi internet Anda.';
}

export function usePiecework() {
  const [workers, setWorkers] = useState<PieceworkWorker[]>(() =>
    readCache<PieceworkWorker>(CACHE_WORKERS_KEY)
  );
  const [logs, setLogs] = useState<PieceworkLog[]>(() =>
    readCache<PieceworkLog>(CACHE_LOGS_KEY)
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const unsubWorkers = subscribePieceworkWorkers(
      (data) => {
        setWorkers(data);
        writeCache(CACHE_WORKERS_KEY, data);
        setSyncError(null);
      },
      () => {
        setSyncError(
          'Tidak dapat memuat daftar pekerja borongan dari server. Menampilkan data terakhir tersimpan.'
        );
      }
    );

    const unsubLogs = subscribePieceworkLogs(
      (data) => {
        setLogs(data);
        writeCache(CACHE_LOGS_KEY, data);
        setSyncError(null);
      },
      () => {
        setSyncError(
          'Tidak dapat memuat log pekerjaan borongan dari server. Menampilkan data terakhir tersimpan.'
        );
      }
    );

    return () => {
      unsubWorkers();
      unsubLogs();
    };
  }, []);

  const addWorker = useCallback(async (input: PieceworkWorkerInput): Promise<boolean> => {
    setIsSaving(true);
    setSyncError(null);
    try {
      const workerId = generateEntityId('wk');
      await createPieceworkWorker(workerId, input);
      return true;
    } catch (err) {
      setSyncError(formatWriteError(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const editWorker = useCallback(
    async (workerId: string, input: PieceworkWorkerInput): Promise<boolean> => {
      setIsSaving(true);
      setSyncError(null);
      try {
        await updatePieceworkWorker(workerId, input);
        return true;
      } catch (err) {
        setSyncError(formatWriteError(err));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  const deleteWorker = useCallback(
    async (worker: PieceworkWorker): Promise<boolean> => {
      setIsSaving(true);
      setSyncError(null);
      try {
        await updatePieceworkWorker(worker.workerId, {
          name: worker.name,
          role: worker.role,
          defaultRate: worker.defaultRate,
          status: 'dihapus',
          note: worker.note,
        });
        return true;
      } catch (err) {
        setSyncError(formatWriteError(err));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  const addLog = useCallback(async (input: PieceworkLogInput): Promise<boolean> => {
    setIsSaving(true);
    setSyncError(null);
    try {
      const logId = generateEntityId('pw');
      await createPieceworkLog(logId, input);
      return true;
    } catch (err) {
      setSyncError(formatWriteError(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const editLog = useCallback(
    async (logId: string, input: PieceworkLogInput): Promise<boolean> => {
      setIsSaving(true);
      setSyncError(null);
      try {
        await updatePieceworkLog(logId, input);
        return true;
      } catch (err) {
        setSyncError(formatWriteError(err));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  const toggleLogPayment = useCallback(async (log: PieceworkLog): Promise<boolean> => {
    const nextPayment: PieceworkPaymentStatus =
      log.paymentStatus === 'lunas' ? 'belum_bayar' : 'lunas';
    setIsSaving(true);
    setSyncError(null);
    try {
      await updatePieceworkLog(log.logId, {
        workerId: log.workerId,
        workerName: log.workerName,
        jobType: log.jobType,
        description: log.description,
        dateIn: log.dateIn,
        qtyIn: log.qtyIn,
        dateOut: log.dateOut,
        qtyOut: log.qtyOut,
        unitPrice: log.unitPrice,
        paymentStatus: nextPayment,
        status: log.status,
        note: log.note,
      });
      return true;
    } catch (err) {
      setSyncError(formatWriteError(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const deleteLog = useCallback(async (log: PieceworkLog): Promise<boolean> => {
    setIsSaving(true);
    setSyncError(null);
    try {
      await updatePieceworkLog(log.logId, {
        workerId: log.workerId,
        workerName: log.workerName,
        jobType: log.jobType,
        description: log.description,
        dateIn: log.dateIn,
        qtyIn: log.qtyIn,
        dateOut: log.dateOut,
        qtyOut: log.qtyOut,
        unitPrice: log.unitPrice,
        paymentStatus: log.paymentStatus,
        status: 'dihapus',
        note: log.note,
      });
      return true;
    } catch (err) {
      setSyncError(formatWriteError(err));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  return {
    workers,
    logs,
    syncError,
    isSaving,
    addWorker,
    editWorker,
    deleteWorker,
    addLog,
    editLog,
    toggleLogPayment,
    deleteLog,
  };
}
