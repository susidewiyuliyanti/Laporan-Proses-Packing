import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  PIECEWORK_LIMITS,
  PieceworkJobStatus,
  PieceworkLog,
  PieceworkLogInput,
  PieceworkPaymentStatus,
  PieceworkWorker,
  PieceworkWorkerInput,
  WORKER_ROLE_SUGGESTIONS,
  WorkerStatus,
  formatRupiah,
  todayIsoDate,
} from '../data/piecework';

interface WorkerFormModalProps {
  open: boolean;
  editingWorker: PieceworkWorker | null;
  isSaving: boolean;
  onSave: (input: PieceworkWorkerInput) => Promise<boolean>;
  onClose: () => void;
}

export const WorkerFormModal: React.FC<WorkerFormModalProps> = ({
  open,
  editingWorker,
  isSaving,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [defaultRate, setDefaultRate] = useState('0');
  const [status, setStatus] = useState<Exclude<WorkerStatus, 'dihapus'>>('aktif');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingWorker) {
      setName(editingWorker.name);
      setRole(editingWorker.role);
      setDefaultRate(String(editingWorker.defaultRate));
      setStatus(editingWorker.status === 'nonaktif' ? 'nonaktif' : 'aktif');
      setNote(editingWorker.note);
    } else {
      setName('');
      setRole('');
      setDefaultRate('0');
      setStatus('aktif');
      setNote('');
    }
  }, [open, editingWorker]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Nama pekerja wajib diisi.');
      return;
    }
    const parsedRate = parseInt(defaultRate, 10);
    const rate = Number.isNaN(parsedRate)
      ? 0
      : Math.max(0, Math.min(PIECEWORK_LIMITS.maxPrice, parsedRate));

    const ok = await onSave({
      name: cleanName.slice(0, PIECEWORK_LIMITS.maxNameLen),
      role: role.trim().slice(0, PIECEWORK_LIMITS.maxRoleLen),
      defaultRate: rate,
      status,
      note: note.trim().slice(0, PIECEWORK_LIMITS.maxNoteLen),
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-modal-title"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <h2 id="worker-modal-title" className="text-sm font-bold text-white">
            {editingWorker ? 'Edit Data Pekerja Borongan' : 'Tambah Pekerja Borongan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="bg-red-950/60 border border-red-700/70 rounded-md px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="wk-name" className="block text-xs font-medium text-slate-300 mb-1">
              Nama Pekerja <span className="text-red-400">*</span>
            </label>
            <input
              id="wk-name"
              type="text"
              required
              maxLength={PIECEWORK_LIMITS.maxNameLen}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ibu Siti / Pak Hendra"
              className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="wk-role" className="block text-xs font-medium text-slate-300 mb-1">
                Bagian / Keahlian
              </label>
              <input
                id="wk-role"
                type="text"
                list="worker-role-options"
                maxLength={PIECEWORK_LIMITS.maxRoleLen}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Contoh: Jahit, Obras"
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
              <datalist id="worker-role-options">
                {WORKER_ROLE_SUGGESTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="wk-rate" className="block text-xs font-medium text-slate-300 mb-1">
                Tarif Default / pcs (Rp)
              </label>
              <input
                id="wk-rate"
                type="number"
                min={0}
                max={PIECEWORK_LIMITS.maxPrice}
                value={defaultRate}
                onChange={(e) => setDefaultRate(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wk-status" className="block text-xs font-medium text-slate-300 mb-1">
              Status Pekerja
            </label>
            <select
              id="wk-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as Exclude<WorkerStatus, 'dihapus'>)}
              className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>

          <div>
            <label htmlFor="wk-note" className="block text-xs font-medium text-slate-300 mb-1">
              Catatan
            </label>
            <textarea
              id="wk-note"
              rows={2}
              maxLength={PIECEWORK_LIMITS.maxNoteLen}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan (opsional)..."
              className="w-full px-3 py-2 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 disabled:opacity-50 transition-colors"
            >
              {isSaving
                ? 'Menyimpan...'
                : editingWorker
                ? 'Simpan Perubahan'
                : 'Simpan Pekerja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface LogFormModalProps {
  open: boolean;
  workers: PieceworkWorker[];
  editingLog: PieceworkLog | null;
  isSaving: boolean;
  onSave: (input: PieceworkLogInput) => Promise<boolean>;
  onClose: () => void;
}

export const LogFormModal: React.FC<LogFormModalProps> = ({
  open,
  workers,
  editingLog,
  isSaving,
  onSave,
  onClose,
}) => {
  const [workerId, setWorkerId] = useState('');
  const [workerName, setWorkerName] = useState('');
  const [jobType, setJobType] = useState('');
  const [description, setDescription] = useState('');
  const [dateIn, setDateIn] = useState(todayIsoDate());
  const [qtyIn, setQtyIn] = useState('0');
  const [dateOut, setDateOut] = useState('');
  const [qtyOut, setQtyOut] = useState('0');
  const [unitPrice, setUnitPrice] = useState('0');
  const [status, setStatus] = useState<Exclude<PieceworkJobStatus, 'dihapus'>>('proses');
  const [paymentStatus, setPaymentStatus] = useState<PieceworkPaymentStatus>('belum_bayar');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingLog) {
      setWorkerId(editingLog.workerId);
      setWorkerName(editingLog.workerName);
      setJobType(editingLog.jobType);
      setDescription(editingLog.description);
      setDateIn(editingLog.dateIn);
      setQtyIn(String(editingLog.qtyIn));
      setDateOut(editingLog.dateOut);
      setQtyOut(String(editingLog.qtyOut));
      setUnitPrice(String(editingLog.unitPrice));
      setStatus(editingLog.status === 'selesai' ? 'selesai' : 'proses');
      setPaymentStatus(editingLog.paymentStatus);
      setNote(editingLog.note);
    } else {
      const firstActive = workers.find((w) => w.status === 'aktif') || workers[0];
      setWorkerId(firstActive?.workerId || '');
      setWorkerName(firstActive?.name || '');
      setJobType(firstActive?.role || '');
      setDescription('');
      setDateIn(todayIsoDate());
      setQtyIn('0');
      setDateOut('');
      setQtyOut('0');
      setUnitPrice(String(firstActive?.defaultRate ?? 0));
      setStatus('proses');
      setPaymentStatus('belum_bayar');
      setNote('');
    }
  }, [open, editingLog, workers]);

  if (!open) return null;

  const parsedQtyIn = Math.max(0, Math.min(PIECEWORK_LIMITS.maxQty, parseInt(qtyIn, 10) || 0));
  const parsedQtyOut = Math.max(0, Math.min(PIECEWORK_LIMITS.maxQty, parseInt(qtyOut, 10) || 0));
  const parsedPrice = Math.max(0, Math.min(PIECEWORK_LIMITS.maxPrice, parseInt(unitPrice, 10) || 0));
  const previewPayable = parsedQtyOut * parsedPrice;
  const previewEstimate = parsedQtyIn * parsedPrice;

  const handleSelectWorker = (selectedId: string) => {
    setWorkerId(selectedId);
    const found = workers.find((w) => w.workerId === selectedId);
    if (found) {
      setWorkerName(found.name);
      if (!editingLog) {
        if (found.role) setJobType(found.role);
        setUnitPrice(String(found.defaultRate));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerId || !workerName.trim()) {
      setError('Silakan pilih pekerja terlebih dahulu. Jika daftar kosong, tambah pekerja di tab Daftar Pekerja.');
      return;
    }
    const cleanJob = jobType.trim();
    if (!cleanJob) {
      setError('Jenis pekerjaan wajib diisi.');
      return;
    }

    const ok = await onSave({
      workerId,
      workerName: workerName.trim().slice(0, PIECEWORK_LIMITS.maxNameLen),
      jobType: cleanJob.slice(0, PIECEWORK_LIMITS.maxJobTypeLen),
      description: description.trim().slice(0, PIECEWORK_LIMITS.maxDescriptionLen),
      dateIn: dateIn.trim().slice(0, PIECEWORK_LIMITS.maxDateLen),
      qtyIn: parsedQtyIn,
      dateOut: dateOut.trim().slice(0, PIECEWORK_LIMITS.maxDateLen),
      qtyOut: parsedQtyOut,
      unitPrice: parsedPrice,
      paymentStatus,
      status,
      note: note.trim().slice(0, PIECEWORK_LIMITS.maxNoteLen),
    });

    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
    >
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-lg shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <h2 id="log-modal-title" className="text-sm font-bold text-white">
            {editingLog ? 'Edit Data In / Out Pekerjaan' : 'Tambah In / Out Pekerjaan Borongan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
          {error && (
            <div className="bg-red-950/60 border border-red-700/70 rounded-md px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pw-worker" className="block text-xs font-medium text-slate-300 mb-1">
                Pekerja <span className="text-red-400">*</span>
              </label>
              <select
                id="pw-worker"
                value={workerId}
                onChange={(e) => handleSelectWorker(e.target.value)}
                required
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              >
                {workers.length === 0 ? (
                  <option value="">-- Belum ada pekerja --</option>
                ) : (
                  <>
                    {!workers.some((w) => w.workerId === workerId) && workerId && (
                      <option value={workerId}>{workerName} (tersimpan)</option>
                    )}
                    {workers.map((w) => (
                      <option key={w.workerId} value={w.workerId}>
                        {w.name}
                        {w.role ? ` — ${w.role}` : ''}
                        {w.status === 'nonaktif' ? ' (Nonaktif)' : ''}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="pw-job" className="block text-xs font-medium text-slate-300 mb-1">
                Jenis Pekerjaan <span className="text-red-400">*</span>
              </label>
              <input
                id="pw-job"
                type="text"
                list="pw-job-options"
                required
                maxLength={PIECEWORK_LIMITS.maxJobTypeLen}
                value={jobType}
                onChange={(e) => setJobType(e.target.value)}
                placeholder="Contoh: Jahit, Obras, Cutting"
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
              <datalist id="pw-job-options">
                {WORKER_ROLE_SUGGESTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="pw-desc" className="block text-xs font-medium text-slate-300 mb-1">
              Rincian / Batch / Ukuran
            </label>
            <input
              id="pw-desc"
              type="text"
              maxLength={PIECEWORK_LIMITS.maxDescriptionLen}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Batch 1 — Kec. Bengalon ukuran L & XL"
              className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <label htmlFor="pw-date-in" className="block text-xs font-medium text-blue-300 mb-1">
                Tanggal In (Ambil)
              </label>
              <input
                id="pw-date-in"
                type="date"
                value={dateIn}
                onChange={(e) => setDateIn(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="pw-qty-in" className="block text-xs font-medium text-blue-300 mb-1">
                Qty In (pcs)
              </label>
              <input
                id="pw-qty-in"
                type="number"
                min={0}
                max={PIECEWORK_LIMITS.maxQty}
                value={qtyIn}
                onChange={(e) => setQtyIn(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="pw-date-out" className="block text-xs font-medium text-emerald-300 mb-1">
                Tanggal Out (Setor)
              </label>
              <input
                id="pw-date-out"
                type="date"
                value={dateOut}
                onChange={(e) => setDateOut(e.target.value)}
                className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="pw-qty-out" className="block text-xs font-medium text-emerald-300 mb-1">
                Qty Out (pcs)
              </label>
              <input
                id="pw-qty-out"
                type="number"
                min={0}
                max={PIECEWORK_LIMITS.maxQty}
                value={qtyOut}
                onChange={(e) => {
                  const val = e.target.value;
                  setQtyOut(val);
                  const n = parseInt(val, 10) || 0;
                  if (n > 0 && parsedQtyIn > 0 && n >= parsedQtyIn) {
                    setStatus('selesai');
                    if (!dateOut) setDateOut(todayIsoDate());
                  }
                }}
                className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="pw-price" className="block text-xs font-medium text-slate-300 mb-1">
                Harga / pcs (Rp)
              </label>
              <input
                id="pw-price"
                type="number"
                min={0}
                max={PIECEWORK_LIMITS.maxPrice}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              />
            </div>

            <div>
              <label htmlFor="pw-status" className="block text-xs font-medium text-slate-300 mb-1">
                Status Pekerjaan
              </label>
              <select
                id="pw-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as Exclude<PieceworkJobStatus, 'dihapus'>)}
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              >
                <option value="proses">Proses</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>

            <div>
              <label htmlFor="pw-pay" className="block text-xs font-medium text-slate-300 mb-1">
                Status Pembayaran
              </label>
              <select
                id="pw-pay"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PieceworkPaymentStatus)}
                className="w-full h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
              >
                <option value="belum_bayar">Belum Bayar</option>
                <option value="lunas">Lunas</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-400">Sisa belum setor: </span>
              <span className="font-mono tabular-nums font-semibold text-slate-100">
                {Math.max(0, parsedQtyIn - parsedQtyOut).toLocaleString('id-ID')} pcs
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <span className="text-slate-400">Est. Total In: </span>
                <span className="font-mono tabular-nums text-slate-300">
                  {formatRupiah(previewEstimate)}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Upah Setor (Out): </span>
                <span className="font-mono tabular-nums font-bold text-emerald-400">
                  {formatRupiah(previewPayable)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="pw-note" className="block text-xs font-medium text-slate-300 mb-1">
              Catatan
            </label>
            <textarea
              id="pw-note"
              rows={2}
              maxLength={PIECEWORK_LIMITS.maxNoteLen}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan hasil kerja, revisi, atau pembayaran (opsional)..."
              className="w-full px-3 py-2 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 disabled:opacity-50 transition-colors"
            >
              {isSaving
                ? 'Menyimpan...'
                : editingLog
                ? 'Simpan Perubahan'
                : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
