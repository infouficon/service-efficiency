/**
 * SES-55 / D206: the amounts and reference numbers STAFF notes for the cashier, kept per item rather than as one box each:
 * every On top picked has its own amount (and U Trade its trade-in number), every points card has its own membership
 * number (and, when points are burned on it, how many). Reference only: U•POS / FileMaker still key the real bill.
 *
 * Stored as JSON on the session (`ontopDetails`, `pointDetails`). Everything here is pure, so the service (writing), the
 * order view (U•POS door and FileMaker push) and the tests share one reading of it.
 */

export interface OntopDetail {
  name: string;
  amount: number | null;
  tradeInRef: string | null;
}

export interface PointDetail {
  card: string;
  memberNo: string | null;
  burned: number | null;
}

const MAX_AMOUNT = 99_999_999;

function money(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  return Math.min(MAX_AMOUNT, Math.round(n * 100) / 100);
}

function count(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  return Math.min(MAX_AMOUNT, Math.floor(n));
}

function text(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
}

function entries(raw: unknown): Record<string, unknown>[] {
  return Array.isArray(raw) ? raw.filter((e): e is Record<string, unknown> => !!e && typeof e === 'object') : [];
}

/**
 * The On top details worth keeping: one per On top still picked (in the order picked), blanks dropped. A detail for an
 * On top that was unticked goes with it.
 */
export function cleanOntopDetails(raw: unknown, picked: string[]): OntopDetail[] {
  const byName = new Map(entries(raw).map((e) => [String(e.name ?? ''), e]));
  return picked.flatMap((name) => {
    const e = byName.get(name);
    if (!e) return [];
    const detail = { name, amount: money(e.amount), tradeInRef: text(e.tradeInRef, 64) };
    return detail.amount == null && detail.tradeInRef == null ? [] : [detail];
  });
}

/**
 * The points-card details worth keeping: one per card still ticked to earn or burn, blanks dropped. Points burned are
 * kept only for a card ticked to burn.
 */
export function cleanPointDetails(raw: unknown, earn: string[], burn: string[]): PointDetail[] {
  const byCard = new Map(entries(raw).map((e) => [String(e.card ?? ''), e]));
  const cards = [...new Set([...earn, ...burn])];
  return cards.flatMap((card) => {
    const e = byCard.get(card);
    if (!e) return [];
    const detail = { card, memberNo: text(e.memberNo, 32), burned: burn.includes(card) ? count(e.burned) : null };
    return detail.memberNo == null && detail.burned == null ? [] : [detail];
  });
}

const baht = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/**
 * One line of Thai for a person to read (FileMaker appends it to the held bill's note, the cashier sees it there):
 * `ยอดชำระ 45,900 · CATH 2,000 · U Trade 5,000 Trade-in UTEC-123 · The 1 สมาชิก 0812345678 ใช้ 500 แต้ม`.
 * Empty when nothing was noted.
 */
export function referenceNote(paidAmount: number | null, ontop: OntopDetail[], points: PointDetail[]): string {
  const parts: string[] = [];
  if (paidAmount != null && paidAmount > 0) parts.push(`ยอดชำระ ${baht(paidAmount)}`);
  for (const o of ontop) {
    parts.push([o.name, o.amount != null ? baht(o.amount) : null, o.tradeInRef ? `Trade-in ${o.tradeInRef}` : null].filter(Boolean).join(' '));
  }
  for (const p of points) {
    parts.push(
      [p.card, p.memberNo ? `สมาชิก ${p.memberNo}` : null, p.burned != null ? `ใช้ ${baht(p.burned)} แต้ม` : null].filter(Boolean).join(' '),
    );
  }
  return parts.join(' · ');
}
