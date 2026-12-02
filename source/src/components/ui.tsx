import type { ReactNode } from 'react';

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="tw-flex tw-flex-col tw-gap-2.5" aria-label={title}>
      <div className="tw-flex tw-items-center tw-justify-between tw-px-0.5">
        <h3 className="sub" style={{ margin: 0 }}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'app-card ' + className}>{children}</div>;
}

export function Kpi({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon?: ReactNode }) {
  return (
    <div className="app-card tw-flex tw-flex-col tw-gap-1 tw-p-3" role="group" aria-label={label + ': ' + value}>
      <span className="tw-flex tw-items-center tw-gap-1.5 tw-text-[12px] tw-font-extrabold tw-uppercase tw-tracking-wide app-muted">
        {icon}{label}
      </span>
      <b className="tw-text-[22px] tw-font-black tw-leading-tight">{value}</b>
      {hint && <span className="tw-text-[12px] app-muted">{hint}</span>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="app-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value}
          className={'app-seg-btn' + (value === o.value ? ' is-active' : '')} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RowButton({ icon, title, desc, onClick, danger, disabled }: { icon: ReactNode; title: string; desc?: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={'app-row' + (danger ? ' is-danger' : '')} onClick={onClick} disabled={disabled}>
      <span className="app-row-icon" aria-hidden="true">{icon}</span>
      <span className="tw-flex tw-flex-col tw-text-left tw-min-w-0">
        <b className="tw-text-[16px]">{title}</b>
        {desc && <small className="tw-text-[13px] app-muted">{desc}</small>}
      </span>
    </button>
  );
}
