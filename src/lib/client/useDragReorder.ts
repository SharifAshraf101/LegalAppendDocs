'use client';
import { useCallback, useRef, useState } from 'react';

/**
 * גרירה לשינוי סדר בשורות טבלה, מעל HTML5 Drag and Drop.
 *
 * הסדר החדש נשלח כמערך מזהים. הסדר הוא מקור האמת של המערכת: ממנו
 * נגזרים מספר הנספח, התווית, דף ההסבר, תוכן העניינים ומספרי העמודים.
 */

type Edge = 'before' | 'after';

export interface RowDragProps {
  draggable: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  className: string;
}

export function useDragReorder(ids: string[], onReorder: (order: string[]) => void) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; edge: Edge } | null>(null);
  // הפניות עדכניות, כדי ש-rowProps לא ייבנה מחדש בכל רינדור של הטבלה
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const finish = useCallback(() => {
    setDragging(null);
    setTarget(null);
  }, []);

  const rowProps = useCallback(
    (id: string): RowDragProps => ({
      draggable: true,
      onDragStart: (e) => {
        setDragging(id);
        e.dataTransfer.effectAllowed = 'move';
        // נדרש כדי שגרירה תתחיל בפיירפוקס
        e.dataTransfer.setData('text/plain', id);
      },
      onDragOver: (e) => {
        if (!dragging || dragging === id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const edge: Edge = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
        setTarget((prev) => (prev?.id === id && prev.edge === edge ? prev : { id, edge }));
      },
      onDragLeave: () => {
        setTarget((prev) => (prev?.id === id ? null : prev));
      },
      onDrop: (e) => {
        e.preventDefault();
        const source = dragging;
        const drop = target;
        finish();
        if (!source || !drop || source === drop.id) return;

        const next = idsRef.current.filter((x) => x !== source);
        const at = next.indexOf(drop.id);
        if (at === -1) return;
        next.splice(drop.edge === 'before' ? at : at + 1, 0, source);

        const unchanged = next.every((x, i) => x === idsRef.current[i]);
        if (!unchanged) onReorderRef.current(next);
      },
      onDragEnd: finish,
      className: [
        dragging === id ? 'row-dragging' : '',
        target?.id === id
          ? target.edge === 'before'
            ? 'row-drop-before'
            : 'row-drop-after'
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    }),
    [dragging, target, finish]
  );

  return { rowProps, isDragging: dragging !== null };
}
