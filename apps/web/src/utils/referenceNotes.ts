import type { Selection } from '../types/session';

type Notes = Pick<Selection, 'paidAmount' | 'ontopDetails' | 'pointDetails' | 'ontop' | 'points' | 'burnPoints'>;

const number = (n: number) => n.toLocaleString('th-TH', { maximumFractionDigits: 2 });
const baht = (n: number) => `${number(n)} บาท`;

/**
 * SES-55 / D206: what STAFF notes for the cashier and the paper: the amount paid, then per On top its amount and trade-in
 * contract number, then per points card its membership number and the points burned. Only what is still picked shows
 * (the server keeps the same rule), and lines with nothing in them are left out.
 */
export function referenceNotes(s: Partial<Notes> | undefined): { label: string; value: string }[] {
  const lines: { label: string; value: string }[] = [];
  if (s?.paidAmount != null && s.paidAmount > 0) lines.push({ label: 'ยอดชำระ', value: baht(s.paidAmount) });
  for (const o of s?.ontopDetails ?? []) {
    if (s?.ontop && !s.ontop.includes(o.name)) continue;
    const value = [
      o.amount != null && o.amount > 0 ? baht(o.amount) : null,
      o.tradeInRef?.trim() ? `Trade-in ${o.tradeInRef.trim()}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    if (value) lines.push({ label: `On top ${o.name}`, value });
  }
  for (const p of s?.pointDetails ?? []) {
    const picked = [...(s?.points ?? []), ...(s?.burnPoints ?? [])];
    if (s?.points && !picked.includes(p.card)) continue;
    const burnsHere = !s?.burnPoints || s.burnPoints.includes(p.card);
    const value = [
      p.memberNo?.trim() ? `สมาชิก ${p.memberNo.trim()}` : null,
      burnsHere && p.burned != null && p.burned > 0 ? `ใช้ ${number(p.burned)} แต้ม` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    if (value) lines.push({ label: p.card, value });
  }
  return lines;
}
