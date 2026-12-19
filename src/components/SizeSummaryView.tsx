import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  KECAMATAN_LIST,
  Kecamatan,
  SIZE_ORDER,
  SizeCode,
  UniformRecord,
} from '../data/uniformData';
import { KECAMATAN_RECAP_DATA } from '../data/kecamatanRecap';
import { exportKecamatanRecapToCsv, formatNumber } from '../utils/aggregation';

interface SizeSummaryViewProps {
  records: UniformRecord[];
  checkedIds: Record<string, boolean>;
  selectedKecamatan: Kecamatan;
  onSelectKecamatan: (kec: Kecamatan) => void;
}

interface SizeAgg {
  laki: number;
  perempuan: number;
  buffer: number;
  total: number;
  checkedQty: number;
}

function aggregateBySize(
  list: UniformRecord[],
  checkedIds: Record<string, boolean>
): Record<SizeCode, SizeAgg> {
  const map: Record<SizeCode, SizeAgg> = {
    S: { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 },
    M: { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 },
    L: { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 },
    XL: { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 },
    XXL: { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 },
  };

  for (const r of list) {
    const bucket = map[r.ukuran];
    if (r.jenisKelamin === 'Laki-laki') bucket.laki += r.jumlah;
    else bucket.perempuan += r.jumlah;
    bucket.buffer += r.buffer;
    bucket.total += r.jumlah + r.buffer;
    if (checkedIds[r.id]) {
      bucket.checkedQty += r.jumlah + r.buffer;
    }
  }
  return map;
}

export const SizeSummaryView: React.FC<SizeSummaryViewProps> = ({
  records,
  checkedIds,
  selectedKecamatan,
  onSelectKecamatan,
}) => {
  const nonZeroKecamatan = useMemo(
    () => KECAMATAN_RECAP_DATA.filter((row) => row.total > 0),
    []
  );

  const recapTotals = useMemo(() => {
    const acc = {
      male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 } as Record<SizeCode, number>,
      female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 } as Record<SizeCode, number>,
      maleTotal: 0,
      femaleTotal: 0,
      total: 0,
    };

    for (const row of nonZeroKecamatan) {
      for (const sz of SIZE_ORDER) {
        acc.male[sz] += row.male[sz];
        acc.female[sz] += row.female[sz];
      }
      acc.maleTotal += row.maleTotal;
      acc.femaleTotal += row.femaleTotal;
      acc.total += row.total;
    }
    return acc;
  }, [nonZeroKecamatan]);

  const scopedRecords = useMemo(
    () => records.filter((r) => r.kecamatan === selectedKecamatan),
    [records, selectedKecamatan]
  );

  const bySize = useMemo(
    () => aggregateBySize(scopedRecords, checkedIds),
    [scopedRecords, checkedIds]
  );

  const grandTotals = useMemo(() => {
    return SIZE_ORDER.reduce(
      (acc, sz) => {
        const s = bySize[sz];
        acc.laki += s.laki;
        acc.perempuan += s.perempuan;
        acc.buffer += s.buffer;
        acc.total += s.total;
        acc.checkedQty += s.checkedQty;
        return acc;
      },
      { laki: 0, perempuan: 0, buffer: 0, total: 0, checkedQty: 0 }
    );
  }, [bySize]);

  const byKelompok = useMemo(() => {
    const groups = ['TK A', 'TK B', 'KB/TPA/SPS'];
    return groups.map((kelompok) => {
      const list = scopedRecords.filter((r) => r.kelompok === kelompok);
      const sizes: Record<SizeCode, number> = { S: 0, M: 0, L: 0, XL: 0, XXL: 0 };
      let laki = 0;
      let perempuan = 0;
      let buffer = 0;
      let total = 0;
      let checkedQty = 0;

      for (const r of list) {
        sizes[r.ukuran] += r.jumlah;
        if (r.jenisKelamin === 'Laki-laki') laki += r.jumlah;
        else perempuan += r.jumlah;
        buffer += r.buffer;
        total += r.jumlah + r.buffer;
        if (checkedIds[r.id]) checkedQty += r.jumlah + r.buffer;
      }

      return { kelompok, sizes, laki, perempuan, buffer, total, checkedQty };
    });
  }, [scopedRecords, checkedIds]);

  return (
    <div className="space-y-6">
      {/* Table 1: Rekapitulasi Data Kecamatan (Non-Nol) — Gender x Size */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white">
              Rekapitulasi Data Kecamatan ({formatNumber(nonZeroKecamatan.length)} Kecamatan Aktif)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              Total keseluruhan:{' '}
              <span className="font-mono font-semibold text-white">
                {formatNumber(recapTotals.total)} pcs
              </span>{' '}
              (Laki-laki:{' '}
              <span className="font-mono text-blue-300">
                {formatNumber(recapTotals.maleTotal)}
              </span>{' '}
              · Perempuan:{' '}
              <span className="font-mono text-amber-300">
                {formatNumber(recapTotals.femaleTotal)}
              </span>
              )
            </p>
          </div>

          <button
            type="button"
            onClick={() => exportKecamatanRecapToCsv(nonZeroKecamatan)}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV Rekap Kecamatan</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700/80 text-[11px] font-bold uppercase tracking-wider text-white">
                <th
                  rowSpan={2}
                  className="py-2.5 px-4 bg-[#102d56] border-r border-slate-700/80 align-middle min-w-[165px]"
                >
                  Kecamatan
                </th>
                <th
                  colSpan={6}
                  className="py-2 px-3 text-center bg-[#153c73] border-r border-slate-700/80"
                >
                  LAKI-LAKI
                </th>
                <th
                  colSpan={6}
                  className="py-2 px-3 text-center bg-[#4a2618] border-r border-slate-700/80 text-amber-100"
                >
                  PEREMPUAN
                </th>
                <th
                  rowSpan={2}
                  className="py-2.5 px-4 text-right bg-[#102d56] align-middle font-mono"
                >
                  TOTAL
                </th>
              </tr>
              <tr className="border-b border-slate-700/80 text-[11px] font-semibold uppercase tracking-wider">
                {SIZE_ORDER.map((sz) => (
                  <th
                    key={`h-m-${sz}`}
                    className="py-2 px-2.5 text-right font-mono bg-[#184480]/90 text-blue-100 border-r border-slate-800/70"
                  >
                    {sz}
                  </th>
                ))}
                <th className="py-2 px-3 text-right font-mono bg-[#1d4f94] text-white border-r border-slate-700/80">
                  Total
                </th>
                {SIZE_ORDER.map((sz) => (
                  <th
                    key={`h-f-${sz}`}
                    className="py-2 px-2.5 text-right font-mono bg-[#5a2f1e]/90 text-amber-100 border-r border-slate-800/70"
                  >
                    {sz}
                  </th>
                ))}
                <th className="py-2 px-3 text-right font-mono bg-[#6b3824] text-amber-50 border-r border-slate-700/80">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono tabular-nums">
              {nonZeroKecamatan.map((row) => {
                const isSelectedSchoolScope =
                  row.hasSchoolDetail && row.kecamatan === selectedKecamatan;
                return (
                  <tr
                    key={row.kecamatan}
                    onClick={() => {
                      if (
                        row.kecamatan === 'Bengalon' ||
                        row.kecamatan === 'Sangatta Selatan' ||
                        row.kecamatan === 'Sangatta Utara'
                      ) {
                        onSelectKecamatan(row.kecamatan);
                      }
                    }}
                    className={`transition-colors ${
                      row.hasSchoolDetail ? 'cursor-pointer' : ''
                    } ${
                      isSelectedSchoolScope
                        ? 'bg-blue-950/40 hover:bg-blue-950/55'
                        : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-sans font-semibold text-white border-r border-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <span>{row.kecamatan}</span>
                        {isSelectedSchoolScope && (
                          <span className="text-[10px] font-medium text-blue-300">
                            Aktif
                          </span>
                        )}
                      </div>
                    </td>

                    {SIZE_ORDER.map((sz) => {
                      const val = row.male[sz];
                      return (
                        <td
                          key={`${row.kecamatan}-m-${sz}`}
                          className={`py-2.5 px-2.5 text-right border-r border-slate-800/70 ${
                            val > 0 ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {val > 0 ? formatNumber(val) : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold text-blue-200 bg-blue-950/30 border-r border-slate-800">
                      {formatNumber(row.maleTotal)}
                    </td>

                    {SIZE_ORDER.map((sz) => {
                      const val = row.female[sz];
                      return (
                        <td
                          key={`${row.kecamatan}-f-${sz}`}
                          className={`py-2.5 px-2.5 text-right border-r border-slate-800/70 ${
                            val > 0 ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {val > 0 ? formatNumber(val) : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold text-amber-200 bg-amber-950/25 border-r border-slate-800">
                      {formatNumber(row.femaleTotal)}
                    </td>

                    <td className="py-2.5 px-4 text-right font-bold text-white">
                      {formatNumber(row.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-slate-950/80 font-bold text-white font-mono tabular-nums">
                <td className="py-3 px-4 font-sans border-r border-slate-800">
                  TOTAL
                </td>
                {SIZE_ORDER.map((sz) => (
                  <td
                    key={`tot-m-${sz}`}
                    className="py-3 px-2.5 text-right text-blue-200 border-r border-slate-800/70"
                  >
                    {formatNumber(recapTotals.male[sz])}
                  </td>
                ))}
                <td className="py-3 px-3 text-right text-blue-300 bg-blue-950/40 border-r border-slate-800">
                  {formatNumber(recapTotals.maleTotal)}
                </td>
                {SIZE_ORDER.map((sz) => (
                  <td
                    key={`tot-f-${sz}`}
                    className="py-3 px-2.5 text-right text-amber-200 border-r border-slate-800/70"
                  >
                    {formatNumber(recapTotals.female[sz])}
                  </td>
                ))}
                <td className="py-3 px-3 text-right text-amber-300 bg-amber-950/35 border-r border-slate-800">
                  {formatNumber(recapTotals.femaleTotal)}
                </td>
                <td className="py-3 px-4 text-right text-emerald-400">
                  {formatNumber(recapTotals.total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Scope selector for School-Level Breakdown */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <div className="text-sm font-semibold text-white">
            Rincian Ukuran &amp; Kelompok (Data Per Sekolah)
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Pilih kecamatan yang memiliki rincian per sekolah untuk melihat progres packing.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
          {KECAMATAN_LIST.map((kec) => (
            <button
              key={kec}
              type="button"
              onClick={() => onSelectKecamatan(kec)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedKecamatan === kec
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              {`Kec. ${kec}`}
            </button>
          ))}
        </div>
      </div>

      {/* Table 2: Breakdown per Ukuran (S, M, L, XL, XXL) */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Matriks Ukuran Seragam (Kec. {selectedKecamatan})
          </h2>
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            Total {formatNumber(grandTotals.total)} pcs
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Ukuran</th>
                <th className="py-3 px-4 text-right font-mono">Laki-laki</th>
                <th className="py-3 px-4 text-right font-mono">Perempuan</th>
                <th className="py-3 px-4 text-right font-mono">Buffer</th>
                <th className="py-3 px-4 text-right font-mono">Total Packing</th>
                <th className="py-3 px-4 text-right font-mono">Siap Kirim</th>
                <th className="py-3 px-4 text-right font-mono">Belum Packing</th>
                <th className="py-3 px-4 text-right font-mono">Progres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono tabular-nums">
              {SIZE_ORDER.map((sz) => {
                const row = bySize[sz];
                const remaining = row.total - row.checkedQty;
                const pct =
                  row.total > 0
                    ? Math.round((row.checkedQty / row.total) * 100)
                    : 0;
                return (
                  <tr key={sz} className="hover:bg-slate-800/60">
                    <td className="py-3 px-4 font-semibold text-white">
                      Size {sz}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-200">
                      {formatNumber(row.laki)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-200">
                      {formatNumber(row.perempuan)}
                    </td>
                    <td className="py-3 px-4 text-right text-blue-400">
                      {row.buffer > 0 ? `+${formatNumber(row.buffer)}` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-white">
                      {formatNumber(row.total)}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400 font-medium">
                      {formatNumber(row.checkedQty)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-300">
                      {formatNumber(remaining)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-400">
                      {pct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-700 bg-slate-950/70 font-semibold text-white font-mono tabular-nums">
                <td className="py-3 px-4 font-sans">Total Keseluruhan</td>
                <td className="py-3 px-4 text-right">
                  {formatNumber(grandTotals.laki)}
                </td>
                <td className="py-3 px-4 text-right">
                  {formatNumber(grandTotals.perempuan)}
                </td>
                <td className="py-3 px-4 text-right text-blue-400">
                  {grandTotals.buffer > 0
                    ? `+${formatNumber(grandTotals.buffer)}`
                    : '—'}
                </td>
                <td className="py-3 px-4 text-right text-blue-400">
                  {formatNumber(grandTotals.total)}
                </td>
                <td className="py-3 px-4 text-right text-emerald-400">
                  {formatNumber(grandTotals.checkedQty)}
                </td>
                <td className="py-3 px-4 text-right">
                  {formatNumber(grandTotals.total - grandTotals.checkedQty)}
                </td>
                <td className="py-3 px-4 text-right">
                  {grandTotals.total > 0
                    ? `${Math.round(
                        (grandTotals.checkedQty / grandTotals.total) * 100
                      )}%`
                    : '0%'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Table 3: Breakdown per Kelompok */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/60">
          <h2 className="text-sm font-semibold text-white">
            Rekapitulasi Per Kelompok (Kec. {selectedKecamatan})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Kelompok</th>
                <th className="py-3 px-3 text-right font-mono">Laki-laki</th>
                <th className="py-3 px-3 text-right font-mono">Perempuan</th>
                {SIZE_ORDER.map((sz) => (
                  <th key={sz} className="py-3 px-3 text-right font-mono">
                    {sz}
                  </th>
                ))}
                <th className="py-3 px-3 text-right font-mono">Buffer</th>
                <th className="py-3 px-4 text-right font-mono">Total</th>
                <th className="py-3 px-4 text-right font-mono">Siap Kirim</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono tabular-nums">
              {byKelompok.map((row) => (
                <tr key={row.kelompok} className="hover:bg-slate-800/60">
                  <td className="py-3 px-4 font-sans font-semibold text-white">
                    {row.kelompok}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-200">
                    {formatNumber(row.laki)}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-200">
                    {formatNumber(row.perempuan)}
                  </td>
                  {SIZE_ORDER.map((sz) => (
                    <td key={sz} className="py-3 px-3 text-right text-slate-200">
                      {formatNumber(row.sizes[sz])}
                    </td>
                  ))}
                  <td className="py-3 px-3 text-right text-blue-400">
                    {row.buffer > 0 ? `+${formatNumber(row.buffer)}` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-white">
                    {formatNumber(row.total)}
                  </td>
                  <td className="py-3 px-4 text-right text-emerald-400">
                    {formatNumber(row.checkedQty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
