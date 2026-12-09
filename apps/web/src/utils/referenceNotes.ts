import type { Selection } from '../types/session';

/**
 * SES-55: the references STAFF notes for the cashier and the paper: trade-in contract number, membership number and the
 * points burned on it. Lines with nothing in them are left out. No money amounts here (D58).
 */
export function referenceNotes(
  s: Pick<Selection, 'tradeInRef' | 'memberNo' | 'burnedPoints'> | undefined,
): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  const trade = s?.tradeInRef?.trim();
  if (trade) lines.push({ label: 'เลขอ้างอิง Trade-in', value: trade });
  const member = s?.memberNo?.trim();
  if (member) lines.push({ label: 'เบอร์สมาชิก', value: member });
  if (s?.burnedPoints != null && s.burnedPoints > 0) {
    lines.push({ label: 'แต้มที่ใช้', value: s.burnedPoints.toLocaleString('th-TH') });
  }
  return lines;
}
