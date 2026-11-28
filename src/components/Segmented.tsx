"use client";

export function Segmented<T extends string>({ value, onChange, options, label, fill }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; fill?: boolean;
}) {
  return (
    <div className={`seg${fill ? " fill" : ""}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
