'use client';
import { useI18n } from '@/lib/i18n';
import { Folder, Language, Numbering, Plus, Question, Quill, Save } from '../icons';

/** סרגל הפעולות הקבוע בצד ימין של החלון */

interface RailProps {
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onNumbering: () => void;
  onTypography: () => void;
  onHelp: () => void;
  saving?: boolean;
}

function RailButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className="rail-btn flex h-10 w-10 items-center justify-center rounded-md text-white/95
                 transition-colors hover:bg-white/20 active:bg-white/30"
    >
      {children}
    </button>
  );
}

export function Rail({
  onNew,
  onOpen,
  onSave,
  onNumbering,
  onTypography,
  onHelp,
  saving,
}: RailProps) {
  const { t } = useI18n();

  return (
    <nav className="rail flex w-[58px] shrink-0 flex-col items-center gap-1.5 bg-brand py-3">
      <RailButton label={t('rail.new')} onClick={onNew}>
        <Plus size={22} />
      </RailButton>
      <RailButton label={t('rail.open')} onClick={onOpen}>
        <Folder size={20} />
      </RailButton>
      <RailButton label={t('rail.save')} onClick={onSave}>
        <Save size={19} className={saving ? 'animate-pulse' : ''} />
      </RailButton>

      <span className="rail-divider my-1.5 h-px w-6 bg-white/45" />

      <RailButton label={t('rail.numbering')} onClick={onNumbering}>
        <Numbering size={22} />
      </RailButton>
      <RailButton label={t('rail.language')} onClick={onTypography}>
        <Language size={22} />
      </RailButton>

      <div className="flex-1" />

      <RailButton label={t('rail.help')} onClick={onHelp}>
        <Question size={22} />
      </RailButton>
      <Quill size={26} className="rail-mark mt-1 text-white/90" />
    </nav>
  );
}
