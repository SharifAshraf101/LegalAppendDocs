'use client';
import { WEB } from '@/lib/client/transport';
import { useI18n } from '@/lib/i18n';
import { Maximize, Minimize, Quill, X } from '../icons';
import { useToast } from '../Toasts';

/**
 * שורת הכותרת של החלון. שם האפליקציה בצד ההתחלה של השורה — מימין
 * בעברית ובערבית, משמאל באנגלית — וכפתורי החלון בקצה הנגדי.
 *
 * בהרצה כאפליקציית שולחן עבודה או כחלון עצמאי הכפתורים פועלים;
 * בלשונית דפדפן רגילה הסגירה חסומה על ידי הדפדפן. בגרסת הדפדפן המערכת
 * מוצגת בתוך מערכת אחרת, שאינה חלון משלה, ולכן הכפתורים אינם מוצגים.
 */
export function TitleBar({
  subtitle,
  onSubtitleClick,
}: {
  subtitle?: string;
  onSubtitleClick?: () => void;
}) {
  const toast = useToast();
  const { t } = useI18n();

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {
      toast.info(t('title.fullscreenBlocked'));
    });
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
  };

  const close = () => {
    window.close();
    // דפדפן מונע סגירת חלון שלא נפתח על ידי סקריפט
    window.setTimeout(() => toast.info(t('title.closeBlocked')), 120);
  };

  return (
    <header className="titlebar flex h-9 shrink-0 items-center justify-between border-b border-line bg-white/70 pe-1 ps-3">
      <div className="flex items-center gap-2">
        <Quill size={17} className="text-brand" />
        <span className="titlebar-name text-[13px] font-semibold">{t('app.name')}</span>
        {subtitle && (
          <button
            onClick={onSubtitleClick}
            disabled={!onSubtitleClick}
            title={onSubtitleClick ? t('title.editCase') : undefined}
            className="max-w-[42vw] truncate rounded px-1.5 py-0.5 text-[12px] text-ink-muted
                       enabled:hover:bg-black/5 enabled:hover:text-ink"
          >
            {subtitle}
          </button>
        )}
      </div>

      {!WEB && (
      <div className="flex items-center gap-1">
        <button
          onClick={exitFullscreen}
          className="rounded p-1.5 text-ink hover:bg-black/5"
          title={t('title.exitFullscreen')}
        >
          <Minimize size={15} />
        </button>
        <button
          onClick={enterFullscreen}
          className="rounded p-1.5 text-ink hover:bg-black/5"
          title={t('title.fullscreen')}
        >
          <Maximize size={15} />
        </button>
        <button onClick={close} className="rounded p-1.5 text-ink hover:bg-black/5" title={t('title.close')}>
          <X size={15} />
        </button>
      </div>
      )}
    </header>
  );
}
