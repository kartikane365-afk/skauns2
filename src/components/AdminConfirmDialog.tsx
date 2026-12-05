import { useEffect } from 'react';

export interface ConfirmDialogRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  onConfirm: () => Promise<void> | void;
}

interface AdminConfirmDialogProps {
  request: ConfirmDialogRequest | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function AdminConfirmDialog({
  request,
  busy = false,
  onCancel,
  onConfirm,
}: AdminConfirmDialogProps) {
  useEffect(() => {
    if (!request) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [request, busy, onCancel]);

  if (!request) return null;

  const isDanger = (request.tone ?? 'danger') === 'danger';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-dialog-title"
      aria-describedby="admin-confirm-dialog-message"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-white border-2 border-black shadow-2xl p-6 font-mono text-xs space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-1.5">
          <span
            className={`inline-block text-[9px] uppercase tracking-[0.22em] font-bold px-2 py-0.5 border ${
              isDanger
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
          >
            {isDanger ? 'Confirm Deletion' : 'Confirm Action'}
          </span>
          <h3
            id="admin-confirm-dialog-title"
            className="font-syne font-black text-lg uppercase tracking-tight text-dark"
          >
            {request.title}
          </h3>
          <p
            id="admin-confirm-dialog-message"
            className="text-[12px] text-dark/70 leading-relaxed"
          >
            {request.message}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-black/10">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="border border-black/30 px-4 py-2 text-[11px] uppercase font-bold text-dark hover:border-black transition-colors disabled:opacity-40 cursor-pointer"
          >
            {request.cancelLabel || 'Cancel'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`px-5 py-2 text-[11px] uppercase font-black tracking-wider text-white transition-colors disabled:opacity-50 cursor-pointer ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-black hover:bg-black/85'
            }`}
          >
            {busy ? 'Processing…' : request.confirmLabel || 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
