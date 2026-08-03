'use client';
import { Modal } from '../Modal';

/** הסבר קצר על תהליך העבודה ועל אופן החישוב */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="איך זה עובד" onClose={onClose} width="max-w-2xl">
      <div className="space-y-5 text-[13px] leading-relaxed">
        <section>
          <h3 className="mb-1.5 font-semibold">התהליך</h3>
          <ol className="list-inside list-decimal space-y-1 text-ink-muted">
            <li>העלאת המסמכים הראשיים — כתב הטענות, תצהיר, ייפוי כוח וכל מסמך נוסף.</li>
            <li>הוספת הנספחים. כל קובץ שנגרר לטבלה התחתונה הופך לנספח נפרד.</li>
            <li>סידור בגרירה. הסדר קובע את כל השאר.</li>
            <li>יצירת הכרך.</li>
          </ol>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">איך מחושבים מספרי העמודים</h3>
          <p className="text-ink-muted">
            המערכת אינה מנחשת לפי מספר הקבצים. היא קוראת את מספר העמודים בפועל מכל PDF, ואז:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-md bg-slate-50 p-3 text-[12px] leading-relaxed text-ink">
{`עמוד תחילת נספח =
    עמודי החלק הראשי
  + עמודי תוכן העניינים
  + דפי ההסבר שקדמו לו
  + עמודי הנספחים הקודמים
  + 1`}
          </pre>
          <p className="mt-2 text-ink-muted">
            תוכן העניינים עצמו יכול להתפרס על יותר מעמוד, וכל עמוד נוסף שלו מזיז את כל
            הנספחים שאחריו. לכן החישוב רץ פעמיים או יותר: טיוטה, מדידת תוכן העניינים,
            חישוב מחדש — עד שמספר העמודים יציב.
          </p>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">מבנה הכרך</h3>
          <pre className="overflow-x-auto rounded-md bg-slate-50 p-3 text-[12px] leading-relaxed text-ink">
{`כתב טענות ותצהיר      עמודים 1–10
תוכן עניינים          עמוד 11
דף הסבר לנספח 1       עמוד 12
נספח 1                עמודים 13–17
דף הסבר לנספח 2       עמוד 18
נספח 2                עמוד 19 ואילך`}
          </pre>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">שלושת המספרים</h3>
          <ul className="list-inside list-disc space-y-1 text-ink-muted">
            <li>המספר המקורי המודפס על הקובץ שהועלה — נשאר כפי שהוא.</li>
            <li>מיקום העמוד בתוך הכרך — משמש לחישוב.</li>
            <li>המספר המשפטי שהמערכת מדפיסה — נשלט בהגדרות המספור.</li>
          </ul>
          <p className="mt-2 text-ink-muted">
            כך אפשר לכלול עמוד אישור הגשה בתחילת הכרך ולהתחיל את המספור המודפס רק אחריו.
          </p>
        </section>

        <section>
          <h3 className="mb-1.5 font-semibold">מה עדיין לא נכלל</h3>
          <ul className="list-inside list-disc space-y-1 text-ink-muted">
            <li>המרה אוטומטית מקובצי Word — יש לשמור כ-PDF לפני ההעלאה.</li>
            <li>זיהוי אוטומטי של נספחים מתוך גוף כתב הטענות.</li>
            <li>מחולל כתבי הטענות, מחשבון המועדים ומסמך הפורטפוליו.</li>
          </ul>
        </section>
      </div>
    </Modal>
  );
}
