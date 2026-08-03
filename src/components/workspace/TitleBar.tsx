'use client';
import { Maximize, Minimize, Quill, X } from '../icons';
import { useToast } from '../Toasts';

/**
 * שורת הכותרת של החלון. בהרצה כאפליקציית שולחן עבודה או כחלון עצמאי
 * הכפתורים פועלים; בלשונית דפדפן רגילה הסגירה חסומה על ידי הדפדפן.
 */
export function TitleBar({
  subtitle,
  onSubtitleClick,
}: {
  subtitle?: string;
  onSubtitleClick?: () => void;
}) {
  const toast = useToast();

  const enterFullscreen = () => {
    document.documentElement.requestFullscreen?.().catch(() => {
      toast.info('הדפדפן חסם את המעבר למסך מלא.');
    });
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
  };

  const close = () => {
    window.close();
    // דפדפן מונע סגירת חלון שלא נפתח על ידי סקריפט
    window.setTimeout(() => toast.info('סגירת החלון אפשרית רק בהרצה כאפליקציה.'), 120);
  };

  return (
    <header className="flex h-9 shrink-0 items-center justify-between border-b border-line bg-white/70 pl-1 pr-3">
      <div className="flex items-center gap-1">
        <button onClick={close} className="rounded p-1.5 text-ink hover:bg-black/5" title="סגור">
          <X size={15} />
        </button>
        <button
          onClick={enterFullscreen}
          className="rounded p-1.5 text-ink hover:bg-black/5"
          title="מסך מלא"
        >
          <Maximize size={15} />
        </button>
        <button
          onClick={exitFullscreen}
          className="rounded p-1.5 text-ink hover:bg-black/5"
          title="יציאה ממסך מלא"
        >
          <Minimize size={15} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        {subtitle && (
          <button
            onClick={onSubtitleClick}
            disabled={!onSubtitleClick}
            title={onSubtitleClick ? 'עריכת פרטי ההליך' : undefined}
            className="max-w-[42vw] truncate rounded px-1.5 py-0.5 text-[12px] text-ink-muted
                       enabled:hover:bg-black/5 enabled:hover:text-ink"
          >
            {subtitle}
          </button>
        )}
        <span className="text-[13px] font-semibold">נספחים</span>
        <Quill size={17} className="text-brand" />
      </div>
    </header>
  );
}
