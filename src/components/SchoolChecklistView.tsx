import React, { useMemo, useState } from 'react';
import {
  Search,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Clock,
  Circle,
  CheckCheck,
  XCircle,
  Download,
  LayoutGrid,
  Table as TableIcon,
} from 'lucide-react';
import {
  Gender,
  KECAMATAN_LIST,
  Kecamatan,
  SIZE_ORDER,
  SizeCode,
} from '../data/uniformData';
import {
  CheckStatus,
  SchoolDeliveryMeta,
  SchoolGroup,
} from '../types/delivery';
import {
  exportSchoolsToCsv,
  formatNumber,
  getSchoolCheckSummary,
} from '../utils/aggregation';
import { ChecklistCheckbox } from './ChecklistCheckbox';
import { PolybagCard } from './PolybagCard';

interface SchoolChecklistViewProps {
  allSchools: SchoolGroup[];
  checkedIds: Record<string, boolean>;
  schoolMeta: Record<string, SchoolDeliveryMeta>;
  selectedKecamatan: Kecamatan;
  canEdit: boolean;
  onSelectKecamatan: (kec: Kecamatan) => void;
  onToggleSchool: (school: SchoolGroup, forceChecked?: boolean) => void;
  onToggleRecord: (recordId: string) => void;
  onBatchSetRecords: (recordIds: string[], checked: boolean) => void;
  onBatchSetSchools: (schools: SchoolGroup[], checked: boolean) => void;
  onUpdateSchoolMeta: (
    schoolId: string,
    patch: Partial<SchoolDeliveryMeta>
  ) => void;
}

export const SchoolChecklistView: React.FC<SchoolChecklistViewProps> = ({
  allSchools,
  checkedIds,
  schoolMeta,
  selectedKecamatan,
  canEdit,
  onSelectKecamatan,
  onToggleSchool,
  onToggleRecord,
  onBatchSetRecords,
  onBatchSetSchools,
  onUpdateSchoolMeta,
}) => {
  const [viewMode, setViewMode] = useState<'polybag' | 'table'>('polybag');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'Semua' | CheckStatus>(
    'Semua'
  );
  const [expandedSchoolIds, setExpandedSchoolIds] = useState<
    Record<string, boolean>
  >({});

  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allSchools.filter((school) => {
      if (school.kecamatan !== selectedKecamatan) {
        return false;
      }
      if (selectedStatus !== 'Semua') {
        const sum = getSchoolCheckSummary(school, checkedIds);
        if (sum.status !== selectedStatus) return false;
      }
      if (q) {
        const haystack = `#${school.polybagNumber} ${school.namaSekolah} ${school.bentukPendidikan} ${school.desa} ${school.npsn} ${school.kecamatan}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    allSchools,
    selectedKecamatan,
    selectedStatus,
    searchQuery,
    checkedIds,
  ]);

  const groupedByKecamatan = useMemo(() => {
    return [selectedKecamatan]
      .map((kec) => ({
        kecamatan: kec,
        schools: filteredSchools.filter((s) => s.kecamatan === kec),
      }))
      .filter((g) => g.schools.length > 0);
  }, [filteredSchools, selectedKecamatan]);

  const toggleExpand = (schoolId: string) => {
    setExpandedSchoolIds((prev) => ({
      ...prev,
      [schoolId]: !prev[schoolId],
    }));
  };

  const handleToggleSizeGroup = (
    school: SchoolGroup,
    gender: Gender,
    size: SizeCode
  ) => {
    const matchingIds = school.records
      .filter((r) => r.jenisKelamin === gender && r.ukuran === size)
      .map((r) => r.id);
    if (matchingIds.length === 0) return;
    const allChecked = matchingIds.every((id) => checkedIds[id]);
    onBatchSetRecords(matchingIds, !allChecked);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('Semua');
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' || selectedStatus !== 'Semua';

  return (
    <div className="space-y-5">
      {/* Filter & Search Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          {/* Kecamatan Segmented Filter */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg w-fit">
            {KECAMATAN_LIST.map((kec) => {
              const active = selectedKecamatan === kec;
              return (
                <button
                  key={kec}
                  type="button"
                  onClick={() => onSelectKecamatan(kec)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {`Kec. ${kec}`}
                </button>
              );
            })}
          </div>

          {/* Status Segmented Filter */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg w-fit">
            {(
              [
                { id: 'Semua', label: 'Semua Status' },
                { id: 'pending', label: 'Belum Packing' },
                { id: 'partial', label: 'Proses Packing' },
                { id: 'done', label: 'Siap Kirim' },
              ] as const
            ).map((st) => {
              const active = selectedStatus === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStatus(st.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor polybag (#12), nama sekolah, bentuk (TK/KB/SPS/TPA), desa, atau NPSN..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs text-slate-400 tabular-nums">
              Filter aktif: menampilkan{' '}
              <span className="font-semibold text-white">
                {formatNumber(filteredSchools.length)}
              </span>{' '}
              sekolah
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {groupedByKecamatan.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-lg py-14 px-6 text-center">
          <p className="text-sm font-medium text-white">
            Tidak ada sekolah yang sesuai dengan filter.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Coba ubah kata kunci pencarian atau pilih kecamatan dan status lain.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 transition-colors"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        /* Separate Table Section Per Kecamatan */
        <div className="space-y-6">
          {groupedByKecamatan.map(({ kecamatan, schools }) => {
            const totals = {
              laki: 0,
              perempuan: 0,
              buffer: 0,
              kirim: 0,
              doneSchools: 0,
              checkedKirim: 0,
              sizes: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
            };

            for (const s of schools) {
              const sum = getSchoolCheckSummary(s, checkedIds);
              if (sum.status === 'done') totals.doneSchools += 1;
              totals.checkedKirim += sum.checkedQty;
              totals.laki += s.totalLaki;
              totals.perempuan += s.totalPerempuan;
              totals.buffer += s.totalBuffer;
              totals.kirim += s.totalKirim;
              for (const sz of SIZE_ORDER) {
                totals.sizes[sz] += s.sizeTotals[sz];
              }
            }

            return (
              <section
                key={kecamatan}
                aria-label={`Kecamatan ${kecamatan}`}
                className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden"
              >
                {/* Kecamatan Section Header */}
                <div className="px-4 py-3.5 border-b border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Kecamatan {kecamatan}
                    </h2>
                    <div className="mt-0.5 text-xs text-slate-400 flex flex-wrap items-center gap-x-2 tabular-nums">
                      <span className="font-medium text-slate-200">
                        {formatNumber(totals.doneSchools)}/{formatNumber(schools.length)} sekolah siap kirim
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-300">
                        {formatNumber(totals.checkedKirim)} / {formatNumber(totals.kirim)} pcs
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-300">
                        L: {formatNumber(totals.laki)} · P: {formatNumber(totals.perempuan)}
                        {totals.buffer > 0 ? ` · Buffer: +${formatNumber(totals.buffer)}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 no-print">
                    {/* View Mode Switcher */}
                    <div className="inline-flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-md">
                      <button
                        type="button"
                        onClick={() => setViewMode('polybag')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          viewMode === 'polybag'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        <span>Label Polybag</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('table')}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          viewMode === 'table'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <TableIcon className="h-3.5 w-3.5" />
                        <span>Tabel Ringkas</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => exportSchoolsToCsv(schools, checkedIds, schoolMeta)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>CSV {kecamatan}</span>
                    </button>
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => onBatchSetSchools(schools, true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-300 bg-blue-950/70 border border-blue-700/60 rounded-md hover:bg-blue-900/70 transition-colors whitespace-nowrap shrink-0"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>Ceklis Semua ({schools.length})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onBatchSetSchools(schools, false)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Batal</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {viewMode === 'polybag' ? (
                  <div>
                    <div className="p-4 print:p-0 grid grid-cols-1 lg:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
                      {schools.map((school) => (
                        <PolybagCard
                          key={school.schoolId}
                          school={school}
                          checkedIds={checkedIds}
                          meta={schoolMeta[school.schoolId]}
                          isExpanded={!!expandedSchoolIds[school.schoolId]}
                          canEdit={canEdit}
                          onToggleExpand={toggleExpand}
                          onToggleSchool={onToggleSchool}
                          onToggleRecord={onToggleRecord}
                          onToggleSizeGroup={handleToggleSizeGroup}
                          onUpdateSchoolMeta={onUpdateSchoolMeta}
                        />
                      ))}
                    </div>

                    {/* District Polybag Subtotal Strip */}
                    <div className="px-4 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 print:border-slate-400 print:bg-white print:text-slate-900">
                      <span className="font-semibold text-white print:text-slate-900">
                        Subtotal Kec. {kecamatan} ({formatNumber(schools.length)} Polybag Sekolah)
                      </span>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                        <span>L: {formatNumber(totals.laki)} Pcs</span>
                        <span>P: {formatNumber(totals.perempuan)} Pcs</span>
                        {totals.buffer > 0 && (
                          <span className="text-blue-400 print:text-blue-700">
                            Buffer: +{formatNumber(totals.buffer)} Pcs
                          </span>
                        )}
                        <span className="font-bold text-blue-400 print:text-slate-900">
                          Total: {formatNumber(totals.kirim)} Pcs
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950/40 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="py-2.5 pl-4 pr-2 w-10 text-center">Cek</th>
                        <th className="py-2.5 px-3 min-w-[230px]">Sekolah &amp; Lokasi</th>
                        <th className="py-2.5 px-2.5 text-right font-mono">L</th>
                        <th className="py-2.5 px-2.5 text-right font-mono">P</th>
                        {SIZE_ORDER.map((sz) => (
                          <th key={sz} className="py-2.5 px-2 text-right font-mono">
                            {sz}
                          </th>
                        ))}
                        <th className="py-2.5 px-2 text-right font-mono">Buf</th>
                        <th className="py-2.5 px-3 text-right font-mono">Total</th>
                        <th className="py-2.5 px-3 min-w-[120px]">Status</th>
                        <th className="py-2.5 pl-2 pr-4 text-right no-print">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-sm">
                      {schools.map((school) => {
                        const sum = getSchoolCheckSummary(school, checkedIds);
                        const isExpanded = !!expandedSchoolIds[school.schoolId];
                        const meta = schoolMeta[school.schoolId];

                        return (
                          <React.Fragment key={school.schoolId}>
                            <tr
                              onClick={() => toggleExpand(school.schoolId)}
                              className={`cursor-pointer transition-colors ${
                                sum.status === 'done'
                                  ? 'bg-emerald-950/35 hover:bg-emerald-950/55'
                                  : sum.status === 'partial'
                                  ? 'bg-amber-950/30 hover:bg-amber-950/50'
                                  : 'hover:bg-slate-800/60'
                              }`}
                            >
                              <td
                                className="py-3 pl-4 pr-2 text-center align-middle"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ChecklistCheckbox
                                  disabled={!canEdit}
                                  checked={sum.status === 'done'}
                                  indeterminate={sum.status === 'partial'}
                                  onChange={() => onToggleSchool(school)}
                                  ariaLabel={`Ceklis pengiriman ${school.namaSekolah}`}
                                />
                              </td>

                              <td className="py-3 px-3 align-middle">
                                <div className="flex items-start gap-2">
                                  <span className="mt-0.5 text-slate-500 no-print">
                                    {isExpanded ? (
                                      <ChevronDown className="h-4 w-4" />
                                    ) : (
                                      <ChevronRight className="h-4 w-4" />
                                    )}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-white leading-snug">
                                      {school.namaSekolah}
                                    </div>
                                    <div className="mt-0.5 text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5">
                                      <span>{school.bentukPendidikan}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>Desa {school.desa}</span>
                                      {school.npsn && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span className="font-mono">
                                            NPSN {school.npsn}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    {meta?.penerima && (
                                      <div className="mt-0.5 text-[11px] text-slate-300">
                                        PIC Packing: {meta.penerima}
                                        {meta.tanggal ? ` · ${meta.tanggal}` : ''}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-200">
                                {formatNumber(school.totalLaki)}
                              </td>
                              <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-200">
                                {formatNumber(school.totalPerempuan)}
                              </td>

                              {SIZE_ORDER.map((sz) => {
                                const qty = school.sizeTotals[sz];
                                return (
                                  <td
                                    key={sz}
                                    className={`py-3 px-2 text-right font-mono tabular-nums ${
                                      qty > 0 ? 'text-slate-200' : 'text-slate-600'
                                    }`}
                                  >
                                    {qty > 0 ? formatNumber(qty) : '—'}
                                  </td>
                                );
                              })}

                              <td
                                className={`py-3 px-2 text-right font-mono tabular-nums ${
                                  school.totalBuffer > 0
                                    ? 'text-blue-400 font-medium'
                                    : 'text-slate-600'
                                }`}
                              >
                                {school.totalBuffer > 0
                                  ? `+${formatNumber(school.totalBuffer)}`
                                  : '—'}
                              </td>

                              <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-white">
                                {formatNumber(school.totalKirim)}
                              </td>

                              <td className="py-3 px-3 align-middle whitespace-nowrap">
                                {sum.status === 'done' ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                    <span>Siap Kirim</span>
                                  </span>
                                ) : sum.status === 'partial' ? (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                                    <Clock className="h-3.5 w-3.5 shrink-0" />
                                    <span className="tabular-nums">
                                      Proses ({sum.checkedCount}/{sum.totalCount})
                                    </span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                                    <Circle className="h-3.5 w-3.5 shrink-0" />
                                    <span>Belum</span>
                                  </span>
                                )}
                              </td>

                              <td
                                className="py-3 pl-2 pr-4 text-right align-middle whitespace-nowrap no-print"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(school.schoolId)}
                                  className="px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 transition-colors whitespace-nowrap"
                                >
                                  {isExpanded ? 'Tutup' : 'Detail'}
                                </button>
                              </td>
                            </tr>

                            {/* Expanded School Detail Drawer */}
                            {isExpanded && (
                              <tr className="bg-slate-950/70">
                                <td
                                  colSpan={13}
                                  className="p-4 sm:p-5 border-t border-slate-800"
                                >
                                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                                    <div className="xl:col-span-8 space-y-4">
                                      {/* Matriks Ringkasan Size x Gender */}
                                      <div className="bg-slate-900 border border-slate-800 rounded-md overflow-hidden">
                                        <div className="px-3.5 py-2.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                                          <span className="text-xs font-semibold text-slate-100">
                                            Ringkasan Ukuran &amp; Jenis Kelamin — {school.namaSekolah}
                                          </span>
                                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                                            {formatNumber(sum.checkedQty)} / {formatNumber(school.totalKirim)} pcs terceklis
                                          </span>
                                        </div>
                                        <div className="overflow-x-auto">
                                          <table className="w-full text-xs border-collapse">
                                            <thead>
                                              <tr className="border-b border-slate-800 text-slate-400">
                                                <th className="py-2 px-3.5 text-left font-medium">
                                                  Kategori
                                                </th>
                                                {SIZE_ORDER.map((sz) => (
                                                  <th
                                                    key={sz}
                                                    className="py-2 px-3 text-right font-mono font-semibold"
                                                  >
                                                    {sz}
                                                  </th>
                                                ))}
                                                <th className="py-2 px-3.5 text-right font-mono font-semibold text-slate-200">
                                                  Jumlah
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-800 font-mono tabular-nums">
                                              <tr>
                                                <td className="py-2 px-3.5 font-sans font-medium text-slate-200">
                                                  Laki-laki
                                                </td>
                                                {SIZE_ORDER.map((sz) => (
                                                  <td
                                                    key={sz}
                                                    className={`py-2 px-3 text-right ${
                                                      school.maleBySize[sz] > 0
                                                        ? 'text-white'
                                                        : 'text-slate-600'
                                                    }`}
                                                  >
                                                    {school.maleBySize[sz] > 0
                                                      ? formatNumber(school.maleBySize[sz])
                                                      : '—'}
                                                  </td>
                                                ))}
                                                <td className="py-2 px-3.5 text-right font-semibold text-white">
                                                  {formatNumber(school.totalLaki)}
                                                </td>
                                              </tr>
                                              <tr>
                                                <td className="py-2 px-3.5 font-sans font-medium text-slate-200">
                                                  Perempuan
                                                </td>
                                                {SIZE_ORDER.map((sz) => (
                                                  <td
                                                    key={sz}
                                                    className={`py-2 px-3 text-right ${
                                                      school.femaleBySize[sz] > 0
                                                        ? 'text-white'
                                                        : 'text-slate-600'
                                                    }`}
                                                  >
                                                    {school.femaleBySize[sz] > 0
                                                      ? formatNumber(school.femaleBySize[sz])
                                                      : '—'}
                                                  </td>
                                                ))}
                                                <td className="py-2 px-3.5 text-right font-semibold text-white">
                                                  {formatNumber(school.totalPerempuan)}
                                                </td>
                                              </tr>
                                              {school.totalBuffer > 0 && (
                                                <tr className="bg-blue-950/40">
                                                  <td className="py-2 px-3.5 font-sans font-medium text-blue-300">
                                                    Buffer / Cadangan
                                                  </td>
                                                  {SIZE_ORDER.map((sz) => (
                                                    <td
                                                      key={sz}
                                                      className={`py-2 px-3 text-right ${
                                                        school.bufferBySize[sz] > 0
                                                          ? 'text-blue-300 font-medium'
                                                          : 'text-slate-600'
                                                      }`}
                                                    >
                                                      {school.bufferBySize[sz] > 0
                                                        ? `+${formatNumber(school.bufferBySize[sz])}`
                                                        : '—'}
                                                    </td>
                                                  ))}
                                                  <td className="py-2 px-3.5 text-right font-semibold text-blue-300">
                                                    +{formatNumber(school.totalBuffer)}
                                                  </td>
                                                </tr>
                                              )}
                                              <tr className="bg-slate-950/70 font-semibold text-white">
                                                <td className="py-2 px-3.5 font-sans">
                                                  Total Kirim
                                                </td>
                                                {SIZE_ORDER.map((sz) => {
                                                  const totalSz =
                                                    school.sizeTotals[sz] +
                                                    school.bufferBySize[sz];
                                                  return (
                                                    <td
                                                      key={sz}
                                                      className="py-2 px-3 text-right"
                                                    >
                                                      {totalSz > 0
                                                        ? formatNumber(totalSz)
                                                        : '—'}
                                                    </td>
                                                  );
                                                })}
                                                <td className="py-2 px-3.5 text-right text-blue-400">
                                                  {formatNumber(school.totalKirim)}
                                                </td>
                                              </tr>
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>

                                      {/* Itemized Checklist per Row */}
                                      <div className="bg-slate-900 border border-slate-800 rounded-md overflow-hidden">
                                        <div className="px-3.5 py-2.5 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                                          <span className="text-xs font-semibold text-slate-100">
                                            Ceklis Rincian Per Kelompok &amp; Ukuran ({school.records.length} item)
                                          </span>
                                          {canEdit && (
                                            <div className="flex items-center gap-2">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onToggleSchool(school, true)
                                                }
                                                className="text-xs font-medium text-blue-400 hover:underline"
                                              >
                                                Ceklis Semua
                                              </button>
                                              <span
                                                className="text-slate-600"
                                                aria-hidden="true"
                                              >
                                                |
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onToggleSchool(school, false)
                                                }
                                                className="text-xs font-medium text-slate-400 hover:text-slate-200 hover:underline"
                                              >
                                                Kosongkan
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                        <div className="overflow-x-auto max-h-72">
                                          <table className="w-full text-xs border-collapse">
                                            <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-slate-400">
                                              <tr>
                                                <th className="py-2 pl-3.5 pr-2 w-9 text-center">
                                                  Cek
                                                </th>
                                                <th className="py-2 px-2.5 text-left font-medium">
                                                  Kelompok
                                                </th>
                                                <th className="py-2 px-2.5 text-left font-medium">
                                                  Jenis Kelamin
                                                </th>
                                                <th className="py-2 px-2.5 text-center font-mono font-medium">
                                                  Ukuran
                                                </th>
                                                <th className="py-2 px-2.5 text-right font-mono font-medium">
                                                  Jumlah
                                                </th>
                                                {school.totalBuffer > 0 && (
                                                  <th className="py-2 px-2.5 text-right font-mono font-medium">
                                                    Buffer
                                                  </th>
                                                )}
                                                <th className="py-2 pl-2.5 pr-3.5 text-right font-medium">
                                                  Status
                                                </th>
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
                                                        ? 'bg-emerald-950/40 hover:bg-emerald-950/60'
                                                        : 'hover:bg-slate-800/60'
                                                    }`}
                                                  >
                                                    <td
                                                      className="py-2 pl-3.5 pr-2 text-center"
                                                      onClick={(e) =>
                                                        e.stopPropagation()
                                                      }
                                                    >
                                                      <ChecklistCheckbox
                                                        size="sm"
                                                        disabled={!canEdit}
                                                        checked={isChecked}
                                                        onChange={() =>
                                                          onToggleRecord(rec.id)
                                                        }
                                                        ariaLabel={`Ceklis ${rec.kelompok} ${rec.jenisKelamin} ukuran ${rec.ukuran}`}
                                                      />
                                                    </td>
                                                    <td className="py-2 px-2.5 font-medium text-slate-200">
                                                      {rec.kelompok}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-slate-300">
                                                      {rec.jenisKelamin}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-center font-mono font-semibold text-white">
                                                      {rec.ukuran}
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-white">
                                                      {formatNumber(rec.jumlah)}
                                                    </td>
                                                    {school.totalBuffer > 0 && (
                                                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-blue-400">
                                                        {rec.buffer > 0
                                                          ? `+${rec.buffer}`
                                                          : '—'}
                                                      </td>
                                                    )}
                                                    <td className="py-2 pl-2.5 pr-3.5 text-right">
                                                      <span
                                                        className={
                                                          isChecked
                                                            ? 'text-emerald-400 font-medium'
                                                            : 'text-slate-500'
                                                        }
                                                      >
                                                        {isChecked
                                                          ? 'Siap Kirim'
                                                          : 'Belum'}
                                                      </span>
                                                    </td>
                                                  </tr>
                                                );
                                              })}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Packing Verification Metadata Form */}
                                    <div className="xl:col-span-4">
                                      <div className="bg-slate-900 border border-slate-800 rounded-md p-4 space-y-3.5">
                                        <div className="border-b border-slate-800 pb-2.5">
                                          <span className="text-xs font-semibold text-slate-100">
                                            Catatan Packing &amp; Kesiapan Kirim
                                          </span>
                                        </div>

                                        <div>
                                          <label className="block text-xs font-medium text-slate-300 mb-1">
                                            Petugas Packing / PIC
                                          </label>
                                          <input
                                            type="text"
                                            disabled={!canEdit}
                                            value={meta?.penerima || ''}
                                            onChange={(e) =>
                                              onUpdateSchoolMeta(
                                                school.schoolId,
                                                {
                                                  penerima: e.target.value,
                                                }
                                              )
                                            }
                                            placeholder="Contoh: Tim Packing 1 / Budi"
                                            className="w-full h-9 px-3 text-xs bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-65 disabled:cursor-not-allowed"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-xs font-medium text-slate-300 mb-1">
                                            Tanggal Selesai Packing
                                          </label>
                                          <input
                                            type="date"
                                            disabled={!canEdit}
                                            value={meta?.tanggal || ''}
                                            onChange={(e) =>
                                              onUpdateSchoolMeta(
                                                school.schoolId,
                                                {
                                                  tanggal: e.target.value,
                                                }
                                              )
                                            }
                                            className="w-full h-9 px-3 text-xs bg-slate-950 border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-65 disabled:cursor-not-allowed"
                                          />
                                        </div>

                                        <div>
                                          <label className="block text-xs font-medium text-slate-300 mb-1">
                                            Catatan Packing
                                          </label>
                                          <textarea
                                            rows={3}
                                            disabled={!canEdit}
                                            value={meta?.catatan || ''}
                                            onChange={(e) =>
                                              onUpdateSchoolMeta(
                                                school.schoolId,
                                                {
                                                  catatan: e.target.value,
                                                }
                                              )
                                            }
                                            placeholder="Contoh: Sudah masuk dus, label sekolah terpasang..."
                                            className="w-full p-2.5 text-xs bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-65 disabled:cursor-not-allowed"
                                          />
                                        </div>

                                        {canEdit && (
                                          <div className="pt-1 flex items-center justify-between gap-2">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onToggleSchool(
                                                  school,
                                                  sum.status !== 'done'
                                                )
                                              }
                                              className={`w-full py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                                                sum.status === 'done'
                                                  ? 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                                                  : 'bg-blue-600 text-white hover:bg-blue-500'
                                              }`}
                                            >
                                              {sum.status === 'done'
                                                ? 'Tandai Belum Packing'
                                                : 'Tandai Sudah Packing & Siap Kirim'}
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-700 bg-slate-950/70 font-semibold text-sm text-white font-mono tabular-nums">
                        <td className="py-3 pl-4 pr-2" />
                        <td className="py-3 px-3 font-sans">
                          Subtotal Kec. {kecamatan} ({formatNumber(schools.length)} Sekolah)
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          {formatNumber(totals.laki)}
                        </td>
                        <td className="py-3 px-2.5 text-right">
                          {formatNumber(totals.perempuan)}
                        </td>
                        {SIZE_ORDER.map((sz) => (
                          <td key={sz} className="py-3 px-2 text-right">
                            {formatNumber(totals.sizes[sz])}
                          </td>
                        ))}
                        <td className="py-3 px-2 text-right text-blue-400">
                          {totals.buffer > 0
                            ? `+${formatNumber(totals.buffer)}`
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-right text-blue-400">
                          {formatNumber(totals.kirim)}
                        </td>
                        <td className="py-3 px-3" />
                        <td className="py-3 pl-2 pr-4 no-print" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
