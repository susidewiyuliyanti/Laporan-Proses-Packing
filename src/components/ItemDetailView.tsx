import React, { useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  XCircle,
} from 'lucide-react';
import {
  Gender,
  KECAMATAN_LIST,
  Kecamatan,
  SIZE_ORDER,
  SizeCode,
  UniformRecord,
} from '../data/uniformData';
import { formatNumber } from '../utils/aggregation';
import { ChecklistCheckbox } from './ChecklistCheckbox';

interface ItemDetailViewProps {
  records: UniformRecord[];
  checkedIds: Record<string, boolean>;
  selectedKecamatan: Kecamatan;
  canEdit: boolean;
  onSelectKecamatan: (kec: Kecamatan) => void;
  onToggleRecord: (recordId: string) => void;
  onBatchSetRecords: (recordIds: string[], checked: boolean) => void;
}

const PAGE_SIZE = 50;

export const ItemDetailView: React.FC<ItemDetailViewProps> = ({
  records,
  checkedIds,
  selectedKecamatan,
  canEdit,
  onSelectKecamatan,
  onToggleRecord,
  onBatchSetRecords,
}) => {
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState<'Semua' | Gender>('Semua');
  const [size, setSize] = useState<'Semua' | SizeCode>('Semua');
  const [checkFilter, setCheckFilter] = useState<'Semua' | 'Sudah' | 'Belum'>(
    'Semua'
  );
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (r.kecamatan !== selectedKecamatan) return false;
      if (gender !== 'Semua' && r.jenisKelamin !== gender) return false;
      if (size !== 'Semua' && r.ukuran !== size) return false;
      if (checkFilter === 'Sudah' && !checkedIds[r.id]) return false;
      if (checkFilter === 'Belum' && checkedIds[r.id]) return false;
      if (q) {
        const hay = `${r.namaSekolah} ${r.desa} ${r.npsn} ${r.kelompok}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, search, selectedKecamatan, gender, size, checkFilter, checkedIds]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const filteredQty = useMemo(
    () => filtered.reduce((sum, r) => sum + r.jumlah + r.buffer, 0),
    [filtered]
  );

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3 no-print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari sekolah, desa, NPSN, kelompok..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter Kecamatan"
              value={selectedKecamatan}
              onChange={(e) => {
                onSelectKecamatan(e.target.value as Kecamatan);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {KECAMATAN_LIST.map((k) => (
                <option key={k} value={k}>
                  Kec. {k}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter Jenis Kelamin"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value as 'Semua' | Gender);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Semua">Semua Gender</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter Ukuran"
              value={size}
              onChange={(e) => {
                setSize(e.target.value as 'Semua' | SizeCode);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Semua">Semua Size</option>
              {SIZE_ORDER.map((s) => (
                <option key={s} value={s}>
                  Size {s}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter Status Ceklis"
              value={checkFilter}
              onChange={(e) => {
                setCheckFilter(e.target.value as 'Semua' | 'Sudah' | 'Belum');
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm bg-slate-950 border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Semua">Semua Status</option>
              <option value="Belum">Belum Packing</option>
              <option value="Sudah">Siap Kirim</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <div className="text-xs text-slate-400 tabular-nums">
            <span className="font-semibold text-white">
              {formatNumber(filtered.length)}
            </span>{' '}
            baris data · Total{' '}
            <span className="font-semibold text-white font-mono">
              {formatNumber(filteredQty)} pcs
            </span>
          </div>

          {canEdit && filtered.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onBatchSetRecords(
                    filtered.map((r) => r.id),
                    true
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-300 bg-blue-950/70 border border-blue-700/60 rounded-md hover:bg-blue-900/70 transition-colors whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Ceklis Semua ({filtered.length})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onBatchSetRecords(
                    filtered.map((r) => r.id),
                    false
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Batal Ceklis</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-3 pl-4 pr-2 w-10 text-center">Cek</th>
                <th className="py-3 px-3">Kecamatan</th>
                <th className="py-3 px-3">Nama Sekolah</th>
                <th className="py-3 px-3 font-mono">NPSN</th>
                <th className="py-3 px-3">Desa</th>
                <th className="py-3 px-3">Kelompok</th>
                <th className="py-3 px-3">Jenis Kelamin</th>
                <th className="py-3 px-3 text-center font-mono">Ukuran</th>
                <th className="py-3 px-3 text-right font-mono">Jumlah</th>
                <th className="py-3 px-3 text-right font-mono">Buffer</th>
                <th className="py-3 pl-3 pr-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {pageItems.map((rec) => {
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
                      className="py-2.5 pl-4 pr-2 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ChecklistCheckbox
                        size="sm"
                        disabled={!canEdit}
                        checked={isChecked}
                        onChange={() => onToggleRecord(rec.id)}
                        ariaLabel={`Ceklis ${rec.namaSekolah} ${rec.kelompok} ${rec.jenisKelamin} ${rec.ukuran}`}
                      />
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                      {rec.kecamatan}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {rec.namaSekolah}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-400">
                      {rec.npsn || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">{rec.desa}</td>
                    <td className="py-2.5 px-3 text-slate-200 whitespace-nowrap">
                      {rec.kelompok}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200 whitespace-nowrap">
                      {rec.jenisKelamin}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-semibold text-white">
                      {rec.ukuran}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                      {formatNumber(rec.jumlah)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-400">
                      {rec.buffer > 0 ? `+${rec.buffer}` : '—'}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap text-xs font-medium">
                      <span
                        className={
                          isChecked ? 'text-emerald-400' : 'text-slate-500'
                        }
                      >
                        {isChecked ? 'Siap Kirim' : 'Belum Packing'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between no-print">
          <span className="text-xs text-slate-400 font-mono tabular-nums">
            Halaman {safePage} dari {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
