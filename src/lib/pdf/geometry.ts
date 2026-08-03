import { degrees, type PDFPage, type Rotation } from 'pdf-lib';

/**
 * מיפוי בין מערכת הצירים החזותית של העמוד לבין מערכת הצירים של PDF.
 *
 * עמוד PDF יכול לשאת ערך /Rotate של 90, 180 או 270 מעלות. תוכן שמצויר
 * בקואורדינטות הגולמיות יופיע מסובב, ולכן תווית ש"אמורה" להיות בפינה
 * השמאלית העליונה תיווצר במקום שגוי. המודול הזה מקבל מיקום חזותי —
 * כפי שהמשתמש רואה אותו — ומחזיר את הקואורדינטות והסיבוב הדרושים
 * כדי שהתוצאה תיראה נכון בכל זווית.
 */

export interface VisualBox {
  /** רוחב העמוד כפי שהוא נראה */
  width: number;
  /** גובה העמוד כפי שהוא נראה */
  height: number;
  angle: number;
}

export function visualBox(page: PDFPage): VisualBox {
  const { width, height } = page.getSize();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const swapped = angle === 90 || angle === 270;
  return {
    width: swapped ? height : width,
    height: swapped ? width : height,
    angle,
  };
}

export interface Placement {
  x: number;
  y: number;
  rotate: Rotation;
}

/**
 * ממיר נקודה במרחב החזותי (מקור בפינה השמאלית התחתונה, ציר y כלפי מעלה)
 * לנקודה במרחב המשתמש של העמוד, יחד עם הסיבוב שיש להחיל על התוכן.
 */
export function place(page: PDFPage, vx: number, vy: number): Placement {
  const { angle } = visualBox(page);
  const { width: w, height: h } = page.getSize();
  const box = page.getMediaBox();
  const ox = box.x;
  const oy = box.y;

  switch (angle) {
    case 90:
      // גובה חזותי = רוחב העמוד
      return { x: ox + (w - vy), y: oy + vx, rotate: degrees(90) };
    case 180:
      return { x: ox + (w - vx), y: oy + (h - vy), rotate: degrees(180) };
    case 270:
      // רוחב חזותי = גובה העמוד
      return { x: ox + vy, y: oy + (h - vx), rotate: degrees(270) };
    default:
      return { x: ox + vx, y: oy + vy, rotate: degrees(0) };
  }
}

export const A4 = { width: 595.28, height: 841.89 };

/** האם גודל העמוד קרוב מספיק ל-A4 (סובלנות של 2 נקודות) */
export function isA4(width: number, height: number, tolerance = 2): boolean {
  const fits = (a: number, b: number) => Math.abs(a - b) <= tolerance;
  return (
    (fits(width, A4.width) && fits(height, A4.height)) ||
    (fits(width, A4.height) && fits(height, A4.width))
  );
}
