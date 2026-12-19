import { Kecamatan, SizeCode, UniformRecord } from '../data/uniformData';

export type CheckStatus = 'done' | 'partial' | 'pending';

export interface SchoolGroup {
  polybagNumber: number;
  schoolId: string;
  kecamatan: Kecamatan;
  namaSekolah: string;
  npsn: string;
  bentukPendidikan: string;
  desa: string;
  kelompokList: string[];
  records: UniformRecord[];
  totalLaki: number;
  totalPerempuan: number;
  totalBuffer: number;
  totalJumlah: number;
  totalKirim: number;
  sizeTotals: Record<SizeCode, number>;
  bufferBySize: Record<SizeCode, number>;
  maleBySize: Record<SizeCode, number>;
  femaleBySize: Record<SizeCode, number>;
}

export interface SchoolDeliveryMeta {
  penerima: string;
  tanggal: string;
  catatan: string;
  updatedAt: string;
}

export interface ChecklistStore {
  checkedIds: Record<string, boolean>;
  schoolMeta: Record<string, SchoolDeliveryMeta>;
}

export interface SchoolCheckSummary {
  status: CheckStatus;
  checkedCount: number;
  totalCount: number;
  checkedQty: number;
  totalQty: number;
  checkedLaki: number;
  checkedPerempuan: number;
}
