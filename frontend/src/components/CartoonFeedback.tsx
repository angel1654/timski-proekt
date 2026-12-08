import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function BouncyLoader({ label = 'Loading action...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-14">
      <div className="flex items-center gap-3">
        <span className="h-5 w-5 animate-bounce rounded-full border-[2.5px] border-slate-900 bg-[#FF4D6D] [animation-delay:-0.2s]" />
        <span className="h-5 w-5 animate-bounce rounded-full border-[2.5px] border-slate-900 bg-[#FFD43B] [animation-delay:-0.1s]" />
        <span className="h-5 w-5 animate-bounce rounded-full border-[2.5px] border-slate-900 bg-[#34D399]" />
      </div>
      <p className="font-display text-base font-bold text-slate-700">{label}</p>
    </div>
  );
}

export function EmptyStickerCard({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="comic-card flex flex-col items-center justify-center bg-[#FFFDF7] px-6 py-10 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#FFD43B] shadow-[3px_3px_0px_0px_#0f172a]">
        {icon}
      </div>
      <h3 className="font-display text-xl font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm font-semibold text-slate-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function InlineAlert({
  message,
  variant = 'error',
}: {
  message: string;
  variant?: 'error' | 'info';
}) {
  const styles =
    variant === 'error'
      ? 'bg-[#FFE4E6] text-slate-900'
      : 'bg-[#FEF3C7] text-slate-900';

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-2xl border-[2.5px] border-slate-900 px-4 py-3 text-sm font-extrabold shadow-[3px_3px_0px_0px_#0f172a] ${styles}`}
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 stroke-[2.5] text-[#E11D48]" />
      <span>{message}</span>
    </div>
  );
}

export function ComicModal({
  open,
  title,
  onClose,
  children,
  accentClass = 'bg-[#FFD43B]',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  accentClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-lg overflow-hidden rounded-3xl border-[3px] border-slate-900 bg-white shadow-[8px_8px_0px_0px_#0f172a]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between border-b-[3px] border-slate-900 px-5 py-4 ${accentClass}`}
        >
          <h3 className="font-display text-xl font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="comic-btn flex h-9 w-9 items-center justify-center bg-white text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-5 w-5 stroke-[2.5]" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
