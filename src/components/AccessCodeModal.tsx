import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import {
  AccessStatus,
  claimAccessCode,
  fetchAccessStatus,
  verifyAccessCode,
} from '../services/accessAuth';

interface AccessCodeModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

export const AccessCodeModal: React.FC<AccessCodeModalProps> = ({
  open,
  onClose,
  onUnlocked,
}) => {
  const [status, setStatus] = useState<AccessStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [code, setCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setConfirmCode('');
    setShowCode(false);
    setError(null);
    setLoadingStatus(true);

    fetchAccessStatus()
      .then((res) => {
        setStatus(res);
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error ? err.message : 'Gagal memuat status akses.'
        );
      })
      .finally(() => {
        setLoadingStatus(false);
      });
  }, [open]);

  if (!open) return null;

  const needsServerEnv = Boolean(status?.needsServerEnv);
  const isFirstSetup =
    status !== null && !status.configured && !status.claimed && !needsServerEnv;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = code.trim();
    if (!trimmed) {
      setError('Masukkan kode akses terlebih dahulu.');
      return;
    }

    if (isFirstSetup) {
      if (trimmed.length < 6) {
        setError('Kode akses minimal 6 karakter.');
        return;
      }
      if (trimmed !== confirmCode.trim()) {
        setError('Konfirmasi kode akses tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const ok = isFirstSetup
        ? await claimAccessCode(trimmed)
        : await verifyAccessCode(trimmed);
      if (ok) {
        onUnlocked();
      } else {
        setError('Akses edit tidak dapat diaktifkan.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi kode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 no-print">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="access-code-modal-title"
        className="bg-slate-900 border border-slate-700 rounded-lg max-w-md w-full p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md shrink-0 bg-blue-950/80 text-blue-400 border border-blue-900/60">
              {isFirstSetup ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3
                id="access-code-modal-title"
                className="text-sm font-semibold text-slate-100"
              >
                {isFirstSetup
                  ? 'Atur Kode Akses Edit'
                  : 'Buka Akses Edit Data'}
              </h3>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {needsServerEnv
                  ? 'Variabel lingkungan ACCESS_CODE belum diatur di server deployment.'
                  : isFirstSetup
                  ? 'Atur kode akses rahasia pertama kali (minimal 6 karakter) untuk mengaktifkan fitur ubah ceklis, petugas, tanggal, dan catatan.'
                  : 'Masukkan kode akses rahasia untuk membuka kunci edit ceklis, petugas, tanggal, dan catatan sekolah.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-100 rounded"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loadingStatus ? (
          <div className="py-4 text-xs text-slate-400 text-center">
            Memeriksa status akses...
          </div>
        ) : needsServerEnv ? (
          <div className="space-y-4">
            <div className="bg-amber-950/50 border border-amber-700/70 rounded-md px-3.5 py-3 text-xs text-amber-100 leading-relaxed">
              Tambahkan variabel <span className="font-mono font-semibold text-white">ACCESS_CODE</span> di menu{' '}
              <span className="font-semibold text-white">Cloudflare Pages / Vercel → Settings → Environment Variables</span>, lalu lakukan{' '}
              <span className="font-semibold text-white">Redeploy</span> agar kode akses dapat diverifikasi.
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="secret-access-code"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                {isFirstSetup ? 'Kode Akses Rahasia Baru' : 'Kode Akses Rahasia'}
              </label>
              <div className="relative">
                <input
                  id="secret-access-code"
                  type={showCode ? 'text' : 'password'}
                  autoFocus
                  autoComplete="off"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Masukkan kode akses"
                  className="w-full pr-10 pl-3 py-2 text-sm font-mono tracking-wider bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200"
                  aria-label={showCode ? 'Sembunyikan kode' : 'Tampilkan kode'}
                >
                  {showCode ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isFirstSetup && (
              <div>
                <label
                  htmlFor="confirm-secret-access-code"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Konfirmasi Kode Akses
                </label>
                <input
                  id="confirm-secret-access-code"
                  type={showCode ? 'text' : 'password'}
                  autoComplete="off"
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value)}
                  placeholder="Ulangi kode akses"
                  className="w-full px-3 py-2 text-sm font-mono tracking-wider bg-slate-950 border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {error && (
              <div className="bg-red-950/70 border border-red-800/80 rounded-md px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-500 disabled:opacity-60 transition-colors"
              >
                {submitting
                  ? 'Memproses...'
                  : isFirstSetup
                  ? 'Simpan & Buka Edit'
                  : 'Buka Akses Edit'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
