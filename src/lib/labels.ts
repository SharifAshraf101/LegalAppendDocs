import type { LabelStyle, PageLabelStyle } from './types';

/**
 * יצירת סימוני נספחים ומספרי עמודים.
 */

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת'];

/**
 * מספר עברי לפי גימטריה. 15 ו-16 נכתבים טו וטז ולא יה/יו,
 * כמקובל, כדי לא לכתוב צירוף משם הוי״ה.
 */
export function hebrewNumeral(n: number): string {
  if (n <= 0) return '';
  let value = n;
  let out = '';

  while (value >= 400) {
    out += 'ת';
    value -= 400;
  }
  if (value >= 100) {
    out += HUNDREDS[Math.floor(value / 100)];
    value %= 100;
  }
  if (value === 15) return out + 'טו';
  if (value === 16) return out + 'טז';
  if (value >= 10) {
    out += TENS[Math.floor(value / 10)];
    value %= 10;
  }
  out += ONES[value];
  return out;
}

/** אות לטינית: A..Z, AA, AB, ... */
export function latinLetter(n: number): string {
  let value = n;
  let out = '';
  while (value > 0) {
    const rem = (value - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    value = Math.floor((value - 1) / 26);
  }
  return out;
}

/** הסימון של הנספח לפי מיקומו ברשימה ולפי שיטת הסימון של החבילה */
export function annexLabel(index: number, style: LabelStyle): string {
  switch (style) {
    case 'hebrew':
      return hebrewNumeral(index);
    case 'latin':
      return latinLetter(index);
    default:
      return String(index);
  }
}

export function pageLabel(n: number, style: PageLabelStyle): string {
  switch (style) {
    case 'short':
      return `עמ' ${n}`;
    case 'full':
      return `עמוד ${n}`;
    case 'dashes':
      return `- ${n} -`;
    default:
      return String(n);
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}
