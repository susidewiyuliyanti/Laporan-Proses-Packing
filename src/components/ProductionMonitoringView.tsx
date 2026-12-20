import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Circle,
  Layers,
  Scissors,
  Stamp,
  Shirt,
  ShieldCheck,
  ClipboardCheck,
  PackageCheck,
  RefreshCw,
  KeyRound,
  Lock,
} from 'lucide-react';
import {
  PRODUCTION_STAGES,
  PRODUCTION_STATUS_LABELS,
  ProductionStageId,
  ProductionStagesMap,
  ProductionStageState,
  ProductionStatus,
  getStageProgressPct,
} from '../data/productionStages';
import { formatNumber } from '../utils/aggregation';

interface ProductionMonitoringViewProps {
  stages: ProductionStagesMap;
  canEdit: boolean;
  savingStageId: ProductionStageId | null;
  packedQtyTotal: number;
  packedRecordsTotal: number;
  totalRecordsCount: number;
  onUpdateStage: (
    stageId: ProductionStageId,
    patch: Partial<ProductionStageState>,
    immediate?: boolean
  ) => void;
  onSetStageStatus: (stageId: ProductionStageId, status: ProductionStatus) => void;
  onRequestUnlock: () => void;
}

const STAGE_ICONS: Record<ProductionStageId, React.ReactNode> = {
  persiapan_bahan: <Layers className="h-4 w-4 shrink-0" />,
  cutting: <Scissors className="h-4 w-4 shrink-0" />,
  sablon_bordir: <Stamp className="h-4 w-4 shrink-0" />,
  jahit: <Shirt className="h-4 w-4 shrink-0" />,
  obras: <ShieldCheck className="h-4 w-4 shrink-0" />,
  finishing_qc: <ClipboardCheck className="h-4 w-4 shrink-0" />,
  pengemasan: <PackageCheck className="h-4 w-4 shrink-0" />,
};

function formatDateId(value: string): string {
  if (!value) return '-';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatUpdatedAtId(iso: string): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusAccent(status: ProductionStatus) {
  if (status === 'selesai') {
    return {
      text: 'text-emerald-400',
      border: 'border-emerald-500/40',
      bg: 'bg-emerald-950/50',
      bar: 'bg-emerald-500',
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />,
    };
  }
  if (status === 'proses') {
    return {
      text: 'text-amber-400',
      border: 'border-amber-500/40',
      bg: 'bg-amber-950/40',
      bar: 'bg-amber-500',
      icon: <Clock className="h-4 w-4 text-amber-400 shrink-0" />,
    };
  }
  return {
    text: 'text-slate-400',
    border: 'border-slate-700',
    bg: 'bg-slate-800/60',
    bar: 'bg-slate-600',
    icon: <Circle className="h-4 w-4 text-slate-500 shrink-0" />,
  };
}

export const ProductionMonitoringView: React.FC<ProductionMonitoringViewProps> = ({
  stages,
  canEdit,
  savingStageId,
  packedQtyTotal,
  packedRecordsTotal,
  totalRecordsCount,
  onUpdateStage,
  onSetStageStatus,
  onRequestUnlock,
}) => {
  const summary = useMemo(() => {
    let doneCount = 0;
    let activeCount = 0;
    let pendingCount = 0;
    let pctSum = 0;

    for (const def of PRODUCTION_STAGES) {
      const state = stages[def.id];
      if (state.status === 'selesai') doneCount += 1;
      else if (state.status === 'proses') activeCount += 1;
      else pendingCount += 1;
      pctSum += getStageProgressPct(state);
    }

    const overallPct = Math.round(pctSum / PRODUCTION_STAGES.length);
    return {
      doneCount,
      activeCount,
      pendingCount,
      overallPct,
      packingTarget: stages.pengemasan.targetQty,
    };
  }, [stages]);

  const scrollToStage = (stageId: ProductionStageId) => {
    const el = document.getElementById(`stage-card-${stageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSyncFromChecklist = () => {
    if (!canEdit) return;
    const currentTarget = stages.pengemasan.targetQty;
    const nextQty = Math.max(0, Math.min(100000, packedQtyTotal));
    const nextStatus: ProductionStatus =
      nextQty <= 0 ? 'belum' : nextQty >= currentTarget ? 'selesai' : 'proses';

    onUpdateStage(
      'pengemasan',
      {
        completedQty: nextQty,
        status: nextStatus,
      },
      true
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section aria-label="Ringkasan Monitoring Proses Produksi">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 bg-slate-900 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-800 print:border-slate-300 print:bg-white">
          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Progres Keseluruhan
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {summary.overallPct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 print:bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${summary.overallPct}%` }}
              />
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Tahap Selesai
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {summary.doneCount}
              </span>
              <span className="text-sm text-slate-400 print:text-slate-600 font-mono tabular-nums">
                / {PRODUCTION_STAGES.length} tahap
              </span>
            </div>
            <div className="mt-2 text-xs text-emerald-400 print:text-emerald-700 font-medium tabular-nums">
              {Math.round((summary.doneCount / PRODUCTION_STAGES.length) * 100)}% alur tuntas
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Sedang Berjalan
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {summary.activeCount}
              </span>
              <span className="text-sm text-slate-400 print:text-slate-600 font-mono tabular-nums">
                tahap proses
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-400 print:text-slate-600 tabular-nums">
              {summary.pendingCount} tahap belum mulai
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <div className="text-xs font-medium text-slate-400 print:text-slate-600 truncate">
              Target Total Produksi
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-white print:text-slate-900 font-mono tabular-nums">
                {formatNumber(summary.packingTarget)}
              </span>
              <span className="text-sm text-slate-400 print:text-slate-600">pcs</span>
            </div>
            <div className="mt-2 text-xs text-blue-400 print:text-blue-700 tabular-nums">
              Terpacking di ceklis: {formatNumber(packedQtyTotal)} pcs
            </div>
          </div>
        </div>
      </section>

      {/* Access mode notice for read-only visitors */}
      {!canEdit && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Lock className="h-4 w-4 text-slate-400 shrink-0" />
            <span>
              Mode lihat saja. Perubahan progres proses produksi hanya dapat diinput oleh admin menggunakan kode akses rahasia.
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

      {/* 7-Step Horizontal Pipeline Stepper */}
      <section
        aria-label="Alur Tahapan Produksi"
        className="bg-slate-900 border border-slate-800 rounded-lg p-4 print:bg-white print:border-slate-300"
      >
        <div className="text-xs font-semibold text-slate-300 print:text-slate-800 mb-3">
          Alur Proses Produksi (7 Tahapan)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {PRODUCTION_STAGES.map((def) => {
            const state = stages[def.id];
            const pct = getStageProgressPct(state);
            const accent = getStatusAccent(state.status);
            return (
              <button
                key={def.id}
                type="button"
                onClick={() => scrollToStage(def.id)}
                className={`text-left p-3 rounded-md border ${accent.border} ${accent.bg} hover:bg-slate-800/80 transition-colors print:bg-slate-50 print:border-slate-300`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 print:text-slate-600">
                    0{def.order}
                  </span>
                  {accent.icon}
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-white print:text-slate-900">
                  <span className="text-slate-300 print:text-slate-700">
                    {STAGE_ICONS[def.id]}
                  </span>
                  <span className="truncate">{def.shortLabel}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className={accent.text}>{PRODUCTION_STATUS_LABELS[state.status]}</span>
                  <span className="text-slate-200 print:text-slate-800">{pct}%</span>
                </div>
                <div className="mt-1.5 h-1 w-full rounded-full bg-slate-800 print:bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full ${accent.bar} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Stage Detail Cards */}
      <section aria-label="Detail Setiap Tahap Produksi" className="space-y-4">
        {PRODUCTION_STAGES.map((def) => {
          const state = stages[def.id];
          const pct = getStageProgressPct(state);
          const accent = getStatusAccent(state.status);
          const isSaving = savingStageId === def.id;
          const updatedLabel = formatUpdatedAtId(state.updatedAt);

          return (
            <article
              key={def.id}
              id={`stage-card-${def.id}`}
              className="bg-slate-900 border border-slate-800 rounded-lg p-4 sm:p-5 print:bg-white print:border-slate-300 print:break-inside-avoid"
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800 print:border-slate-200">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-md bg-slate-800 border border-slate-700 text-blue-400 flex items-center justify-center shrink-0 print:bg-slate-100 print:border-slate-300 print:text-slate-800">
                    {STAGE_ICONS[def.id]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono tabular-nums text-slate-400 print:text-slate-600">
                        Tahap {def.order}/7
                      </span>
                      <h2 className="text-sm sm:text-base font-bold text-white print:text-slate-900">
                        {def.label}
                      </h2>
                    </div>
                    <p className="text-xs text-slate-400 print:text-slate-600 mt-0.5">
                      {def.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {isSaving && (
                    <span className="no-print text-[11px] text-slate-400">
                      Menyimpan...
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${accent.border} ${accent.bg} ${accent.text} print:border-slate-300 print:bg-slate-100 print:text-slate-800`}
                  >
                    {accent.icon}
                    <span>{PRODUCTION_STATUS_LABELS[state.status]}</span>
                  </span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-white print:text-slate-900 min-w-[3.25rem] text-right">
                    {pct}%
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-400 print:text-slate-600">
                    Realisasi Kuantitas
                  </span>
                  <span className="font-mono tabular-nums text-slate-200 print:text-slate-900 font-medium">
                    {formatNumber(state.completedQty)} / {formatNumber(state.targetQty)} pcs
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 print:bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full ${accent.bar} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Body: Admin Edit Form vs Read-Only Display */}
              {canEdit ? (
                <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor={`status-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Status Tahap
                      </label>
                      <select
                        id={`status-${def.id}`}
                        value={state.status}
                        onChange={(e) =>
                          onSetStageStatus(def.id, e.target.value as ProductionStatus)
                        }
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      >
                        <option value="belum">Belum Mulai</option>
                        <option value="proses">Sedang Proses</option>
                        <option value="selesai">Selesai</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor={`completed-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Selesai (pcs)
                      </label>
                      <input
                        id={`completed-${def.id}`}
                        type="number"
                        min={0}
                        max={100000}
                        value={state.completedQty}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          const val = Number.isNaN(raw)
                            ? 0
                            : Math.max(0, Math.min(100000, raw));
                          const nextStatus: ProductionStatus =
                            val <= 0
                              ? 'belum'
                              : val >= state.targetQty
                              ? 'selesai'
                              : 'proses';
                          onUpdateStage(def.id, {
                            completedQty: val,
                            status: nextStatus,
                          });
                        }}
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`target-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Target (pcs)
                      </label>
                      <input
                        id={`target-${def.id}`}
                        type="number"
                        min={1}
                        max={100000}
                        value={state.targetQty}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          const val = Number.isNaN(raw)
                            ? 1
                            : Math.max(1, Math.min(100000, raw));
                          onUpdateStage(def.id, { targetQty: val });
                        }}
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`pic-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        PIC / Penanggung Jawab
                      </label>
                      <input
                        id={`pic-${def.id}`}
                        type="text"
                        maxLength={120}
                        placeholder="Nama petugas / tim konveksi"
                        value={state.pic}
                        onChange={(e) =>
                          onUpdateStage(def.id, { pic: e.target.value })
                        }
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`start-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Tanggal Mulai
                      </label>
                      <input
                        id={`start-${def.id}`}
                        type="date"
                        value={state.startDate}
                        onChange={(e) =>
                          onUpdateStage(def.id, { startDate: e.target.value })
                        }
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`end-${def.id}`}
                        className="block text-[11px] font-medium text-slate-400 mb-1"
                      >
                        Target Selesai
                      </label>
                      <input
                        id={`end-${def.id}`}
                        type="date"
                        value={state.targetDate}
                        onChange={(e) =>
                          onUpdateStage(def.id, { targetDate: e.target.value })
                        }
                        className="w-full h-9 px-2.5 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`note-${def.id}`}
                      className="block text-[11px] font-medium text-slate-400 mb-1"
                    >
                      Catatan / Kendala
                    </label>
                    <textarea
                      id={`note-${def.id}`}
                      rows={2}
                      maxLength={500}
                      placeholder="Tambahkan catatan progres, kendala bahan, atau jadwal serah terima antar tim..."
                      value={state.note}
                      onChange={(e) =>
                        onUpdateStage(def.id, { note: e.target.value })
                      }
                      className="w-full px-2.5 py-2 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 resize-y"
                    />
                  </div>

                  <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="text-[11px] text-slate-500">
                      {updatedLabel ? `Terakhir diperbarui: ${updatedLabel}` : 'Belum ada pembaruan tersimpan'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {def.id === 'pengemasan' && (
                        <button
                          type="button"
                          onClick={handleSyncFromChecklist}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-300 bg-blue-950/60 border border-blue-500/40 rounded-md hover:bg-blue-900/60 transition-colors whitespace-nowrap"
                          title={`Ambil total terpacking (${formatNumber(packedRecordsTotal)}/${formatNumber(totalRecordsCount)} baris item terceklis)`}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>
                            Sinkronkan dari Ceklis Packing ({formatNumber(packedQtyTotal)} pcs)
                          </span>
                        </button>
                      )}

                      {state.status !== 'selesai' ? (
                        <button
                          type="button"
                          onClick={() => onSetStageStatus(def.id, 'selesai')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-md hover:bg-emerald-500 transition-colors whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Tandai Selesai</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetStageStatus(def.id, 'proses')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap"
                        >
                          <span>Kembalikan ke Proses</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-4 pt-4 border-t border-slate-800/80 print:border-slate-200 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        PIC / Penanggung Jawab
                      </div>
                      <div className="mt-0.5 text-slate-200 print:text-slate-900 font-medium">
                        {state.pic || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        Jadwal Pelaksanaan
                      </div>
                      <div className="mt-0.5 text-slate-200 print:text-slate-900 font-mono tabular-nums">
                        {state.startDate || state.targetDate
                          ? `${formatDateId(state.startDate)} — ${formatDateId(state.targetDate)}`
                          : '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 print:text-slate-600">
                        Sisa Pekerjaan
                      </div>
                      <div className="mt-0.5 text-slate-200 print:text-slate-900 font-mono tabular-nums">
                        {formatNumber(Math.max(0, state.targetQty - state.completedQty))} pcs
                      </div>
                    </div>
                  </div>

                  {state.note && (
                    <div className="bg-slate-950/70 border border-slate-800 rounded-md px-3 py-2 text-xs text-slate-300 print:bg-slate-50 print:border-slate-200 print:text-slate-800 whitespace-pre-wrap">
                      {state.note}
                    </div>
                  )}

                  {updatedLabel && (
                    <div className="text-[11px] text-slate-500 print:text-slate-500">
                      Terakhir diperbarui: {updatedLabel}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
};
