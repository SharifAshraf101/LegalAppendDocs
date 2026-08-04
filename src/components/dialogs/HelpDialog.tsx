'use client';
import { useI18n } from '@/lib/i18n';
import { Modal } from '../Modal';

/** הסבר קצר על תהליך העבודה ועל אופן החישוב */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();

  return (
    <Modal title={t('help.title')} onClose={onClose} width="max-w-2xl">
      <div className="space-y-5 text-[13px] leading-relaxed">
        <section>
          <h3 className="mb-1.5 font-semibold">{t('help.flow')}</h3>
          <ol className="list-inside list-decimal space-y-1 text-ink-muted">
            <li>{t('help.flow1')}</li>
            <li>{t('help.flow2')}</li>
            <li>{t('help.flow3')}</li>
            <li>{t('help.flow4')}</li>
          </ol>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">{t('help.calc')}</h3>
          <p className="text-ink-muted">{t('help.calcIntro')}</p>
          {/* הנוסחה מוצגת תמיד משמאל לימין, כדי שההזחה תישמר */}
          <pre
            dir="ltr"
            className="mt-2 overflow-x-auto rounded-md bg-slate-50 p-3 text-start text-[12px] leading-relaxed text-ink"
          >
            {t('help.calcFormula')}
          </pre>
          <p className="mt-2 text-ink-muted">{t('help.calcNote')}</p>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">{t('help.structure')}</h3>
          <pre className="overflow-x-auto rounded-md bg-slate-50 p-3 text-start text-[12px] leading-relaxed text-ink">
            {t('help.structureExample')}
          </pre>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">{t('help.numbers')}</h3>
          <ul className="list-inside list-disc space-y-1 text-ink-muted">
            <li>{t('help.num1')}</li>
            <li>{t('help.num2')}</li>
            <li>{t('help.num3')}</li>
          </ul>
          <p className="mt-2 text-ink-muted">{t('help.numNote')}</p>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">{t('help.missing')}</h3>
          <ul className="list-inside list-disc space-y-1 text-ink-muted">
            <li>{t('help.missing1')}</li>
            <li>{t('help.missing2')}</li>
          </ul>
        </section>
      </div>
    </Modal>
  );
}
