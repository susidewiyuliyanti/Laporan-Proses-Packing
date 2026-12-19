import React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
} from 'lucide-react';
import { Gender, SIZE_ORDER, SizeCode } from '../data/uniformData';
import { SchoolDeliveryMeta, SchoolGroup } from '../types/delivery';
import { formatNumber, getSchoolCheckSummary } from '../utils/aggregation';
import { ChecklistCheckbox } from './ChecklistCheckbox';

interface PolybagCardProps {
  school: SchoolGroup;
  checkedIds: Record<string, boolean>;
  meta?: SchoolDeliveryMeta;
  isExpanded: boolean;
  canEdit: boolean;
  onToggleExpand: (schoolId: string) => void;
  onToggleSchool: (school: SchoolGroup, forceChecked?: boolean) => void;
  onToggleRecord: (recordId: string) => void;
  onToggleSizeGroup: (
    school: SchoolGroup,
    gender: Gender,
    size: SizeCode
  ) => void;
  onUpdateSchoolMeta: (
    schoolId: string,
    patch: Partial<SchoolDeliveryMeta>
  ) => void;
}

export const PolybagCard: React.FC<PolybagCardProps> = ({
  school,
  checkedIds,
  meta,
  isExpanded,
  canEdit,
  onToggleExpand,
  onToggleSchool,
  onToggleRecord,
  onToggleSizeGroup,
  onUpdateSchoolMeta,
}) => {
  const sum = getSchoolCheckSummary(school, checkedIds);

  const maleSizes = SIZE_ORDER.filter((sz) => school.maleBySize[sz] > 0);
  const femaleSizes = SIZE_ORDER.filter((sz) => school.femaleBySize[sz] > 0);
  const bufferSizes = SIZE_ORDER.filter((sz) => school.bufferBySize[sz] > 0);

  const getSizeGroupStatus = (gender: Gender, size: SizeCode) => {
    const matching = school.records.filter(
      (r) => r.jenisKelamin === gender && r.ukuran === size
    );
    const checkedCount = matching.filter((r) => checkedIds[r.id]).length;
    return {
      allChecked: matching.length > 0 && checkedCount === matching.length,
      partial: checkedCount > 0 && checkedCount < matching.length,
    };
  };

  return (
    <article
      className={`rounded-lg overflow-hidden border transition-colors flex flex-col bg-slate-900 print-break-inside-avoid print:bg-white print:text-slate-900 print:border-slate-800 ${
        sum.status === 'done'
          ? 'border-emerald-500/70 ring-1 ring-emerald-500/25'
          : sum.status === 'partial'
          ? 'border-amber-500/60 ring-1 ring-amber-500/20'
          : 'border-slate-700/90'
      }`}
    >
      {/* Top Navy Banner */}
      <div className="bg-[#0f2952] print:bg-[#163460] border-b border-blue-800/70 px-4 py-2.5 flex items-center justify-between gap-2">
        <h3 className="text-xs sm:text-[13px] font-bold tracking-wide text-white uppercase">
          LABEL POLYBAG #{school.polybagNumber} — KEC.{' '}
          {school.kecamatan.toUpperCase()}
        </h3>

        <div className="shrink-0 no-print">
          {sum.status === 'done' ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Siap Kirim</span>
            </span>
          ) : sum.status === 'partial' ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {sum.checkedCount}/{sum.totalCount}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-200/70">
              <Circle className="h-3.5 w-3.5 shrink-0" />
              <span>Belum</span>
            </span>
          )}
        </div>
      </div>

      {/* School Name & Total Isi Row */}
      <div className="px-4 py-3 flex items-start justify-between gap-4 border-b border-slate-800 print:border-slate-300 bg-slate-900/90 print:bg-white">
        <div className="min-w-0">
          <div className="text-sm font-bold text-white print:text-slate-900 leading-snug">
            SEKOLAH: {school.namaSekolah}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400 print:text-slate-600 flex flex-wrap items-center gap-x-1.5">
            <span>{school.bentukPendidikan}</span>
            <span aria-hidden="true">·</span>
            <span>Desa {school.desa}</span>
            {school.npsn && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">NPSN {school.npsn}</span>
              </>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="text-[11px] font-bold tracking-wide text-slate-300 print:text-slate-700 uppercase">
            TOTAL ISI:
          </div>
          <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-white print:text-slate-900">
            {formatNumber(school.totalKirim)} Pcs
          </div>
          {school.totalBuffer > 0 && (
            <div className="text-[10px] font-mono text-blue-400 print:text-blue-700">
              (incl. +{formatNumber(school.totalBuffer)} buffer)
            </div>
          )}
        </div>
      </div>

      {/* 3-Column Label Table */}
      <div className="px-4 pt-3 pb-2 flex-1">
        <div className="border border-slate-700/80 print:border-slate-400 rounded overflow-hidden">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#1b4988] print:bg-[#235494] text-white font-semibold">
                <th className="py-1.5 px-3 text-left w-[34%]">Kategori</th>
                <th className="py-1.5 px-3 text-left w-[38%]">
                  Ukuran (Size)
                </th>
                <th className="py-1.5 px-3 text-right w-[28%]">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 print:divide-slate-300">
              {maleSizes.map((sz) => {
                const qty = school.maleBySize[sz];
                const groupStatus = getSizeGroupStatus('Laki-laki', sz);
                return (
                  <tr
                    key={`L-${sz}`}
                    onClick={() => {
                      if (canEdit) {
                        onToggleSizeGroup(school, 'Laki-laki', sz);
                      }
                    }}
                    className={`${canEdit ? 'cursor-pointer' : 'cursor-default'} transition-colors ${
                      groupStatus.allChecked
                        ? 'bg-emerald-950/35 hover:bg-emerald-950/50 print:bg-white'
                        : 'bg-slate-900/60 hover:bg-slate-800/70 print:bg-white'
                    }`}
                  >
                    <td className="py-1.5 px-3 text-slate-200 print:text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className="no-print inline-flex"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ChecklistCheckbox
                            size="sm"
                            disabled={!canEdit}
                            checked={groupStatus.allChecked}
                            indeterminate={groupStatus.partial}
                            onChange={() =>
                              onToggleSizeGroup(school, 'Laki-laki', sz)
                            }
                            ariaLabel={`Ceklis Laki-laki Size ${sz} ${school.namaSekolah}`}
                          />
                        </span>
                        <span>Laki-laki</span>
                      </div>
                    </td>
                    <td className="py-1.5 px-3 font-semibold text-white print:text-slate-900">
                      Size {sz}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums text-white print:text-slate-900">
                      {formatNumber(qty)} Pcs
                    </td>
                  </tr>
                );
              })}

              {femaleSizes.map((sz) => {
                const qty = school.femaleBySize[sz];
                const groupStatus = getSizeGroupStatus('Perempuan', sz);
                return (
                  <tr
                    key={`P-${sz}`}
                    onClick={() => {
                      if (canEdit) {
                        onToggleSizeGroup(school, 'Perempuan', sz);
                      }
                    }}
                    className={`${canEdit ? 'cursor-pointer' : 'cursor-default'} transition-colors ${
                      groupStatus.allChecked
                        ? 'bg-emerald-950/35 hover:bg-emerald-950/50 print:bg-[#fef7e0]'
                        : 'bg-amber-950/20 hover:bg-amber-950/35 print:bg-[#fef7e0]'
                    }`}
                  >
                    <td className="py-1.5 px-3 text-amber-100 print:text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className="no-print inline-flex"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ChecklistCheckbox
                            size="sm"
                            disabled={!canEdit}
                            checked={groupStatus.allChecked}
                            indeterminate={groupStatus.partial}
                            onChange={() =>
                              onToggleSizeGroup(school, 'Perempuan', sz)
                            }
                            ariaLabel={`Ceklis Perempuan P - Size ${sz} ${school.namaSekolah}`}
                          />
                        </span>
                        <span>Perempuan</span>
                      </div>
                    </td>
                    <td className="py-1.5 px-3 font-semibold text-amber-100 print:text-slate-900">
                      P - Size {sz}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums text-amber-100 print:text-slate-900">
                      {formatNumber(qty)} Pcs
                    </td>
                  </tr>
                );
              })}

              {bufferSizes.map((sz) => {
                const bufQty = school.bufferBySize[sz];
                return (
                  <tr
                    key={`BUF-${sz}`}
                    className="bg-blue-950/35 print:bg-blue-50"
                  >
                    <td className="py-1.5 px-3 text-blue-300 print:text-blue-900 font-medium">
                      Buffer / Cadangan
                    </td>
                    <td className="py-1.5 px-3 font-semibold text-blue-200 print:text-blue-900">
                      Size {sz}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-bold tabular-nums text-blue-300 print:text-blue-900">
                      +{formatNumber(bufQty)} Pcs
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-700 print:border-slate-400 bg-blue-950/60 print:bg-[#dce6f5] font-bold text-white print:text-slate-900">
                <td colSpan={2} className="py-2 px-3 tracking-wide">
                  TOTAL POLYBAG
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-blue-300 print:text-slate-900">
                  {formatNumber(school.totalKirim)} Pcs
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Bottom Verification Strip (mirrors [ ] Sesuai Verifikasi | Petugas: ___ | Tgl: ___ ) */}
      <div className="px-4 py-2.5 bg-slate-950/60 print:bg-white border-t border-slate-800 print:border-slate-300 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[11px] text-slate-300 print:text-slate-700">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <label
            className={`inline-flex items-center gap-1.5 select-none font-medium text-slate-200 print:text-slate-900 ${
              canEdit ? 'cursor-pointer' : 'cursor-default'
            }`}
          >
            <ChecklistCheckbox
              size="sm"
              disabled={!canEdit}
              checked={sum.status === 'done'}
              indeterminate={sum.status === 'partial'}
              onChange={() => onToggleSchool(school)}
              ariaLabel={`Sesuai verifikasi ${school.namaSekolah}`}
            />
            <span>Sesuai Verifikasi</span>
          </label>

          <span className="text-slate-600 print:text-slate-400" aria-hidden="true">
            |
          </span>

          <div className="inline-flex items-center gap-1">
            <span className="text-slate-400 print:text-slate-600">Petugas:</span>
            <input
              type="text"
              disabled={!canEdit}
              value={meta?.penerima || ''}
              onChange={(e) =>
                onUpdateSchoolMeta(school.schoolId, {
                  penerima: e.target.value,
                })
              }
              placeholder="_________"
              aria-label={`Petugas packing ${school.namaSekolah}`}
              className="w-24 sm:w-28 bg-transparent border-b border-slate-700 focus:border-blue-400 focus:outline-none text-slate-100 print:text-slate-900 placeholder:text-slate-600 px-0.5 py-0.5 text-[11px] disabled:opacity-75 disabled:cursor-not-allowed"
            />
          </div>

          <span className="text-slate-600 print:text-slate-400" aria-hidden="true">
            |
          </span>

          <div className="inline-flex items-center gap-1">
            <span className="text-slate-400 print:text-slate-600">Tgl:</span>
            <input
              type="date"
              disabled={!canEdit}
              value={meta?.tanggal || ''}
              onChange={(e) =>
                onUpdateSchoolMeta(school.schoolId, {
                  tanggal: e.target.value,
                })
              }
              aria-label={`Tanggal verifikasi ${school.namaSekolah}`}
              className="bg-transparent border-b border-slate-700 focus:border-blue-400 focus:outline-none text-slate-100 print:text-slate-900 px-0.5 py-0.5 text-[11px] font-mono disabled:opacity-75 disabled:cursor-not-allowed"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleExpand(school.schoolId)}
          className="no-print inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded transition-colors shrink-0"
        >
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
          <span>Rincian ({school.records.length})</span>
        </button>
      </div>

      {/* Optional Expandable Detail Drawer for Per-Kelompok & Notes */}
      {isExpanded && (
        <div className="no-print border-t border-slate-800 bg-slate-950/80 px-4 py-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200">
              Ceklis Per Kelompok ({school.kelompokList.join(', ')})
            </span>
            {canEdit && (
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => onToggleSchool(school, true)}
                  className="text-blue-400 hover:underline font-medium"
                >
                  Ceklis Semua
                </button>
                <span className="text-slate-600" aria-hidden="true">
                  |
                </span>
                <button
                  type="button"
                  onClick={() => onToggleSchool(school, false)}
                  className="text-slate-400 hover:text-slate-200 hover:underline"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </div>

          <div className="border border-slate-800 rounded overflow-hidden max-h-56 overflow-y-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-1.5 pl-2.5 pr-1.5 w-8 text-center">Cek</th>
                  <th className="py-1.5 px-2 text-left">Kelompok</th>
                  <th className="py-1.5 px-2 text-left">Gender</th>
                  <th className="py-1.5 px-2 text-center font-mono">Size</th>
                  <th className="py-1.5 px-2 text-right font-mono">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {school.records.map((rec) => {
                  const isChecked = !!checkedIds[rec.id];
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => {
                        if (canEdit) {
                          onToggleRecord(rec.id);
                        }
                      }}
                      className={`${canEdit ? 'cursor-pointer' : 'cursor-default'} transition-colors ${
                        isChecked
                          ? 'bg-emerald-950/35 hover:bg-emerald-950/55'
                          : 'hover:bg-slate-800/60'
                      }`}
                    >
                      <td
                        className="py-1.5 pl-2.5 pr-1.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ChecklistCheckbox
                          size="sm"
                          disabled={!canEdit}
                          checked={isChecked}
                          onChange={() => onToggleRecord(rec.id)}
                          ariaLabel={`Ceklis ${rec.kelompok} ${rec.jenisKelamin} ${rec.ukuran}`}
                        />
                      </td>
                      <td className="py-1.5 px-2 text-slate-200 font-medium">
                        {rec.kelompok}
                      </td>
                      <td className="py-1.5 px-2 text-slate-300">
                        {rec.jenisKelamin}
                      </td>
                      <td className="py-1.5 px-2 text-center font-mono font-semibold text-white">
                        {rec.ukuran}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono tabular-nums text-white">
                        {formatNumber(rec.jumlah)}
                        {rec.buffer > 0 ? (
                          <span className="text-blue-400"> +{rec.buffer}</span>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Catatan Packing
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={meta?.catatan || ''}
              onChange={(e) =>
                onUpdateSchoolMeta(school.schoolId, {
                  catatan: e.target.value,
                })
              }
              placeholder="Contoh: Sudah masuk polybag & ditempel label..."
              className="w-full h-8 px-2.5 text-xs bg-slate-900 border border-slate-700 rounded text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-70 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      )}
    </article>
  );
};
