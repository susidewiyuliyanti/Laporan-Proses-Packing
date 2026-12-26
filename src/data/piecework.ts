export type WorkerStatus = 'aktif' | 'nonaktif' | 'dihapus';
export type PieceworkJobStatus = 'proses' | 'selesai' | 'dihapus';
export type PieceworkPaymentStatus = 'belum_bayar' | 'lunas';

export interface PieceworkWorker {
  workerId: string;
  name: string;
  role: string;
  defaultRate: number;
  status: WorkerStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface PieceworkLog {
  logId: string;
  workerId: string;
  workerName: string;
  jobType: string;
  description: string;
  dateIn: string;
  qtyIn: number;
  dateOut: string;
  qtyOut: number;
  unitPrice: number;
  paymentStatus: PieceworkPaymentStatus;
  status: PieceworkJobStatus;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export type PieceworkWorkerInput = Omit<PieceworkWorker, 'workerId' | 'createdAt' | 'updatedAt'>;
export type PieceworkLogInput = Omit<PieceworkLog, 'logId' | 'createdAt' | 'updatedAt'>;

export const PIECEWORK_LIMITS = {
  maxNameLen: 120,
  maxRoleLen: 80,
  maxJobTypeLen: 120,
  maxDescriptionLen: 200,
  maxDateLen: 20,
  maxNoteLen: 500,
  maxQty: 100000,
  maxPrice: 100000000,
} as const;

export const WORKER_ROLE_SUGGESTIONS: string[] = [
  'Persiapan Bahan',
  'Cutting / Potong',
  'Sablon / Bordir',
  'Jahit',
  'Obras',
  'Overdeck / Kumis',
  'Finishing & QC',
  'Pengemasan / Packing',
];

export const WORKER_STATUS_LABELS: Record<Exclude<WorkerStatus, 'dihapus'>, string> = {
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
};

export const JOB_STATUS_LABELS: Record<Exclude<PieceworkJobStatus, 'dihapus'>, string> = {
  proses: 'Proses',
  selesai: 'Selesai',
};

export const PAYMENT_STATUS_LABELS: Record<PieceworkPaymentStatus, string> = {
  belum_bayar: 'Belum Bayar',
  lunas: 'Lunas',
};

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function getLogTotalPayable(log: Pick<PieceworkLog, 'qtyOut' | 'unitPrice'>): number {
  return Math.max(0, log.qtyOut) * Math.max(0, log.unitPrice);
}

export function getLogEstimatedValue(log: Pick<PieceworkLog, 'qtyIn' | 'unitPrice'>): number {
  return Math.max(0, log.qtyIn) * Math.max(0, log.unitPrice);
}

export function getLogRemainingQty(log: Pick<PieceworkLog, 'qtyIn' | 'qtyOut'>): number {
  return Math.max(0, log.qtyIn - log.qtyOut);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDateId(value: string): string {
  if (!value) return '-';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
