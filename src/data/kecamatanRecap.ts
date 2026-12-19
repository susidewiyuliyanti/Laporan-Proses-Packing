import { SizeCode } from './uniformData';

export interface KecamatanRecapEntry {
  kecamatan: string;
  hasSchoolDetail: boolean;
  male: Record<SizeCode, number>;
  female: Record<SizeCode, number>;
  maleTotal: number;
  femaleTotal: number;
  total: number;
}

interface RawKecamatanRecap {
  kecamatan: string;
  hasSchoolDetail: boolean;
  male: Record<SizeCode, number>;
  female: Record<SizeCode, number>;
}

const RAW_KECAMATAN_RECAP: RawKecamatanRecap[] = [
  {
    kecamatan: 'Batu Ampar',
    hasSchoolDetail: false,
    male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  },
  {
    kecamatan: 'Bengalon',
    hasSchoolDetail: true,
    male: { S: 8, M: 106, L: 201, XL: 275, XXL: 23 },
    female: { S: 17, M: 130, L: 201, XL: 257, XXL: 10 },
  },
  {
    kecamatan: 'Busang',
    hasSchoolDetail: false,
    male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  },
  {
    kecamatan: 'Muara Bengkal',
    hasSchoolDetail: false,
    male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  },
  {
    kecamatan: 'Muara Wahau',
    hasSchoolDetail: false,
    male: { S: 6, M: 53, L: 217, XL: 96, XXL: 18 },
    female: { S: 3, M: 64, L: 201, XL: 88, XXL: 14 },
  },
  {
    kecamatan: 'Rantau Pulung',
    hasSchoolDetail: false,
    male: { S: 2, M: 42, L: 106, XL: 136, XXL: 25 },
    female: { S: 1, M: 61, L: 79, XL: 134, XXL: 3 },
  },
  {
    kecamatan: 'Sandaran',
    hasSchoolDetail: false,
    male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  },
  {
    kecamatan: 'Sangatta Selatan',
    hasSchoolDetail: true,
    male: { S: 29, M: 68, L: 125, XL: 114, XXL: 24 },
    female: { S: 19, M: 57, L: 110, XL: 93, XXL: 16 },
  },
  {
    kecamatan: 'Sangatta Utara',
    hasSchoolDetail: true,
    male: { S: 94, M: 484, L: 609, XL: 489, XXL: 75 },
    female: { S: 99, M: 492, L: 741, XL: 467, XXL: 51 },
  },
  {
    kecamatan: 'Sangkulirang',
    hasSchoolDetail: false,
    male: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
    female: { S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  },
  {
    kecamatan: 'Telen',
    hasSchoolDetail: false,
    male: { S: 22, M: 24, L: 42, XL: 22, XXL: 4 },
    female: { S: 20, M: 34, L: 32, XL: 24, XXL: 7 },
  },
  {
    kecamatan: 'Teluk Pandan',
    hasSchoolDetail: false,
    male: { S: 7, M: 42, L: 82, XL: 50, XXL: 4 },
    female: { S: 9, M: 52, L: 55, XL: 41, XXL: 0 },
  },
];

function sumSizes(rec: Record<SizeCode, number>): number {
  return rec.S + rec.M + rec.L + rec.XL + rec.XXL;
}

// Hanya menampilkan kecamatan dengan nilai total > 0
export const KECAMATAN_RECAP_DATA: KecamatanRecapEntry[] = RAW_KECAMATAN_RECAP
  .map((row) => {
    const maleTotal = sumSizes(row.male);
    const femaleTotal = sumSizes(row.female);
    return {
      ...row,
      maleTotal,
      femaleTotal,
      total: maleTotal + femaleTotal,
    };
  })
  .filter((row) => row.total > 0);
