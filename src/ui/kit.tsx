import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Toast } from '../state/useAppState';
import { TONE, Tone } from './meta';

// ---------------------------------------------------------------- Alttan açılan panel

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  tall?: boolean;
}

export const Sheet: React.FC<SheetProps> = ({ open, onClose, title, subtitle, children, footer, tall }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="sheet-open fixed inset-0 z-50 flex items-end sm:items-center justify-center no-print" role="dialog" aria-modal="true">
      <button type="button" aria-label="Kapat" className="anim-fade absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className={`anim-sheet relative w-full sm:max-w-md bg-canvas rounded-t-[28px] sm:rounded-[28px] shadow-card flex flex-col ${
          tall ? 'h-[92dvh]' : 'max-h-[92dvh]'
        }`}
      >
        <div className="pt-2.5 pb-1 flex justify-center sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-line" />
        </div>
        {(title || subtitle) && (
          <div className="flex items-start gap-3 px-5 pt-2 pb-3">
            <div className="min-w-0 flex-1">
              {title && <h2 className="text-lg font-extrabold text-ink leading-tight">{title}</h2>}
              {subtitle && <p className="text-sm text-muted mt-0.5">{subtitle}</p>}
            </div>
            <IconButton label="Kapat" onClick={onClose}>
              <X className="w-5 h-5" />
            </IconButton>
          </div>
        )}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
        {footer && <div className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.875rem)] border-t border-line bg-canvas rounded-b-none sm:rounded-b-[28px]">{footer}</div>}
        {!footer && <div className="pb-[env(safe-area-inset-bottom)]" />}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Düğmeler

type BtnVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'outline';

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'md' | 'lg' | 'sm'; block?: boolean; icon?: React.ReactNode }
> = ({ variant = 'primary', size = 'md', block, icon, className = '', children, ...rest }) => {
  const v = {
    primary: 'bg-primary text-primary-ink shadow-card',
    soft: 'bg-primary-soft text-primary-strong',
    ghost: 'bg-transparent text-ink-2',
    danger: 'bg-rose-soft text-rose',
    outline: 'bg-card text-ink border border-line',
  }[variant];
  const s = { sm: 'h-9 px-3.5 text-sm', md: 'h-11 px-4 text-[15px]', lg: 'h-13 px-5 text-base' }[size];
  return (
    <button
      type="button"
      {...rest}
      className={`${v} ${s} ${block ? 'w-full' : ''} inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition active:scale-[0.97] disabled:opacity-50 disabled:active:scale-100 ${className}`}
    >
      {icon}
      {children}
    </button>
  );
};

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({ label, className = '', children, ...rest }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...rest}
    className={`h-10 w-10 shrink-0 rounded-full bg-card-2 text-ink-2 flex items-center justify-center transition active:scale-90 ${className}`}
  >
    {children}
  </button>
);

// ---------------------------------------------------------------- Yüzeyler

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { pad?: boolean }> = ({ pad = true, className = '', ...rest }) => (
  <div {...rest} className={`bg-card rounded-3xl shadow-card ${pad ? 'p-4' : ''} ${className}`} />
);

export const SectionTitle: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => (
  <div className="flex items-center justify-between px-1 mt-6 mb-2.5">
    <h3 className="text-[13px] font-extrabold uppercase tracking-wider text-muted">{children}</h3>
    {action}
  </div>
);

export const Pill: React.FC<{ tone?: Tone; children: React.ReactNode; className?: string }> = ({ tone = 'neutral', children, className = '' }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-xs font-bold ${TONE[tone].soft} ${TONE[tone].text} ${className}`}>{children}</span>
);

export const Empty: React.FC<{ emoji: string; title: string; text?: string; action?: React.ReactNode }> = ({ emoji, title, text, action }) => (
  <div className="text-center py-10 px-6">
    <div className="text-4xl mb-3">{emoji}</div>
    <p className="font-extrabold text-ink">{title}</p>
    {text && <p className="text-sm text-muted mt-1">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

// ---------------------------------------------------------------- Form parçaları

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-[13px] font-bold text-ink-2 mb-1.5 px-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-muted mt-1 px-1">{hint}</span>}
  </label>
);

export const inputClass =
  'w-full h-12 px-4 rounded-2xl bg-card border border-line text-ink font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 transition placeholder:text-muted/70';

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex p-1 rounded-2xl bg-card-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 h-10 rounded-xl text-sm font-bold transition ${
            value === o.value ? 'bg-card text-ink shadow-card' : 'text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }> = ({ checked, onChange, label, hint }) => (
  <button type="button" onClick={() => onChange(!checked)} className="w-full flex items-center gap-3 text-left py-1">
    <span className="flex-1 min-w-0">
      <span className="block font-bold text-ink">{label}</span>
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </span>
    <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-primary' : 'bg-line'}`}>
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </span>
  </button>
);

// ---------------------------------------------------------------- Bildirimler

export const Toasts: React.FC<{ toasts: Toast[] }> = ({ toasts }) => (
  <div className="fixed top-0 inset-x-0 z-[60] flex flex-col items-center gap-2 pt-[calc(env(safe-area-inset-top)+0.75rem)] px-4 pointer-events-none no-print">
    {toasts.map((t) => (
      <div
        key={t.id}
        role="status"
        className={`anim-toast max-w-sm w-full sm:w-auto px-4 py-3 rounded-2xl shadow-card text-sm font-bold ${
          t.kind === 'ok' ? 'bg-ink text-canvas' : 'bg-rose text-white'
        }`}
      >
        {t.text}
      </div>
    ))}
  </div>
);
