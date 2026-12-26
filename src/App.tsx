import React, { useEffect, useMemo, useState } from 'react';
import { Menu, Download, Printer, Lock, ShieldCheck, KeyRound } from 'lucide-react';
import { UNIFORM_RECORDS, Kecamatan } from './data/uniformData';
import { KECAMATAN_RECAP_DATA } from './data/kecamatanRecap';
import { PRODUCTION_STAGES, ProductionStageId, ProductionStageState, ProductionStatus } from './data/productionStages';
import { PieceworkLog, PieceworkLogInput, PieceworkWorker, PieceworkWorkerInput } from './data/piecework';
import {
  buildSchoolGroups,
  exportBackupJson,
  exportItemsToCsv,
  exportKecamatanRecapToCsv,
  exportPieceworkLogsToCsv,
  exportProductionStagesToCsv,
  exportSchoolsToCsv,
} from './utils/aggregation';
import { useDeliveryChecklist } from './hooks/useDeliveryChecklist';
import { useProductionStages } from './hooks/useProductionStages';
import { usePiecework } from './hooks/usePiecework';
import { fetchAccessStatus, lockAccess } from './services/accessAuth';
import { Sidebar, ActiveTab } from './components/Sidebar';
import { KpiStrip } from './components/KpiStrip';
import { SchoolChecklistView } from './components/SchoolChecklistView';
import { SizeSummaryView } from './components/SizeSummaryView';
import { ItemDetailView } from './components/ItemDetailView';
import { ProductionMonitoringView } from './components/ProductionMonitoringView';
import { PieceworkView } from './components/PieceworkView';
import { ConfirmModal } from './components/ConfirmModal';
import { AccessCodeModal } from './components/AccessCodeModal';
import { ChecklistStore, SchoolDeliveryMeta, SchoolGroup } from './types/delivery';

export default function App() {
  const allSchools = useMemo(() => buildSchoolGroups(UNIFORM_RECORDS), []);
  const {
    store,
    syncError,
    toggleRecord,
    toggleSchool,
    batchSetSchools,
    batchSetRecords,
    updateSchoolMeta,
    resetAll,
    restoreStore,
  } = useDeliveryChecklist(allSchools);

  const {
    stages: productionStages,
    syncError: productionSyncError,
    savingStageId,
    updateStage,
    setStageStatus,
  } = useProductionStages();

  const {
    workers: pieceworkWorkers,
    logs: pieceworkLogs,
    syncError: pieceworkSyncError,
    isSaving: pieceworkSaving,
    addWorker,
    editWorker,
    deleteWorker,
    addLog,
    editLog,
    toggleLogPayment,
    deleteLog,
  } = usePiecework();

  const [canEdit, setCanEdit] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [accessModalOpen, setAccessModalOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('schools');
  const [selectedKecamatan, setSelectedKecamatan] =
    useState<Kecamatan>('Bengalon');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAccessStatus()
      .then((status) => {
        if (active) {
          setCanEdit(status.canEdit);
        }
      })
      .catch(() => {
        if (active) {
          setCanEdit(false);
        }
      })
      .finally(() => {
        if (active) {
          setAuthLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLockAccess = async () => {
    setCanEdit(false);
    await lockAccess();
  };

  // Guard all mutating handlers so locked sessions cannot edit data
  const guardedToggleRecord = (recordId: string) => {
    if (!canEdit) return;
    toggleRecord(recordId);
  };

  const guardedToggleSchool = (school: SchoolGroup, forceChecked?: boolean) => {
    if (!canEdit) return;
    toggleSchool(school, forceChecked);
  };

  const guardedBatchSetSchools = (schools: SchoolGroup[], checked: boolean) => {
    if (!canEdit) return;
    batchSetSchools(schools, checked);
  };

  const guardedBatchSetRecords = (recordIds: string[], checked: boolean) => {
    if (!canEdit) return;
    batchSetRecords(recordIds, checked);
  };

  const guardedUpdateSchoolMeta = (
    schoolId: string,
    patch: Partial<SchoolDeliveryMeta>
  ) => {
    if (!canEdit) return;
    updateSchoolMeta(schoolId, patch);
  };

  const guardedRestoreStore = (incoming: ChecklistStore) => {
    if (!canEdit) return;
    restoreStore(incoming);
  };

  const guardedUpdateStage = (
    stageId: ProductionStageId,
    patch: Partial<ProductionStageState>,
    immediate?: boolean
  ) => {
    if (!canEdit) return;
    updateStage(stageId, patch, immediate);
  };

  const guardedSetStageStatus = (
    stageId: ProductionStageId,
    status: ProductionStatus
  ) => {
    if (!canEdit) return;
    setStageStatus(stageId, status);
  };

  const guardedAddWorker = async (input: PieceworkWorkerInput): Promise<boolean> => {
    if (!canEdit) return false;
    return addWorker(input);
  };

  const guardedEditWorker = async (
    workerId: string,
    input: PieceworkWorkerInput
  ): Promise<boolean> => {
    if (!canEdit) return false;
    return editWorker(workerId, input);
  };

  const guardedDeleteWorker = async (worker: PieceworkWorker): Promise<boolean> => {
    if (!canEdit) return false;
    return deleteWorker(worker);
  };

  const guardedAddLog = async (input: PieceworkLogInput): Promise<boolean> => {
    if (!canEdit) return false;
    return addLog(input);
  };

  const guardedEditLog = async (
    logId: string,
    input: PieceworkLogInput
  ): Promise<boolean> => {
    if (!canEdit) return false;
    return editLog(logId, input);
  };

  const guardedToggleLogPayment = async (log: PieceworkLog): Promise<boolean> => {
    if (!canEdit) return false;
    return toggleLogPayment(log);
  };

  const guardedDeleteLog = async (log: PieceworkLog): Promise<boolean> => {
    if (!canEdit) return false;
    return deleteLog(log);
  };

  const scopedSchools = useMemo(
    () => allSchools.filter((s) => s.kecamatan === selectedKecamatan),
    [allSchools, selectedKecamatan]
  );

  // Sum checked uniform qty (excluding buffer) to compare cleanly against 7,406 production target
  const packedTotals = useMemo(() => {
    let qty = 0;
    let records = 0;
    for (const rec of UNIFORM_RECORDS) {
      if (store.checkedIds[rec.id]) {
        qty += rec.jumlah;
        records += 1;
      }
    }
    return { qty, records };
  }, [store.checkedIds]);

  const handleExportCsv = () => {
    if (activeTab === 'items') {
      const scopedItems = UNIFORM_RECORDS.filter(
        (r) => r.kecamatan === selectedKecamatan
      );
      exportItemsToCsv(scopedItems, store.checkedIds, store.schoolMeta);
    } else if (activeTab === 'summary') {
      exportKecamatanRecapToCsv(KECAMATAN_RECAP_DATA);
    } else if (activeTab === 'production') {
      exportProductionStagesToCsv(productionStages, PRODUCTION_STAGES);
    } else if (activeTab === 'piecework') {
      exportPieceworkLogsToCsv(pieceworkLogs);
    } else {
      exportSchoolsToCsv(scopedSchools, store.checkedIds, store.schoolMeta);
    }
  };

  const pageTitle =
    activeTab === 'schools'
      ? `Packing & Siap Kirim — Kec. ${selectedKecamatan}`
      : activeTab === 'summary'
      ? 'Rekapitulasi Data Kecamatan, Ukuran & Gender'
      : activeTab === 'production'
      ? 'Monitoring Proses Produksi Seragam PAUD'
      : activeTab === 'piecework'
      ? 'Data Pekerja Borongan & In / Out Pekerjaan'
      : `Rincian Item Lengkap — Kec. ${selectedKecamatan}`;

  const activeSyncError =
    activeTab === 'production'
      ? productionSyncError || syncError
      : activeTab === 'piecework'
      ? pieceworkSyncError || syncError
      : syncError;

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        allSchools={allSchools}
        checkedIds={store.checkedIds}
        selectedKecamatan={selectedKecamatan}
        canEdit={canEdit}
        onSelectKecamatan={setSelectedKecamatan}
        onExportBackup={() => exportBackupJson(store)}
        onImportBackup={guardedRestoreStore}
        onRequestReset={() => {
          if (canEdit) setConfirmResetOpen(true);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="min-h-16 py-2 bg-slate-900 border-b border-slate-800 px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!authLoading && (
              <>
                {canEdit ? (
                  <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-emerald-500/40 bg-slate-950 text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="text-emerald-300 font-medium whitespace-nowrap">
                      Mode Edit Aktif
                    </span>
                    <button
                      type="button"
                      onClick={handleLockAccess}
                      className="inline-flex items-center gap-1 pl-2 border-l border-slate-700 text-slate-300 hover:text-white transition-colors"
                      title="Kunci akses edit"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Kunci</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAccessModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                    <span>Buka Akses Edit</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {activeSyncError && (
            <div className="no-print bg-red-950/60 border border-red-700/70 rounded-lg px-4 py-2.5 text-xs text-red-200">
              {activeSyncError}
            </div>
          )}

          {/* Print Header (visible only when printing full report) */}
          <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
            <h1 className="text-lg font-bold text-slate-900">
              {activeTab === 'production'
                ? 'Laporan Monitoring Proses Produksi Seragam Olahraga PAUD'
                : activeTab === 'piecework'
                ? 'Laporan Data Pekerja Borongan & In / Out Pekerjaan'
                : `Laporan Packing & Siap Kirim Seragam Olahraga PAUD — Kec. ${selectedKecamatan}`}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Dicetak pada {new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}
            </p>
          </div>

          <div className="space-y-6">
            {activeTab !== 'production' && activeTab !== 'piecework' && (
              <KpiStrip
                schools={scopedSchools}
                checkedIds={store.checkedIds}
                scopeLabel={`Kec. ${selectedKecamatan}`}
              />
            )}

            {activeTab === 'schools' && (
              <SchoolChecklistView
                allSchools={allSchools}
                checkedIds={store.checkedIds}
                schoolMeta={store.schoolMeta}
                selectedKecamatan={selectedKecamatan}
                canEdit={canEdit}
                onSelectKecamatan={setSelectedKecamatan}
                onToggleSchool={guardedToggleSchool}
                onToggleRecord={guardedToggleRecord}
                onBatchSetRecords={guardedBatchSetRecords}
                onBatchSetSchools={guardedBatchSetSchools}
                onUpdateSchoolMeta={guardedUpdateSchoolMeta}
              />
            )}

            {activeTab === 'summary' && (
              <SizeSummaryView
                records={UNIFORM_RECORDS}
                checkedIds={store.checkedIds}
                selectedKecamatan={selectedKecamatan}
                onSelectKecamatan={setSelectedKecamatan}
              />
            )}

            {activeTab === 'items' && (
              <ItemDetailView
                records={UNIFORM_RECORDS}
                checkedIds={store.checkedIds}
                selectedKecamatan={selectedKecamatan}
                canEdit={canEdit}
                onSelectKecamatan={setSelectedKecamatan}
                onToggleRecord={guardedToggleRecord}
                onBatchSetRecords={guardedBatchSetRecords}
              />
            )}

            {activeTab === 'production' && (
              <ProductionMonitoringView
                stages={productionStages}
                canEdit={canEdit}
                savingStageId={savingStageId}
                packedQtyTotal={packedTotals.qty}
                packedRecordsTotal={packedTotals.records}
                totalRecordsCount={UNIFORM_RECORDS.length}
                onUpdateStage={guardedUpdateStage}
                onSetStageStatus={guardedSetStageStatus}
                onRequestUnlock={() => setAccessModalOpen(true)}
              />
            )}

            {activeTab === 'piecework' && (
              <PieceworkView
                workers={pieceworkWorkers}
                logs={pieceworkLogs}
                canEdit={canEdit}
                isSaving={pieceworkSaving}
                onAddWorker={guardedAddWorker}
                onEditWorker={guardedEditWorker}
                onDeleteWorker={guardedDeleteWorker}
                onAddLog={guardedAddLog}
                onEditLog={guardedEditLog}
                onToggleLogPayment={guardedToggleLogPayment}
                onDeleteLog={guardedDeleteLog}
                onRequestUnlock={() => setAccessModalOpen(true)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Reset Confirmation Modal */}
      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Semua Data Ceklis?"
        description="Semua tanda ceklis packing siap kirim, petugas packing, tanggal, dan catatan sekolah akan dihapus dari penyimpanan browser. Pastikan Anda sudah menyimpan backup jika masih diperlukan."
        confirmLabel="Ya, Reset Semua"
        danger
        onConfirm={() => {
          if (canEdit) {
            resetAll();
          }
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
      {/* Access Code Unlock Modal */}
      <AccessCodeModal
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        onUnlocked={() => {
          setCanEdit(true);
          setAccessModalOpen(false);
        }}
      />
    </div>
  );
}

