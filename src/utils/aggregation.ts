import {
  KECAMATAN_LIST,
  SIZE_ORDER,
  SizeCode,
  UniformRecord,
} from '../data/uniformData';
import {
  ChecklistStore,
  SchoolCheckSummary,
  SchoolDeliveryMeta,
  SchoolGroup,
} from '../types/delivery';

function emptySizeRecord(): Record<SizeCode, number> {
  return { S: 0, M: 0, L: 0, XL: 0, XXL: 0 };
}

export function buildSchoolGroups(records: UniformRecord[]): SchoolGroup[] {
  const map = new Map<string, SchoolGroup>();

  for (const rec of records) {
    const schoolId = `${rec.kecamatan}__${rec.namaSekolah}`;
    let group = map.get(schoolId);

    if (!group) {
      group = {
        polybagNumber: 0,
        schoolId,
        kecamatan: rec.kecamatan,
        namaSekolah: rec.namaSekolah,
        npsn: rec.npsn,
        bentukPendidikan: rec.bentukPendidikan,
        desa: rec.desa,
        kelompokList: [],
        records: [],
        totalLaki: 0,
        totalPerempuan: 0,
        totalBuffer: 0,
        totalJumlah: 0,
        totalKirim: 0,
        sizeTotals: emptySizeRecord(),
        bufferBySize: emptySizeRecord(),
        maleBySize: emptySizeRecord(),
        femaleBySize: emptySizeRecord(),
      };
      map.set(schoolId, group);
    }

    if (!group.npsn && rec.npsn) {
      group.npsn = rec.npsn;
    }
    if (!group.desa && rec.desa) {
      group.desa = rec.desa;
    }
    if (!group.kelompokList.includes(rec.kelompok)) {
      group.kelompokList.push(rec.kelompok);
    }

    group.records.push(rec);
    group.totalJumlah += rec.jumlah;
    group.totalBuffer += rec.buffer;
    group.totalKirim += rec.jumlah + rec.buffer;
    group.sizeTotals[rec.ukuran] += rec.jumlah;
    group.bufferBySize[rec.ukuran] += rec.buffer;

    if (rec.jenisKelamin === 'Laki-laki') {
      group.totalLaki += rec.jumlah;
      group.maleBySize[rec.ukuran] += rec.jumlah;
    } else {
      group.totalPerempuan += rec.jumlah;
      group.femaleBySize[rec.ukuran] += rec.jumlah;
    }
  }

  const ordered = Array.from(map.values()).sort((a, b) => {
    return (
      KECAMATAN_LIST.indexOf(a.kecamatan) -
      KECAMATAN_LIST.indexOf(b.kecamatan)
    );
  });

  ordered.forEach((group, index) => {
    group.polybagNumber = index + 1;
  });

  return ordered;
}

export function getSchoolCheckSummary(
  school: SchoolGroup,
  checkedIds: Record<string, boolean>
): SchoolCheckSummary {
  let checkedCount = 0;
  let checkedQty = 0;
  let checkedLaki = 0;
  let checkedPerempuan = 0;

  for (const rec of school.records) {
    if (checkedIds[rec.id]) {
      checkedCount += 1;
      checkedQty += rec.jumlah + rec.buffer;
      if (rec.jenisKelamin === 'Laki-laki') {
        checkedLaki += rec.jumlah;
      } else {
        checkedPerempuan += rec.jumlah;
      }
    }
  }

  const totalCount = school.records.length;
  const status =
    checkedCount === 0
      ? 'pending'
      : checkedCount === totalCount
      ? 'done'
      : 'partial';

  return {
    status,
    checkedCount,
    totalCount,
    checkedQty,
    totalQty: school.totalKirim,
    checkedLaki,
    checkedPerempuan,
  };
}

export function formatNumber(n: number): string {
  return n.toLocaleString('id-ID');
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSchoolsToCsv(
  schools: SchoolGroup[],
  checkedIds: Record<string, boolean>,
  schoolMeta: Record<string, SchoolDeliveryMeta>
): void {
  const headers = [
    'No Polybag',
    'Kecamatan',
    'Nama Sekolah',
    'Bentuk Pendidikan',
    'NPSN',
    'Desa',
    'Kelompok',
    'Laki-laki',
    'Perempuan',
    ...SIZE_ORDER.map((s) => `Size ${s}`),
    'Buffer',
    'Total Jumlah',
    'Total Packing (Termasuk Buffer)',
    'Status Packing',
    'Item Terceklis',
    'PIC Packing',
    'Tanggal Packing',
    'Catatan Packing',
  ];

  const rows = schools.map((school) => {
    const summary = getSchoolCheckSummary(school, checkedIds);
    const meta = schoolMeta[school.schoolId];
    const statusLabel =
      summary.status === 'done'
        ? 'Siap Kirim'
        : summary.status === 'partial'
        ? 'Proses Packing'
        : 'Belum Packing';

    return [
      school.polybagNumber,
      school.kecamatan,
      school.namaSekolah,
      school.bentukPendidikan,
      school.npsn || '-',
      school.desa,
      school.kelompokList.join('; '),
      school.totalLaki,
      school.totalPerempuan,
      ...SIZE_ORDER.map((s) => school.sizeTotals[s]),
      school.totalBuffer,
      school.totalJumlah,
      school.totalKirim,
      statusLabel,
      `${summary.checkedCount}/${summary.totalCount}`,
      meta?.penerima || '',
      meta?.tanggal || '',
      meta?.catatan || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-packing-siap-kirim-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportItemsToCsv(
  records: UniformRecord[],
  checkedIds: Record<string, boolean>,
  schoolMeta: Record<string, SchoolDeliveryMeta>
): void {
  const headers = [
    'No',
    'Kecamatan',
    'Nama Sekolah',
    'NPSN',
    'Bentuk Pendidikan',
    'Desa',
    'Kelompok',
    'Jenis Kelamin',
    'Ukuran',
    'Jumlah',
    'Buffer',
    'Total',
    'Status Packing',
    'PIC Packing',
    'Tanggal Packing',
    'Catatan Packing',
  ];

  const rows = records.map((rec, idx) => {
    const schoolId = `${rec.kecamatan}__${rec.namaSekolah}`;
    const meta = schoolMeta[schoolId];
    return [
      idx + 1,
      rec.kecamatan,
      rec.namaSekolah,
      rec.npsn || '-',
      rec.bentukPendidikan,
      rec.desa,
      rec.kelompok,
      rec.jenisKelamin,
      rec.ukuran,
      rec.jumlah,
      rec.buffer,
      rec.jumlah + rec.buffer,
      checkedIds[rec.id] ? 'Siap Kirim' : 'Belum Packing',
      meta?.penerima || '',
      meta?.tanggal || '',
      meta?.catatan || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rincian-packing-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(store: ChecklistStore): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `backup-ceklis-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportKecamatanRecapToCsv(
  rows: Array<{
    kecamatan: string;
    male: Record<SizeCode, number>;
    maleTotal: number;
    female: Record<SizeCode, number>;
    femaleTotal: number;
    total: number;
  }>
): void {
  const headers = [
    'Kecamatan',
    ...SIZE_ORDER.map((s) => `Laki-laki ${s}`),
    'Total Laki-laki',
    ...SIZE_ORDER.map((s) => `Perempuan ${s}`),
    'Total Perempuan',
    'TOTAL',
  ];

  const csvRows = rows
    .filter((r) => r.total > 0)
    .map((r) => [
      r.kecamatan,
      ...SIZE_ORDER.map((s) => r.male[s]),
      r.maleTotal,
      ...SIZE_ORDER.map((s) => r.female[s]),
      r.femaleTotal,
      r.total,
    ]);

  const totals = rows.reduce(
    (acc, r) => {
      for (const s of SIZE_ORDER) {
        acc.male[s] += r.male[s];
        acc.female[s] += r.female[s];
      }
      acc.maleTotal += r.maleTotal;
      acc.femaleTotal += r.femaleTotal;
      acc.total += r.total;
      return acc;
    },
    {
      male: emptySizeRecord(),
      female: emptySizeRecord(),
      maleTotal: 0,
      femaleTotal: 0,
      total: 0,
    }
  );

  csvRows.push([
    'TOTAL',
    ...SIZE_ORDER.map((s) => totals.male[s]),
    totals.maleTotal,
    ...SIZE_ORDER.map((s) => totals.female[s]),
    totals.femaleTotal,
    totals.total,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...csvRows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rekap-kecamatan-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportProductionStagesToCsv(
  stages: Record<
    string,
    {
      status: string;
      completedQty: number;
      targetQty: number;
      pic: string;
      startDate: string;
      targetDate: string;
      note: string;
      updatedAt: string;
    }
  >,
  definitions: Array<{ id: string; order: number; label: string }>
): void {
  const statusLabels: Record<string, string> = {
    belum: 'Belum Mulai',
    proses: 'Sedang Proses',
    selesai: 'Selesai',
  };

  const headers = [
    'No',
    'Tahap Produksi',
    'Status',
    'Selesai (pcs)',
    'Target (pcs)',
    'Progres (%)',
    'PIC',
    'Tanggal Mulai',
    'Target Selesai',
    'Catatan',
    'Terakhir Diperbarui',
  ];

  const rows = definitions.map((def) => {
    const s = stages[def.id];
    const pct =
      s.status === 'selesai'
        ? 100
        : s.targetQty > 0
        ? Math.min(100, Math.max(0, Math.round((s.completedQty / s.targetQty) * 100)))
        : 0;
    return [
      def.order,
      def.label,
      statusLabels[s.status] || s.status,
      s.completedQty,
      s.targetQty,
      pct,
      s.pic || '',
      s.startDate || '',
      s.targetDate || '',
      s.note || '',
      s.updatedAt || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `monitoring-proses-produksi-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPieceworkLogsToCsv(
  logs: Array<{
    dateIn: string;
    dateOut: string;
    workerName: string;
    jobType: string;
    description: string;
    qtyIn: number;
    qtyOut: number;
    unitPrice: number;
    status: string;
    paymentStatus: string;
    note: string;
  }>
): void {
  const statusLabels: Record<string, string> = {
    proses: 'Proses',
    selesai: 'Selesai',
  };
  const payLabels: Record<string, string> = {
    belum_bayar: 'Belum Bayar',
    lunas: 'Lunas',
  };

  const headers = [
    'No',
    'Tanggal In',
    'Tanggal Out',
    'Nama Pekerja',
    'Jenis Pekerjaan',
    'Rincian / Batch',
    'Qty In (pcs)',
    'Qty Out (pcs)',
    'Sisa (pcs)',
    'Harga / pcs (Rp)',
    'Total Upah Out (Rp)',
    'Estimasi Total In (Rp)',
    'Status Kerja',
    'Status Pembayaran',
    'Catatan',
  ];

  const rows = logs.map((log, idx) => {
    const qtyIn = Math.max(0, log.qtyIn);
    const qtyOut = Math.max(0, log.qtyOut);
    const remaining = Math.max(0, qtyIn - qtyOut);
    const unitPrice = Math.max(0, log.unitPrice);
    return [
      idx + 1,
      log.dateIn || '',
      log.dateOut || '',
      log.workerName,
      log.jobType,
      log.description || '',
      qtyIn,
      qtyOut,
      remaining,
      unitPrice,
      qtyOut * unitPrice,
      qtyIn * unitPrice,
      statusLabels[log.status] || log.status,
      payLabels[log.paymentStatus] || log.paymentStatus,
      log.note || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pekerja-borongan-seragam-paud-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


