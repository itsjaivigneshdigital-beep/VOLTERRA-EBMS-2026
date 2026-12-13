import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  disabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  disabled = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open || disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, disabled, onCancel]);

  if (!open) return null;

  const confirmClass =
    variant === 'danger'
      ? 'bg-[#EF4444] hover:bg-red-600 text-white'
      : variant === 'warning'
      ? 'bg-[#F59E0B] hover:bg-amber-600 text-[#101C2C]'
      : 'bg-[#101C2C] hover:bg-[#1B2A3B] text-white';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#101C2C]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white border border-[#E5EAF0] rounded-xl shadow-lg max-w-md w-full p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F4F7F8] border border-[#E5EAF0] flex items-center justify-center shrink-0">
              <AlertTriangle
                className={`w-4 h-4 ${
                  variant === 'danger'
                    ? 'text-[#EF4444]'
                    : variant === 'warning'
                    ? 'text-[#F59E0B]'
                    : 'text-[#101C2C]'
                }`}
              />
            </div>
            <h3
              id="confirm-dialog-title"
              className="text-base font-semibold text-[#172B3A]"
            >
              {title}
            </h3>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-[#718096] hover:text-[#172B3A] p-1 rounded transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#718096] mt-3 leading-relaxed">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#172B3A] bg-white border border-[#E5EAF0] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
