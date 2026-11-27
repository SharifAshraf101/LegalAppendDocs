'use client';
import { Check } from '../icons';

/**
 * מתג הכללה עגול. הטקסט מימין והסימון משמאלו, כמקובל בממשק עברי.
 */
export function Toggle({
  label,
  checked,
  onChange,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      title={title ?? label}
      onClick={() => onChange(!checked)}
      className="group flex items-center gap-2 rounded px-1 py-1 text-[13px] text-ink transition-opacity"
    >
      <span className={checked ? '' : 'text-ink-muted'}>{label}</span>
      <span
        className={`toggle-box flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition-colors ${
          checked
            ? 'border-ink bg-ink text-white'
            : 'border-ink-faint bg-white text-transparent group-hover:border-ink-muted'
        }`}
      >
        <Check size={13} />
      </span>
    </button>
  );
}
