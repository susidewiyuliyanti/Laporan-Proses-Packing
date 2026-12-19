import React from 'react';
import { SchoolGroup } from '../types/delivery';
import { formatNumber, getSchoolCheckSummary } from '../utils/aggregation';

interface KpiStripProps {
  schools: SchoolGroup[];
  checkedIds: Record<string, boolean>;
  scopeLabel: string;
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  schools,
  checkedIds,
  scopeLabel,
}) => {
  let doneSchools = 0;
  let partialSchools = 0;
  let totalKirim = 0;
  let checkedKirim = 0;
  let totalLaki = 0;
  let checkedLaki = 0;
  let totalPerempuan = 0;
  let checkedPerempuan = 0;
  let totalBuffer = 0;

  for (const school of schools) {
    const sum = getSchoolCheckSummary(school, checkedIds);
    if (sum.status === 'done') doneSchools += 1;
    else if (sum.status === 'partial') partialSchools += 1;

    totalKirim += school.totalKirim;
    checkedKirim += sum.checkedQty;
    totalLaki += school.totalLaki;
    checkedLaki += sum.checkedLaki;
    totalPerempuan += school.totalPerempuan;
    checkedPerempuan += sum.checkedPerempuan;
    totalBuffer += school.totalBuffer;
  }

  const schoolPct =
    schools.length > 0 ? Math.round((doneSchools / schools.length) * 100) : 0;
  const qtyPct = totalKirim > 0 ? Math.round((checkedKirim / totalKirim) * 100) : 0;
  const lakiPct = totalLaki > 0 ? Math.round((checkedLaki / totalLaki) * 100) : 0;
  const perempuanPct =
    totalPerempuan > 0 ? Math.round((checkedPerempuan / totalPerempuan) * 100) : 0;

  return (
    <section aria-label="Ringkasan Packing dan Siap Kirim">
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-800 bg-slate-900 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400 truncate">
            Sekolah Siap Kirim ({scopeLabel})
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-white font-mono tabular-nums">
              {formatNumber(doneSchools)}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">
              / {formatNumber(schools.length)} sekolah
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className="font-medium text-emerald-400">{schoolPct}% siap kirim</span>
            {partialSchools > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400">{partialSchools} proses packing</span>
              </>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400 truncate">
            Total Seragam Siap Kirim
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-white font-mono tabular-nums">
              {formatNumber(checkedKirim)}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">
              / {formatNumber(totalKirim)} pcs
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className="font-medium text-blue-400">{qtyPct}% terpacking</span>
            {totalBuffer > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>termasuk {formatNumber(totalBuffer)} buffer</span>
              </>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400 truncate">
            Seragam Laki-laki
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-white font-mono tabular-nums">
              {formatNumber(checkedLaki)}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">
              / {formatNumber(totalLaki)} pcs
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className="font-medium text-slate-200">{lakiPct}% siap kirim</span>
            <span aria-hidden="true">·</span>
            <span>Sisa {formatNumber(totalLaki - checkedLaki)}</span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-400 truncate">
            Seragam Perempuan
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-white font-mono tabular-nums">
              {formatNumber(checkedPerempuan)}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">
              / {formatNumber(totalPerempuan)} pcs
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span className="font-medium text-slate-200">{perempuanPct}% siap kirim</span>
            <span aria-hidden="true">·</span>
            <span>Sisa {formatNumber(totalPerempuan - checkedPerempuan)}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
