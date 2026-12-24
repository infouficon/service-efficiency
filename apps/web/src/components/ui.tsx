import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { toggleOption } from '../features/session/workflow';

export function Modal({
  title,
  isOpen = true,
  onClose,
  children,
  maxWidth,
  footer,
  closeOnBackdropClick = true,
  showCloseButton = true,
  closeOnEscape = true,
}: {
  title: ReactNode;
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  footer?: ReactNode;
  closeOnBackdropClick?: boolean;
  showCloseButton?: boolean;
  closeOnEscape?: boolean;
}) {
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (closeOnBackdropClick && e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="modal-box" style={maxWidth ? { maxWidth } : undefined}>
        <div className="modal-header">
          <h2 id="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {title}
          </h2>
          {showCloseButton && (
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="ปิด"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : '';
  const classes = `button ${variant} ${sizeClass} ${className}`.trim();
  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}
export function Panel({
  title,
  eyebrow,
  children,
}: {
  title?: ReactNode;
  eyebrow?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
/** Tick boxes for "any of these"; tapping a ticked one again takes it off. */
export function Choices({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div className="choices">
      {options.map((option) => (
        <label
          className={`choice ${value.includes(option) ? 'selected' : ''}`}
          key={option}
        >
          <input
            type="checkbox"
            checked={value.includes(option)}
            onChange={() => onChange(toggleOption(value, option))}
          />
          <span>{option}</span>
        </label>
      ))}
    </div>
  );
}
export function MultiSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <Choices options={options} value={value} onChange={onChange} />
    </fieldset>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? 'error' : ''}`}
      role={error ? 'alert' : 'status'}
    >
      {children}
    </div>
  );
}

/** SES-54 / SES-64: the switch for a page's voice alert (stockVoiceAlert.ts). */
export function VoiceToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      className="tab-btn voice-toggle"
      aria-pressed={on}
      aria-label={on ? 'เสียงแจ้งเตือน: เปิด' : 'เสียงแจ้งเตือน: ปิด'}
      onClick={onToggle}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="voice-toggle-text">{on ? 'เสียงแจ้งเตือน: เปิด' : 'เสียงแจ้งเตือน: ปิด'}</span>
    </button>
  );
}
