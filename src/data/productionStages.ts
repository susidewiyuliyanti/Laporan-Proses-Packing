import { KECAMATAN_RECAP_DATA } from './kecamatanRecap';

export type ProductionStatus = 'belum' | 'proses' | 'selesai';

export type ProductionStageId =
  | 'persiapan_bahan'
  | 'cutting'
  | 'sablon_bordir'
  | 'jahit'
  | 'obras'
  | 'finishing_qc'
  | 'pengemasan';

export interface ProductionStageDefinition {
  id: ProductionStageId;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ProductionStageState {
  status: ProductionStatus;
  completedQty: number;
  targetQty: number;
  pic: string;
  startDate: string;
  targetDate: string;
  note: string;
  updatedAt: string;
}

export type ProductionStagesMap = Record<ProductionStageId, ProductionStageState>;

export const PRODUCTION_STATUS_LABELS: Record<ProductionStatus, string> = {
  belum: 'Belum Mulai',
  proses: 'Sedang Proses',
  selesai: 'Selesai',
};

export const PRODUCTION_STAGES: ProductionStageDefinition[] = [
  {
    id: 'persiapan_bahan',
    order: 1,
    label: 'Persiapan Bahan',
    shortLabel: 'Bahan',
    description: 'Pengecekan stok kain, rib kerah/lengan, benang jahit, dan aksesori pendukung.',
  },
  {
    id: 'cutting',
    order: 2,
    label: 'Cutting / Pemotongan',
    shortLabel: 'Cutting',
    description: 'Gelar kain dan pemotongan pola baju serta celana sesuai rincian ukuran S–XXL.',
  },
  {
    id: 'sablon_bordir',
    order: 3,
    label: 'Sablon / Bordir',
    shortLabel: 'Sablon',
    description: 'Proses cetak sablon atau bordir logo dan identitas seragam olahraga PAUD.',
  },
  {
    id: 'jahit',
    order: 4,
    label: 'Jahit',
    shortLabel: 'Jahit',
    description: 'Perakitan badan, lengan, kerah, karet celana, dan penyatuan komponen utama.',
  },
  {
    id: 'obras',
    order: 5,
    label: 'Obras',
    shortLabel: 'Obras',
    description: 'Perapihan tepi kain bagian dalam dan penguatan jahitan agar awet digunakan.',
  },
  {
    id: 'finishing_qc',
    order: 6,
    label: 'Finishing & QC',
    shortLabel: 'QC',
    description: 'Pembersihan sisa benang, setrika uap, pemeriksaan kualitas jahitan, dan sortir ukuran.',
  },
  {
    id: 'pengemasan',
    order: 7,
    label: 'Pengemasan / Packing',
    shortLabel: 'Packing',
    description: 'Pengemasan polybag per sekolah, pelabelan kecamatan, dan siap distribusi.',
  },
];

export const PRODUCTION_STAGE_IDS: ProductionStageId[] = PRODUCTION_STAGES.map(
  (s) => s.id
);

export const DEFAULT_PRODUCTION_TARGET = KECAMATAN_RECAP_DATA.reduce(
  (sum, row) => sum + row.total,
  0
);

export function createDefaultStageState(
  targetQty: number = DEFAULT_PRODUCTION_TARGET
): ProductionStageState {
  return {
    status: 'belum',
    completedQty: 0,
    targetQty: Math.max(1, targetQty),
    pic: '',
    startDate: '',
    targetDate: '',
    note: '',
    updatedAt: '',
  };
}

export function createDefaultStagesMap(): ProductionStagesMap {
  return {
    persiapan_bahan: createDefaultStageState(),
    cutting: createDefaultStageState(),
    sablon_bordir: createDefaultStageState(),
    jahit: createDefaultStageState(),
    obras: createDefaultStageState(),
    finishing_qc: createDefaultStageState(),
    pengemasan: createDefaultStageState(),
  };
}

export function getStageProgressPct(state: ProductionStageState): number {
  if (state.status === 'selesai') return 100;
  if (state.targetQty <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((state.completedQty / state.targetQty) * 100)));
}
