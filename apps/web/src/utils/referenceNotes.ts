import type { Selection } from '../types/session';

type Notes = Pick<Selection, 'paidAmount' | 'ontopAmount' | 'tradeInRef' | 'memberNo' | 'burnedPoints'>;

const baht = (n: number) => `${n.toLocaleString('th-TH', { maximumFractionDigits: 2 })} บาท`;

/**
 * SES-55 / D205: what STAFF notes for the cashier and the paper: the amount paid, the on-top amount, the trade-in contract number,
 * the membership number and the points burned on it. Lines with nothing in them are left out.
 */
export function referenceNotes(s: Notes | undefined): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  if (s?.paidAmount != null && s.paidAmount > 0) lines.push({ label: 'ยอดชำระ', value: baht(s.paidAmount) });
  if (s?.ontopAmount != null && s.ontopAmount > 0) lines.push({ label: 'ยอด On top', value: baht(s.ontopAmount) });
  const trade = s?.tradeInRef?.trim();
  if (trade) lines.push({ label: 'เลขอ้างอิง Trade-in', value: trade });
  const member = s?.memberNo?.trim();
  if (member) lines.push({ label: 'เบอร์สมาชิก', value: member });
  if (s?.burnedPoints != null && s.burnedPoints > 0) {
    lines.push({ label: 'แต้มที่ใช้', value: s.burnedPoints.toLocaleString('th-TH') });
  }
  return lines;
}
