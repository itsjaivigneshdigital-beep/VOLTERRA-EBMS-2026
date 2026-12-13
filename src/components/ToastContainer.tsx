import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useVolterraStore } from '../hooks/useVolterraStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useVolterraStore();

  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
          ) : toast.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#172B3A] shrink-0 mt-0.5" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white border border-[#E5EAF0] rounded-lg shadow-md px-4 py-3 flex items-start gap-3 transition-all duration-150"
          >
            {icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#172B3A] leading-snug">
                {toast.title}
              </p>
              {toast.description && (
                <p className="text-xs text-[#718096] mt-0.5 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#718096] hover:text-[#172B3A] p-0.5 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
