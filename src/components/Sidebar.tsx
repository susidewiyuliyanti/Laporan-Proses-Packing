import React, { useRef } from 'react';
import {
  CheckSquare,
  BarChart3,
  ListChecks,
  Download,
  Upload,
  RotateCcw,
  X,
  Factory,
  Users,
} from 'lucide-react';
import { KECAMATAN_LIST, Kecamatan } from '../data/uniformData';
import { ChecklistStore, SchoolGroup } from '../types/delivery';
import { formatNumber, getSchoolCheckSummary } from '../utils/aggregation';

export type ActiveTab = 'schools' | 'summary' | 'items' | 'production' | 'piecework';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  allSchools: SchoolGroup[];
  checkedIds: Record<string, boolean>;
  selectedKecamatan: Kecamatan;
  canEdit: boolean;
  onSelectKecamatan: (kec: Kecamatan) => void;
  onExportBackup: () => void;
  onImportBackup: (data: ChecklistStore) => void;
  onRequestReset: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  allSchools,
  checkedIds,
  selectedKecamatan,
  canEdit,
  onSelectKecamatan,
  onExportBackup,
  onImportBackup,
  onRequestReset,
  mobileOpen,
  onCloseMobile,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'schools',
      label: 'Ceklis Sekolah',
      icon: <CheckSquare className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'summary',
      label: 'Rekap Kecamatan & Ukuran',
      icon: <BarChart3 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'items',
      label: 'Rincian Item Lengkap',
      icon: <ListChecks className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'production',
      label: 'Monitoring Proses',
      icon: <Factory className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'piecework',
      label: 'Pekerja Borongan',
      icon: <Users className="h-4 w-4 shrink-0" />,
    },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ChecklistStore;
        if (parsed && typeof parsed === 'object') {
          onImportBackup(parsed);
        }
      } catch {
        // Ignore malformed JSON files
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 border-r border-slate-800 w-64 overflow-y-auto">
      <div>
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            Packing Seragam PAUD
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Navigasi Utama">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4 px-4 pt-4 border-t border-slate-800">
          <div className="text-xs font-semibold text-slate-400 mb-3">
            Progres Per Kecamatan
          </div>
          <div className="space-y-3">
            {KECAMATAN_LIST.map((kec) => {
              const kecSchools = allSchools.filter((s) => s.kecamatan === kec);
              let doneCount = 0;
              let totalPcs = 0;
              let checkedPcs = 0;

              for (const s of kecSchools) {
                const sum = getSchoolCheckSummary(s, checkedIds);
                if (sum.status === 'done') doneCount += 1;
                totalPcs += s.totalKirim;
                checkedPcs += sum.checkedQty;
              }

              const pct =
                kecSchools.length > 0
                  ? Math.round((doneCount / kecSchools.length) * 100)
                  : 0;
              const isSelected = selectedKecamatan === kec;

              return (
                <button
                  key={kec}
                  type="button"
                  onClick={() => {
                    onSelectKecamatan(kec);
                    onCloseMobile();
                  }}
                  className={`w-full text-left p-2.5 rounded-md border transition-colors duration-150 ${
                    isSelected
                      ? 'border-blue-500/60 bg-blue-950/60'
                      : 'border-slate-800 bg-slate-950/50 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      Kec. {kec}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                      {doneCount}/{kecSchools.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-transform duration-200 origin-left"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                    <span>
                      {formatNumber(checkedPcs)} / {formatNumber(totalPcs)} pcs
                    </span>
                    <span>{pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-slate-800 space-y-1.5">
        <button
          type="button"
          onClick={onExportBackup}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <span>Simpan Backup JSON</span>
        </button>

        {canEdit && (
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Muat Backup JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={onRequestReset}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-red-400 hover:bg-red-950/60 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 text-red-400 shrink-0" />
              <span>Reset Semua Ceklis</span>
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 no-print">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
};
