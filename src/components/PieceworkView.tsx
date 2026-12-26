import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  Lock,
  KeyRound,
  Wallet,
  UserPlus,
} from 'lucide-react';
import {
  JOB_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PieceworkLog,
  PieceworkLogInput,
  PieceworkWorker,
  PieceworkWorkerInput,
  WORKER_STATUS_LABELS,
  formatRupiah,
  formatShortDateId,
  getLogEstimatedValue,
  getLogRemainingQty,
  getLogTotalPayable,
} from '../data/piecework';
import { formatNumber } from '../utils/aggregation';
import { ConfirmModal } from './ConfirmModal';
import { LogFormModal, WorkerFormModal } from './PieceworkModals';

type PieceworkSubTab = 'logs' | 'workers' | 'recap';

interface PieceworkViewProps {
  workers: PieceworkWorker[];
  logs: PieceworkLog[];
  canEdit: boolean;
  isSaving: boolean;
  onAddWorker: (input: PieceworkWorkerInput) => Promise<boolean>;
  onEditWorker: (workerId: string, input: PieceworkWorkerInput) => Promise<boolean>;
  onDeleteWorker: (worker: PieceworkWorker) => Promise<boolean>;
  onAddLog: (input: PieceworkLogInput) => Promise<boolean>;
  onEditLog: (logId: string, input: PieceworkLogInput) => Promise<boolean>;
  onToggleLogPayment: (log: PieceworkLog) => Promise<boolean>;
  onDeleteLog: (log: PieceworkLog) => Promise<boolean>;
  onRequestUnlock: () => void;
}

export const PieceworkView: React.FC<PieceworkViewProps> = ({
  workers,
  logs,
  canEdit,
  isSaving,
  onAddWorker,
  onEditWorker,
  onDeleteWorker,
  onAddLog,
  onEditLog,
  onToggleLogPayment,
  onDeleteLog,
  onRequestUnlock,
}) => {
  const [subTab, setSubTab] = useState<PieceworkSubTab>('logs');
  const [search, setSearch] = useState('');
  const [filterWorkerId, setFilterWorkerId] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'proses' | 'selesai'>('ALL');
  const [filterPayment, setFilterPayment] = useState<'ALL' | 'belum_bayar' | 'lunas'>('ALL');
  const [recapFrom, setRecapFrom] = useState('');
  const [recapTo, setRecapTo] = useState('');

  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<PieceworkWorker | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<PieceworkLog | null>(null);

  const [pendingDeleteWorker, setPendingDeleteWorker] = useState<PieceworkWorker | null>(null);
  const [pendingDeleteLog, setPendingDeleteLog] = useState<PieceworkLog | null>(null);

  const workerMap = useMemo(() => {
    const map = new Map<string, PieceworkWorker>();
    for (const w of workers) map.set(w.workerId, w);
    return map;
  }, [workers]);

  const kpi = useMemo(() => {
    let activeWorkers = 0;
    let inactiveWorkers = 0;
    for (const w of workers) {
      if (w.status === 'aktif') activeWorkers += 1;
      else if (w.status === 'nonaktif') inactiveWorkers += 1;
    }

    let totalQtyIn = 0;
    let totalQtyOut = 0;
    let totalPayable = 0;
    let totalEstimated = 0;
    let unpaidAmount = 0;
    let paidAmount = 0;
    let paidLogsCount = 0;

    for (const log of logs) {
      totalQtyIn += log.qtyIn;
      totalQtyOut += log.qtyOut;
      const payable = getLogTotalPayable(log);
      totalPayable += payable;
      totalEstimated += getLogEstimatedValue(log);
      if (log.paymentStatus === 'lunas') {
        paidAmount += payable;
        paidLogsCount += 1;
      } else {
        unpaidAmount += payable;
      }
    }

    return {
      activeWorkers,
      inactiveWorkers,
      totalQtyIn,
      totalQtyOut,
      remainingQty: Math.max(0, totalQtyIn - totalQtyOut),
      totalPayable,
      totalEstimated,
      unpaidAmount,
      paidAmount,
      paidLogsCount,
    };
  }, [workers, logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (filterWorkerId !== 'ALL' && log.workerId !== filterWorkerId) return false;
      if (filterStatus !== 'ALL' && log.status !== filterStatus) return false;
      if (filterPayment !== 'ALL' && log.paymentStatus !== filterPayment) return false;
      if (q) {
        const hay = `${log.workerName} ${log.jobType} ${log.description} ${log.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, filterWorkerId, filterStatus, filterPayment]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter((w) =>
      `${w.name} ${w.role} ${w.note}`.toLowerCase().includes(q)
    );
  }, [workers, search]);

  const workerTotalsAllTime = useMemo(() => {
    const map = new Map<string, { count: number; qtyOut: number; totalPayable: number }>();
    for (const log of logs) {
      const cur = map.get(log.workerId) || { count: 0, qtyOut: 0, totalPayable: 0 };
      cur.count += 1;
      cur.qtyOut += log.qtyOut;
      cur.totalPayable += getLogTotalPayable(log);
      map.set(log.workerId, cur);
    }
    return map;
  }, [logs]);

  const recapRows = useMemo(() => {
    const map = new Map<
      string,
      {
        workerId: string;
        workerName: string;
        role: string;
        logCount: number;
        qtyIn: number;
        qtyOut: number;
        remaining: number;
        totalPayable: number;
        paid: number;
        unpaid: number;
      }
    >();

    for (const log of logs) {
      const refDate = log.dateOut || log.dateIn || '';
      if (recapFrom && refDate && refDate < recapFrom) continue;
      if (recapTo && refDate && refDate > recapTo) continue;

      let row = map.get(log.workerId);
      if (!row) {
        const w = workerMap.get(log.workerId);
        row = {
          workerId: log.workerId,
          workerName: w?.name || log.workerName,
          role: w?.role || '-',
          logCount: 0,
          qtyIn: 0,
          qtyOut: 0,
          remaining: 0,
          totalPayable: 0,
          paid: 0,
          unpaid: 0,
        };
        map.set(log.workerId, row);
      }

      const payable = getLogTotalPayable(log);
      row.logCount += 1;
      row.qtyIn += log.qtyIn;
      row.qtyOut += log.qtyOut;
      row.remaining += getLogRemainingQty(log);
      row.totalPayable += payable;
      if (log.paymentStatus === 'lunas') row.paid += payable;
      else row.unpaid += payable;
    }

    return Array.from(map.values()).sort((a, b) =>
      a.workerName.localeCompare(b.workerName, 'id')
    );
  }, [logs, workerMap, recapFrom, recapTo]);

  const recapGrandTotal = useMemo(() => {
    return recapRows.reduce(
      (acc, r) => {
        acc.logCount += r.logCount;
        acc.qtyIn += r.qtyIn;
        acc.qtyOut += r.qtyOut;
        acc.remaining += r.remaining;
        acc.totalPayable += r.totalPayable;
        acc.paid += r.paid;
        acc.unpaid += r.unpaid;
        return acc;
      },
      { logCount: 0, qtyIn: 0, qtyOut: 0, remaining: 0, totalPayable: 0, paid: 0, unpaid: 0 }
    );
  }, [recapRows]);

  const openAddWorker = () => {
    if (!canEdit) return;
    setEditingWorker(null);
    setWorkerModalOpen(true);
  };

  const openEditWorker = (worker: PieceworkWorker) => {
    if (!canEdit) return;
    setEditingWorker(worker);
    setWorkerModalOpen(true);
  };

  const openAddLog = () => {
    if (!canEdit) return;
    setEditingLog(null);
    setLogModalOpen(true);
  };

  const openEditLog = (log: PieceworkLog) => {
    if (!canEdit) return;
    setEditingLog(log);
    setLogModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section aria-label="Ringkasan Pekerja Borongan">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 bg-slate-900 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-800 print:border-slate-300 print:bg-white">
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Pekerja Borongan Aktif
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {formatNumber(kpi.activeWorkers)}
              </span>
              <span className="text-sm text-slate-400 print:text-slate-600">orang</span>
            </div>
            <div className="mt-2 text-xs text-slate-400 print:text-slate-600 tabular-nums">
              {kpi.inactiveWorkers} nonaktif · {logs.length} total log
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Total In / Out Pekerjaan
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {formatNumber(kpi.totalQtyOut)}
              </span>
              <span className="text-sm text-slate-400 print:text-slate-600 font-mono tabular-nums">
                / {formatNumber(kpi.totalQtyIn)} pcs
              </span>
            </div>
            <div className="mt-2 text-xs text-amber-400 print:text-amber-700 font-medium tabular-nums">
              Sisa belum setor: {formatNumber(kpi.remainingQty)} pcs
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Total Upah (Qty Out)
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {formatRupiah(kpi.totalPayable)}
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-400 print:text-slate-600 tabular-nums">
              Est. jika semua selesai: {formatRupiah(kpi.totalEstimated)}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Belum Dibayar
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-semibold tracking-tight text-amber-400 print:text-slate-900 font-mono tabular-nums">
                {formatRupiah(kpi.unpaidAmount)}
              </span>
            </div>
            <div className="mt-2 text-xs text-emerald-400 print:text-emerald-700 tabular-nums">
              Lunas: {formatRupiah(kpi.paidAmount)} ({kpi.paidLogsCount} log)
            </div>
          </div>
        </div>
      </section>

      {/* Read-only notice */}
      {!canEdit && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Lock className="h-4 w-4 text-slate-400 shrink-0" />
            <span>
              Mode lihat saja. Tambah, edit, pembayaran, dan hapus data pekerja borongan hanya dapat dilakukan oleh admin.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestUnlock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            <span>Buka Akses Admin</span>
          </button>
        </div>
      )}

      {/* Sub-tabs & Primary Admin Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
        <div className="flex items-center gap-1 overflow-x-auto" role="tablist">
          {(
            [
              { id: 'logs', label: `Log In / Out (${logs.length})` },
              { id: 'workers', label: `Daftar Pekerja (${workers.length})` },
              { id: 'recap', label: 'Rekap Upah per Pekerja' },
            ] as Array<{ id: PieceworkSubTab; label: string }>
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-500 text-blue-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <button
              type="button"
              onClick={openAddWorker}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Tambah Pekerja</span>
            </button>
            <button
              type="button"
              onClick={openAddLog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah In / Out</span>
            </button>
          </div>
        )}
      </div>

      {/* SUB-TAB 1: IN / OUT LOGS */}
      {subTab === 'logs' && (
        <section className="space-y-4">
          <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-900 border border-slate-800 rounded-lg p-3.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pekerja, pekerjaan, batch..."
                className="w-full h-9 pl-8 pr-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>

            <select
              value={filterWorkerId}
              onChange={(e) => setFilterWorkerId(e.target.value)}
              className="h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="ALL">Semua Pekerja</option>
              {workers.map((w) => (
                <option key={w.workerId} value={w.workerId}>
                  {w.name}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'proses' | 'selesai')}
              className="h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="ALL">Semua Status Kerja</option>
              <option value="proses">Proses</option>
              <option value="selesai">Selesai</option>
            </select>

            <select
              value={filterPayment}
              onChange={(e) =>
                setFilterPayment(e.target.value as 'ALL' | 'belum_bayar' | 'lunas')
              }
              className="h-9 px-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
              <option value="ALL">Semua Status Bayar</option>
              <option value="belum_bayar">Belum Bayar</option>
              <option value="lunas">Lunas</option>
            </select>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden print:bg-white print:border-slate-300">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 border-b border-slate-800 text-[11px] font-semibold text-slate-400 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                    <th className="py-3 px-3 whitespace-nowrap">Tgl In / Out</th>
                    <th className="py-3 px-3">Pekerja</th>
                    <th className="py-3 px-3">Jenis Pekerjaan</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Qty In</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Qty Out</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Sisa</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Harga / pcs</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Total Upah</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    {canEdit && (
                      <th className="py-3 px-3 text-right whitespace-nowrap no-print">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 print:divide-slate-200">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canEdit ? 10 : 9}
                        className="py-10 px-4 text-center text-slate-400"
                      >
                        {logs.length === 0
                          ? canEdit
                            ? 'Belum ada catatan in/out pekerjaan. Mulai dengan menambah pekerja lalu klik "Tambah In / Out".'
                            : 'Belum ada catatan in/out pekerjaan borongan yang diinput admin.'
                          : 'Tidak ada data yang cocok dengan filter pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const remaining = getLogRemainingQty(log);
                      const payable = getLogTotalPayable(log);
                      const est = getLogEstimatedValue(log);
                      const workerObj = workerMap.get(log.workerId);
                      const displayWorkerName = workerObj?.name || log.workerName;
                      const isDone = log.status === 'selesai';
                      const isPaid = log.paymentStatus === 'lunas';

                      return (
                        <tr
                          key={log.logId}
                          className="hover:bg-slate-800/40 print:hover:bg-transparent align-top"
                        >
                          <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="text-blue-300 print:text-slate-900">
                              In: {formatShortDateId(log.dateIn)}
                            </div>
                            <div className="text-emerald-300 print:text-slate-700 mt-0.5">
                              Out: {formatShortDateId(log.dateOut)}
                            </div>
                          </td>

                          <td className="py-3 px-3 min-w-[140px]">
                            <div className="font-semibold text-white print:text-slate-900">
                              {displayWorkerName}
                            </div>
                            {workerObj?.role && (
                              <div className="text-[11px] text-slate-400 print:text-slate-600 mt-0.5">
                                {workerObj.role}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 min-w-[180px]">
                            <div className="font-medium text-slate-100 print:text-slate-900">
                              {log.jobType}
                            </div>
                            {log.description && (
                              <div className="text-[11px] text-slate-400 print:text-slate-700 mt-0.5">
                                {log.description}
                              </div>
                            )}
                            {log.note && (
                              <div className="text-[11px] text-slate-500 print:text-slate-600 mt-0.5 italic">
                                {log.note}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-300 print:text-slate-900 whitespace-nowrap">
                            {formatNumber(log.qtyIn)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-300 print:text-slate-900 whitespace-nowrap">
                            {formatNumber(log.qtyOut)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={
                                remaining > 0
                                  ? 'text-amber-400 print:text-slate-900 font-medium'
                                  : 'text-slate-500'
                              }
                            >
                              {formatNumber(remaining)}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200 print:text-slate-900 whitespace-nowrap">
                            {formatRupiah(log.unitPrice)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-white print:text-slate-900">
                              {formatRupiah(payable)}
                            </div>
                            {remaining > 0 && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                Est. {formatRupiah(est)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap space-y-1">
                            <div
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${
                                isDone
                                  ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-400'
                                  : 'border-amber-500/40 bg-amber-950/40 text-amber-400'
                              } print:border-slate-300 print:bg-slate-100 print:text-slate-800`}
                            >
                              {isDone ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                              ) : (
                                <Clock className="h-3 w-3 shrink-0" />
                              )}
                              <span>
                                {JOB_STATUS_LABELS[isDone ? 'selesai' : 'proses']}
                              </span>
                            </div>
                            <br />
                            <div
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${
                                isPaid
                                  ? 'border-blue-500/40 bg-blue-950/50 text-blue-300'
                                  : 'border-slate-700 bg-slate-800/70 text-slate-300'
                              } print:border-slate-300 print:bg-white print:text-slate-800`}
                            >
                              <Wallet className="h-3 w-3 shrink-0" />
                              <span>{PAYMENT_STATUS_LABELS[log.paymentStatus]}</span>
                            </div>
                          </td>

                          {canEdit && (
                            <td className="py-3 px-3 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void onToggleLogPayment(log)}
                                  className="px-2 py-1 rounded border border-slate-700 bg-slate-800 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                                  title={
                                    isPaid
                                      ? 'Tandai Belum Bayar'
                                      : 'Tandai Lunas'
                                  }
                                >
                                  {isPaid ? 'Batal Lunas' : 'Lunas'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditLog(log)}
                                  className="p-1.5 rounded border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                                  title="Edit log"
                                  aria-label={`Edit pekerjaan ${displayWorkerName}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteLog(log)}
                                  className="p-1.5 rounded border border-red-900/60 bg-red-950/40 text-red-400 hover:bg-red-950/80"
                                  title="Hapus log"
                                  aria-label={`Hapus pekerjaan ${displayWorkerName}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 2: WORKERS MASTER LIST */}
      {subTab === 'workers' && (
        <section className="space-y-4">
          <div className="no-print flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-lg p-3.5">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau bagian pekerja..."
                className="w-full h-9 pl-8 pr-3 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden print:bg-white print:border-slate-300">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 border-b border-slate-800 text-[11px] font-semibold text-slate-400 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                    <th className="py-3 px-4">Nama Pekerja</th>
                    <th className="py-3 px-4">Bagian / Keahlian</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Tarif Default / pcs</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Log Kerja</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total Setor (pcs)</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Akumulasi Upah</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Catatan</th>
                    {canEdit && (
                      <th className="py-3 px-4 text-right whitespace-nowrap no-print">Aksi</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 print:divide-slate-200">
                  {filteredWorkers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canEdit ? 9 : 8}
                        className="py-10 px-4 text-center text-slate-400"
                      >
                        {workers.length === 0
                          ? canEdit
                            ? 'Belum ada data pekerja borongan. Klik "Tambah Pekerja" untuk menambahkan.'
                            : 'Belum ada data pekerja borongan yang diinput admin.'
                          : 'Tidak ada pekerja yang cocok dengan pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    filteredWorkers.map((w) => {
                      const stats = workerTotalsAllTime.get(w.workerId) || {
                        count: 0,
                        qtyOut: 0,
                        totalPayable: 0,
                      };
                      const active = w.status === 'aktif';
                      return (
                        <tr key={w.workerId} className="hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-semibold text-white print:text-slate-900">
                            {w.name}
                          </td>
                          <td className="py-3 px-4 text-slate-300 print:text-slate-700">
                            {w.role || '-'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100 print:text-slate-900 whitespace-nowrap">
                            {formatRupiah(w.defaultRate)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300 print:text-slate-800">
                            {formatNumber(stats.count)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-300 print:text-slate-900">
                            {formatNumber(stats.qtyOut)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white print:text-slate-900 whitespace-nowrap">
                            {formatRupiah(stats.totalPayable)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-medium ${
                                active
                                  ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-400'
                                  : 'border-slate-700 bg-slate-800 text-slate-400'
                              }`}
                            >
                              {WORKER_STATUS_LABELS[active ? 'aktif' : 'nonaktif']}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 max-w-[200px] truncate">
                            {w.note || '-'}
                          </td>
                          {canEdit && (
                            <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openEditWorker(w)}
                                  className="p-1.5 rounded border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                                  title="Edit pekerja"
                                  aria-label={`Edit pekerja ${w.name}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteWorker(w)}
                                  className="p-1.5 rounded border border-red-900/60 bg-red-950/40 text-red-400 hover:bg-red-950/80"
                                  title="Hapus pekerja"
                                  aria-label={`Hapus pekerja ${w.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SUB-TAB 3: PAYROLL / WAGE RECAP PER WORKER */}
      {subTab === 'recap' && (
        <section className="space-y-4">
          <div className="no-print flex flex-wrap items-end gap-3 bg-slate-900 border border-slate-800 rounded-lg p-3.5">
            <div>
              <label htmlFor="recap-from" className="block text-[11px] text-slate-400 mb-1">
                Dari Tanggal
              </label>
              <input
                id="recap-from"
                type="date"
                value={recapFrom}
                onChange={(e) => setRecapFrom(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono"
              />
            </div>
            <div>
              <label htmlFor="recap-to" className="block text-[11px] text-slate-400 mb-1">
                Sampai Tanggal
              </label>
              <input
                id="recap-to"
                type="date"
                value={recapTo}
                onChange={(e) => setRecapTo(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono"
              />
            </div>
            {(recapFrom || recapTo) && (
              <button
                type="button"
                onClick={() => {
                  setRecapFrom('');
                  setRecapTo('');
                }}
                className="h-9 px-3 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700"
              >
                Reset Filter Tanggal
              </button>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden print:bg-white print:border-slate-300">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 border-b border-slate-800 text-[11px] font-semibold text-slate-400 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                    <th className="py-3 px-4">Nama Pekerja</th>
                    <th className="py-3 px-4">Bagian</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Jumlah Log</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Qty In</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Qty Out</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Sisa</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total Upah</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Sudah Dibayar</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Belum Dibayar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 print:divide-slate-200">
                  {recapRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-4 text-center text-slate-400">
                        Belum ada data rekap upah pada rentang tanggal yang dipilih.
                      </td>
                    </tr>
                  ) : (
                    recapRows.map((row) => (
                      <tr key={row.workerId} className="hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-semibold text-white print:text-slate-900">
                          {row.workerName}
                        </td>
                        <td className="py-3 px-4 text-slate-300 print:text-slate-700">
                          {row.role}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                          {formatNumber(row.logCount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-300 print:text-slate-900">
                          {formatNumber(row.qtyIn)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-300 print:text-slate-900">
                          {formatNumber(row.qtyOut)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 print:text-slate-900">
                          {formatNumber(row.remaining)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white print:text-slate-900 whitespace-nowrap">
                          {formatRupiah(row.totalPayable)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400 print:text-slate-800 whitespace-nowrap">
                          {formatRupiah(row.paid)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 print:text-slate-900 font-medium whitespace-nowrap">
                          {formatRupiah(row.unpaid)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {recapRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-950 border-t-2 border-slate-700 font-semibold text-white print:bg-slate-100 print:text-slate-900 print:border-slate-400">
                      <td className="py-3 px-4" colSpan={2}>
                        TOTAL KESELURUHAN
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(recapGrandTotal.logCount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-300 print:text-slate-900">
                        {formatNumber(recapGrandTotal.qtyIn)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-300 print:text-slate-900">
                        {formatNumber(recapGrandTotal.qtyOut)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 print:text-slate-900">
                        {formatNumber(recapGrandTotal.remaining)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatRupiah(recapGrandTotal.totalPayable)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400 print:text-slate-800 whitespace-nowrap">
                        {formatRupiah(recapGrandTotal.paid)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 print:text-slate-900 whitespace-nowrap">
                        {formatRupiah(recapGrandTotal.unpaid)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Admin Modals */}
      <WorkerFormModal
        open={workerModalOpen}
        editingWorker={editingWorker}
        isSaving={isSaving}
        onSave={async (input) => {
          if (editingWorker) {
            return onEditWorker(editingWorker.workerId, input);
          }
          return onAddWorker(input);
        }}
        onClose={() => {
          setWorkerModalOpen(false);
          setEditingWorker(null);
        }}
      />

      <LogFormModal
        open={logModalOpen}
        workers={workers}
        editingLog={editingLog}
        isSaving={isSaving}
        onSave={async (input) => {
          if (editingLog) {
            return onEditLog(editingLog.logId, input);
          }
          return onAddLog(input);
        }}
        onClose={() => {
          setLogModalOpen(false);
          setEditingLog(null);
        }}
      />

      <ConfirmModal
        open={pendingDeleteWorker !== null}
        title="Hapus Data Pekerja?"
        description={
          pendingDeleteWorker
            ? `Pekerja "${pendingDeleteWorker.name}" akan dihapus dari daftar aktif. Riwayat log pekerjaan yang sudah ada tetap tersimpan.`
            : ''
        }
        confirmLabel="Ya, Hapus Pekerja"
        danger
        onConfirm={() => {
          if (pendingDeleteWorker && canEdit) {
            void onDeleteWorker(pendingDeleteWorker);
          }
          setPendingDeleteWorker(null);
        }}
        onCancel={() => setPendingDeleteWorker(null)}
      />

      <ConfirmModal
        open={pendingDeleteLog !== null}
        title="Hapus Log Pekerjaan?"
        description={
          pendingDeleteLog
            ? `Log pekerjaan "${pendingDeleteLog.jobType}" atas nama "${pendingDeleteLog.workerName}" akan dihapus dari daftar.`
            : ''
        }
        confirmLabel="Ya, Hapus Log"
        danger
        onConfirm={() => {
          if (pendingDeleteLog && canEdit) {
            void onDeleteLog(pendingDeleteLog);
          }
          setPendingDeleteLog(null);
        }}
        onCancel={() => setPendingDeleteLog(null)}
      />
    </div>
  );
};
