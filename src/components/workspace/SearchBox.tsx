'use client';
import { useEffect, useRef, useState } from 'react';
import { Search, X } from '../icons';

/** חיפוש מתקפל בשורת הכותרת של מקטע */
export function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  if (!open && !value) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded p-1.5 text-ink hover:bg-black/5"
        title="חיפוש"
        aria-label="חיפוש"
      >
        <Search size={19} />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <input
        ref={input}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            setOpen(false);
          }
        }}
        className="field h-8 w-52 text-[12px]"
      />
      <button
        onClick={() => {
          onChange('');
          setOpen(false);
        }}
        className="rounded p-1 text-ink-muted hover:bg-black/5"
        aria-label="נקה חיפוש"
      >
        <X size={15} />
      </button>
    </div>
  );
}
