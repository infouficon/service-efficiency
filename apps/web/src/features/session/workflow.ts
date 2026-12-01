import type {
  CustomerSource,
  DiscountType,
  MockSession,
  Product,
  ReceiptType,
  SelectionItem,
  SessionEventItem,
  Timestamp,
  WorkflowState,
} from '../../types/session';
import { isValidPhone } from '../../utils/phone.ts';
import { stages } from '../../constants/options.ts';
export type StepAction =
  | 'startDemo'
  | 'endDemo'
  | 'buy'
  | 'startSelection'
  | 'requestStock'
  | 'search'
  | 'found'
  | 'send'
  | 'receive'
  | 'scan'
  | 'bill'
  | 'complete';
const steps: Record<
  StepAction,
  { from: WorkflowState; to: WorkflowState; timestamp?: Timestamp }
> = {
  startDemo: { from: 'WALK_IN', to: 'DEMO', timestamp: 'demo_start_at' },
  endDemo: { from: 'DEMO', to: 'DECISION', timestamp: 'demo_end_at' },
  buy: { from: 'DECISION', to: 'DECISION', timestamp: 'decision_at' },
  startSelection: {
    from: 'DECISION',
    to: 'PRODUCT_SELECTION',
    timestamp: 'product_selection_start_at',
  },
  requestStock: {
    from: 'PRODUCT_SELECTION',
    to: 'STOCK_REQUESTED',
  },
  search: {
    from: 'STOCK_REQUESTED',
    to: 'SEARCHING',
    timestamp: 'stock_started_at',
  },
  found: { from: 'SEARCHING', to: 'FOUND', timestamp: 'stock_found_at' },
  send: { from: 'FOUND', to: 'SENT_TO_CASHIER' },
  receive: {
    from: 'SENT_TO_CASHIER',
    to: 'CASHIER_RECEIVED',
    timestamp: 'cashier_received_at',
  },
  scan: {
    from: 'CASHIER_RECEIVED',
    to: 'CASHIER_SCAN',
    timestamp: 'cashier_scan_at',
  },
  bill: {
    from: 'CASHIER_SCAN',
    to: 'BILL_OPENED',
    timestamp: 'bill_opened_at',
  },
  complete: { from: 'BILL_OPENED', to: 'COMPLETED' },
};
// Mock presentation only. Production transitions/permissions require API enforcement.
// OQ-05: separate preview clicks are NOT a finalized command/transaction contract.
export function advance(
  session: MockSession,
  action: StepAction,
  displayTime: string,
): MockSession {
  const step = steps[action];
  if (
    session.outcome ||
    session.state === 'COMPLETED' ||
    session.state !== step.from
  )
    return session;
  if (action === 'requestStock' && !session.confirmed) return session;
  if (action === 'startSelection' && !session.timestamps.decision_at)
    return session;
  if (step.timestamp && session.timestamps[step.timestamp]) return session;
  return {
    ...session,
    state: step.to,
    timestamps: {
      ...session.timestamps,
      ...(step.timestamp ? { [step.timestamp]: displayTime } : {}),
    },
  };
}
export function confirmSelection(
  session: MockSession,
  displayTime: string,
): MockSession {
  if (
    session.state !== 'PRODUCT_SELECTION' ||
    session.outcome ||
    session.confirmed ||
    session.selection.items.length === 0 ||
    !phoneIsValid(session.phone) ||
    !quantitiesAreValid(session.selection.accessories) ||
    !paymentsAreValid(session.selection.payments, session.selection.paymentDetails) ||
    !receiptTypeIsValid(session.selection.receiptType) ||
    !discountTypeIsValid(session.selection.discountType) ||
    !customerSourceIsValid(session.selection.customerSource)
  )
    return session;
  return {
    ...session,
    state: 'STOCK_REQUESTED',
    confirmed: true,
    timestamps: {
      ...session.timestamps,
      product_selection_confirmed_at: displayTime,
    },
  };
}
export function toggleOption(selected: string[], option: string): string[] {
  if (option === 'None') return [];
  return selected.includes(option)
    ? selected.filter((item) => item !== option)
    : [...selected.filter((item) => item !== 'None'), option];
}
export function reasonIsValid(reason: string, text: string) {
  return Boolean(reason) && (reason !== 'อื่น ๆ' || Boolean(text.trim()));
}
export function progressIndex(
  session: MockSession | null | undefined,
  isReviewing = false,
): number {
  if (!session) return 0;
  if (['STOCK_REQUESTED', 'SEARCHING', 'FOUND'].includes(session.state))
    return 6;
  if (
    [
      'SENT_TO_CASHIER',
      'CASHIER_RECEIVED',
      'CASHIER_SCAN',
      'BILL_OPENED',
      'COMPLETED',
    ].includes(session.state)
  )
    return 7;
  if (session.confirmed || isReviewing) return 5;

  if (!session.currentAppleDevices || session.currentAppleDevices.length === 0) {
    return 1;
  }
  const hasRecommendations = Boolean(
    session.recommendationsReviewed ||
      (session.phone && session.phone.trim() !== ''),
  );
  if (!hasRecommendations) {
    return 2;
  }
  if (!session.phone || !session.phone.trim()) {
    return 3;
  }
  return 4;
}

/**
 * What staff call a main product ("iPhone 16 Pro 256GB Desert Titanium"): the SKU name, with the product name in front
 * when the SKU name does not already carry it ("128GB Black" under "iPhone 16"); the product name alone without a SKU name.
 */
export function itemName(item: SelectionItem): string {
  const sku = item.product.model;
  const family = item.product.product;
  if (!sku) return family || item.product.sku;
  if (!family || sku.toLowerCase().includes(family.toLowerCase())) return sku;
  return `${family} ${sku}`;
}

/** One main product as text with its quantity, the way stock reviews list it: "iPhone 16 128GB (x2)". */
export function itemLabel(item: SelectionItem): string {
  return `${itemName(item)} (x${item.quantity})`;
}

const STATE_LABELS: Record<WorkflowState, string> = {
  WALK_IN: 'รับลูกค้า',
  DEMO: 'ทดลองเครื่อง',
  DECISION: 'ตัดสินใจ',
  PRODUCT_SELECTION: 'เลือกสินค้า',
  STOCK_REQUESTED: 'รอคลัง',
  SEARCHING: 'คลังกำลังหา',
  FOUND: 'คลังพบแล้ว',
  SENT_TO_CASHIER: 'รอ U•POS',
  CASHIER_RECEIVED: 'ที่แคชเชียร์',
  CASHIER_SCAN: 'ที่แคชเชียร์',
  BILL_OPENED: 'เปิดบิลแล้ว',
  COMPLETED: 'ขายแล้ว',
};
const OUTCOME_LABELS: Record<string, string> = {
  CUSTOMER_CANCELLED: 'ยกเลิก',
  NOT_BUY: 'ไม่ซื้อ',
  OUT_OF_STOCK: 'สินค้าหมด',
};

/** Where an order is, in a few Thai words (reflecting active sub-stage during walk-in, or backend workflow state). */
export function stateLabel(
  session: Pick<
    MockSession,
    | 'state'
    | 'outcome'
    | 'currentAppleDevices'
    | 'recommendationsReviewed'
    | 'phone'
    | 'confirmed'
    | 'selection'
  >,
  isReviewing = false,
): string {
  if (session.outcome) return OUTCOME_LABELS[session.outcome] ?? session.outcome;

  // During front-of-house staff stages (before stock / cashier), reflect the current active sub-stage
  if (session.state === 'WALK_IN' || session.state === 'PRODUCT_SELECTION') {
    const idx = progressIndex(session as MockSession, isReviewing);
    if (idx >= 0 && idx < stages.length) {
      return stages[idx];
    }
  }

  return STATE_LABELS[session.state] ?? session.state;
}

/** D101: how many units of a main product still wait for their serial number to be scanned. */
export function serialsLeft(item: SelectionItem): number {
  return Math.max(0, item.quantity - (item.serials?.length ?? 0));
}

/** D101: every main product has one saved serial per unit (an item that only exists in the browser has nothing to scan). */
export function serialsComplete(session: MockSession): boolean {
  return session.selection.items.every((item) => !item.id || serialsLeft(item) === 0);
}

/** All main products on one line: "A ×2, B". Empty when none is chosen. */
export function itemsText(items: SelectionItem[]): string {
  return items
    .map((item) =>
      item.quantity > 1 ? `${itemName(item)} ×${item.quantity}` : itemName(item),
    )
    .join(', ');
}

/** Picking a product (F3): one already in the list gains a unit, a new one starts at 1. */
export function addItem(items: SelectionItem[], product: Product): SelectionItem[] {
  return items.some((item) => item.product.id === product.id)
    ? items.map((item) =>
        item.product.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      )
    : [...items, { product, quantity: 1 }];
}

/** `+` / `−` on a main product (F3, F4): one unit more or less; below 1 the product is removed. */
export function stepItem(
  items: SelectionItem[],
  productId: string,
  delta: 1 | -1,
): SelectionItem[] {
  return items.flatMap((item) => {
    if (item.product.id !== productId) return [item];
    const quantity = item.quantity + delta;
    return quantity < 1 ? [] : [{ ...item, quantity }];
  });
}

/** "012": at least three digits ("1000" after 999). Without letter prefix (D110). Mirrors `formatQueue` in the API. */
export function formatQueue(
  _letter: string | null | undefined,
  no: number,
): string {
  return String(no).padStart(3, '0');
}

export function phoneIsValid(phone: string): boolean {
  return isValidPhone(phone);
}
export function quantityIsValid(quantity: string): boolean {
  return /^0*[1-9][0-9]*$/.test(quantity);
}
export function quantitiesAreValid(
  accessories: Record<string, string>,
): boolean {
  return Object.values(accessories).every(quantityIsValid);
}

/**
 * D127, D188: Validates that at least one payment method is selected,
 * and if Full Credit Card or 0% Credit Card is chosen,
 * card type (and installment months for 0%) is provided.
 */
export function paymentsAreValid(
  payments: string[],
  paymentDetails?: { method: string; cardType?: string | null; installmentMonths?: number | null }[],
): boolean {
  if (!payments || payments.length === 0) return false;
  if (payments.includes('Full Credit Card')) {
    const detail = paymentDetails?.find((d) => d.method === 'Full Credit Card');
    if (!detail?.cardType) return false;
  }
  if (payments.includes('0% Credit Card')) {
    const detail = paymentDetails?.find((d) => d.method === '0% Credit Card');
    if (!detail?.cardType || !detail?.installmentMonths) return false;
  }
  return true;
}

/**
 * D127: Formats a payment method name with its card type and installment months if present.
 */
export function formatPaymentLabel(
  method: string,
  paymentDetails?: { method: string; cardType?: string | null; installmentMonths?: number | null }[],
): string {
  const detail = paymentDetails?.find((d) => d.method === method);
  if (detail?.cardType && detail?.installmentMonths) {
    return `${method} (${detail.cardType} ${detail.installmentMonths} เดือน)`;
  }
  if (detail?.cardType) {
    return `${method} (${detail.cardType})`;
  }
  return method;
}
/** D128: Single source of truth for receipt type options, validation, and labels. */
export const RECEIPT_TYPE_OPTIONS: readonly {
  value: ReceiptType;
  label: string;
  shortLabel: string;
  description: string;
  isTaxInvoice: boolean;
}[] = [
  {
    value: 'TAX_CORPORATE',
    label: 'ใบกำกับภาษีในนามนิติบุคคล',
    shortLabel: 'นิติบุคคล',
    description: 'ออกใบกำกับภาษีเต็มรูปในนามบริษัท / ห้างหุ้นส่วน / นิติบุคคล',
    isTaxInvoice: true,
  },
  {
    value: 'TAX_INDIVIDUAL',
    label: 'ใบกำกับภาษีในนามบุคคล',
    shortLabel: 'บุคคล',
    description: 'ออกใบกำกับภาษีเต็มรูปในนามบุคคลธรรมดา',
    isTaxInvoice: true,
  },
  {
    value: 'SIMPLIFIED',
    label: 'ใบเสร็จอย่างย่อ',
    shortLabel: 'อย่างย่อ',
    description: 'ใบเสร็จรับเงิน / ใบกำกับภาษีอย่างย่อทั่วไป',
    isTaxInvoice: false,
  },
];

export function receiptTypeIsValid(receiptType?: ReceiptType | null): boolean {
  return (
    receiptType === 'TAX_CORPORATE' ||
    receiptType === 'TAX_INDIVIDUAL' ||
    receiptType === 'SIMPLIFIED'
  );
}

export function isTaxInvoiceReceipt(
  receiptType?: ReceiptType | null,
  taxInvoiceFallback?: boolean,
): boolean {
  if (receiptType === 'TAX_CORPORATE' || receiptType === 'TAX_INDIVIDUAL') return true;
  if (receiptType === 'SIMPLIFIED') return false;
  return Boolean(taxInvoiceFallback);
}

export function receiptTypeLabel(
  receiptType?: ReceiptType | null,
  taxInvoiceFallback?: boolean,
): string | null {
  const matched = RECEIPT_TYPE_OPTIONS.find((o) => o.value === receiptType);
  if (matched) return matched.label;
  if (taxInvoiceFallback) return 'ใบกำกับภาษี';
  return null;
}

export function receiptTypeBadgeLabel(
  receiptType?: ReceiptType | null,
  taxInvoiceFallback?: boolean,
): string | null {
  if (receiptType === 'TAX_CORPORATE') return 'นิติบุคคล';
  if (receiptType === 'TAX_INDIVIDUAL') return 'บุคคล';
  if (receiptType === 'SIMPLIFIED') return null;
  if (taxInvoiceFallback) return 'Tax';
  return null;
}

export const DISCOUNT_TYPE_OPTIONS: { value: DiscountType; label: string }[] = [
  { value: 'GENERAL', label: 'ลูกค้าทั่วไป' },
  { value: 'ENTERPRISE', label: 'enterprise' },
  { value: 'EDU', label: 'EDU' },
  { value: 'UNIDAYS', label: 'UNIDAYS' },
  { value: 'MED', label: 'MED' },
];

export function discountTypeIsValid(discountType?: DiscountType | null): boolean {
  return (
    discountType === 'GENERAL' ||
    discountType === 'ENTERPRISE' ||
    discountType === 'EDU' ||
    discountType === 'UNIDAYS' ||
    discountType === 'MED'
  );
}

export function discountTypeLabel(discountType?: DiscountType | null): string | null {
  const matched = DISCOUNT_TYPE_OPTIONS.find((o) => o.value === discountType);
  return matched ? matched.label : null;
}

export const CUSTOMER_SOURCE_MAIN_OPTIONS: {
  id: 'WALK_IN' | 'STORE_PICKUP' | 'OTHER';
  label: string;
  subtext: string;
}[] = [
  {
    id: 'WALK_IN',
    label: 'Walk-in',
    subtext: 'ลูกค้าเข้ามาซื้อสินค้าหรือใช้บริการที่หน้าร้าน',
  },
  {
    id: 'STORE_PICKUP',
    label: 'Store Pickup',
    subtext: 'ลูกค้าสั่งซื้อผ่านเว็บไซต์และเข้ามารับสินค้าที่หน้าร้าน',
  },
  {
    id: 'OTHER',
    label: 'อื่น ๆ',
    subtext: 'รู้จักผ่านโซเชียล ป้ายโฆษณา หรือช่องทางออนไลน์อื่น',
  },
];

export const CUSTOMER_SOURCE_SUB_OPTIONS: { value: CustomerSource; label: string }[] = [
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'TIKTOK', label: 'TikTok' },
  { value: 'LINE_OA', label: 'LINE / LINE OA' },
  { value: 'GOOGLE_SEARCH', label: 'ค้นหาใน Google' },
  { value: 'INFLUENCER', label: 'Influencer / KOL' },
  { value: 'FRIEND_REFERRAL', label: 'เพื่อนหรือคนรู้จักแนะนำ' },
  { value: 'EVENT_BOOTH', label: 'งานอีเวนต์ / บูธ / ออกร้าน' },
  { value: 'FLYER_PRINT', label: 'ใบปลิว / สื่อสิ่งพิมพ์' },
  { value: 'RETURNING_CUSTOMER', label: 'เป็นลูกค้าเก่า / เคยใช้บริการแล้ว' },
];

export const CUSTOMER_SOURCE_OPTIONS: { value: CustomerSource; label: string }[] = [
  { value: 'WALK_IN', label: 'Walk-in' },
  { value: 'STORE_PICKUP', label: 'Store Pickup' },
  { value: 'OTHER', label: 'อื่น ๆ' },
  ...CUSTOMER_SOURCE_SUB_OPTIONS,
  { value: 'WEBSITE', label: 'Website UFicon' },
];

export function customerSourceIsValid(source?: CustomerSource | null): boolean {
  return (
    source === 'WALK_IN' ||
    source === 'STORE_PICKUP' ||
    source === 'OTHER' ||
    source === 'WEBSITE' ||
    source === 'FACEBOOK' ||
    source === 'INSTAGRAM' ||
    source === 'TIKTOK' ||
    source === 'LINE_OA' ||
    source === 'GOOGLE_SEARCH' ||
    source === 'INFLUENCER' ||
    source === 'FRIEND_REFERRAL' ||
    source === 'EVENT_BOOTH' ||
    source === 'FLYER_PRINT' ||
    source === 'RETURNING_CUSTOMER'
  );
}

export function customerSourceLabel(source?: CustomerSource | null): string | null {
  const matched = CUSTOMER_SOURCE_OPTIONS.find((o) => o.value === source);
  return matched ? matched.label : null;
}

export function toggleAccessory(
  accessories: Record<string, string>,
  name: string,
): Record<string, string> {
  if (Object.hasOwn(accessories, name)) {
    return Object.fromEntries(
      Object.entries(accessories).filter(([key]) => key !== name),
    );
  }
  return { ...accessories, [name]: '1' };
}

/**
 * The `+` / `−` buttons next to an accessory (F4): changes the quantity by one. Below 1 the accessory is removed, like
 * unticking it. A quantity that is not a valid number yet (an empty box) counts as 0, so `+` gives 1.
 */
export function stepAccessory(
  accessories: Record<string, string>,
  name: string,
  delta: 1 | -1,
): Record<string, string> {
  if (!Object.hasOwn(accessories, name)) return accessories;
  const current = Number.parseInt(accessories[name], 10);
  const next = (quantityIsValid(accessories[name]) ? current : 0) + delta;
  if (next < 1) {
    return Object.fromEntries(
      Object.entries(accessories).filter(([key]) => key !== name),
    );
  }
  return { ...accessories, [name]: String(next) };
}

/** One step of the customer's visit and how long it took (F14). `ms` is null when the step did not happen. */
export interface StepDuration {
  key: string;
  label: string;
  ms: number | null;
}

/** The steps of a visit, in order, with the label shown in the export. `total` is the whole session. */
const STEP_LABELS: [string, string][] = [
  ['selection', 'เลือกสินค้าจนยืนยัน'],
  ['wait_stock', 'รอ Stock รับงาน'],
  ['stock_search', 'Stock ค้นหาสินค้า'],
  ['stock_send', 'Stock เตรียมส่ง Cashier'],
  ['wait_cashier', 'รอ Cashier รับสินค้า'],
  ['cashier_scan', 'Cashier รับสินค้า → Scan'],
  ['cashier_bill', 'Scan → เปิดบิล'],
  ['cashier_complete', 'เปิดบิล → เสร็จสิ้น'],
  ['total', 'รวมทั้งหมด'],
];

/** The event that starts a step (the step lasts until the next event that starts another one or ends the session). */
function phaseStartedBy(event: SessionEventItem): string | 'END' | undefined {
  const meta = (event.metadata ?? {}) as Record<string, unknown>;
  switch (event.eventType) {
    case 'SESSION_CREATED':
    case 'PRODUCT_SELECTION_STARTED':
      return 'selection';
    case 'DEMO_STARTED':
    case 'DEMO_ENDED':
      return undefined;
    case 'DECISION_MADE':
      return meta.outcome === 'NOT_BUY' ? 'END' : undefined;
    case 'PRODUCT_SELECTION_CONFIRMED':
      return 'wait_stock';
    case 'STOCK_SEARCHING':
      return 'stock_search';
    case 'STOCK_FOUND':
      return 'stock_send';
    case 'STOCK_SENT_TO_CASHIER':
      return 'wait_cashier';
    case 'CASHIER_RECEIVED':
      return 'cashier_scan';
    case 'CASHIER_SCANNED':
      return 'cashier_bill';
    case 'BILL_OPENED':
      return 'cashier_complete';
    // the cashier sent the order back: stock searches again
    case 'CASHIER_REJECTED':
      return 'stock_search';
    // the customer wants other items: back to choosing
    case 'STAFF_RESOLVED_STOCK_REVIEW':
      return meta.action === 'CHANGE_ITEMS' ? 'selection' : undefined;
    case 'COMPLETED':
    case 'CUSTOMER_CANCELLED':
    case 'STOCK_OUT_OF_STOCK':
      return 'END';
    default:
      return undefined;
  }
}

/** When a session started (its first event) and ended (completed, cancelled, out of stock, NOT_BUY); end is undefined while it runs. */
export function sessionSpan(session: MockSession): { start?: string; end?: string } {
  const events = session.events ?? [];
  const start = events[0]?.createdAt ?? session.timestamps.customer_walk_in_at;
  const end = events.find((e) => phaseStartedBy(e) === 'END')?.createdAt;
  return { start, end };
}

/**
 * The time spent in each step of a visit, from the server's events (F14). Each interval between two events goes to the step
 * the first of them started, so a step that happens twice (the cashier sends the order back, the customer changes the
 * items) adds up. A step that never happened, or has not ended yet, has no duration; `total` is the whole session.
 */
export function stepDurations(session: MockSession): StepDuration[] {
  const sums = new Map<string, number>();
  let phase: string | undefined;
  let since = 0;
  for (const event of session.events ?? []) {
    const at = new Date(event.createdAt).getTime();
    if (!Number.isFinite(at)) continue;
    if (phase && at >= since) {
      sums.set(phase, (sums.get(phase) ?? 0) + (at - since));
    }
    since = at;
    const next = phaseStartedBy(event);
    if (next === 'END') phase = undefined;
    else if (next) phase = next;
  }
  const { start, end } = sessionSpan(session);
  const total = start && end ? new Date(end).getTime() - new Date(start).getTime() : NaN;
  return STEP_LABELS.map(([key, label]) => {
    const ms = key === 'total' ? total : (sums.get(key) ?? NaN);
    return { key, label, ms: Number.isFinite(ms) && ms >= 0 ? ms : null };
  });
}

/**
 * The whole visit when a session was bought again: from the first walk-in of the chain to the end of its last session
 * (F11). Null while the visit runs. A session that was never bought again is its own visit.
 */
export function visitDuration(session: MockSession, all: MockSession[]): number | null {
  const byReference = new Map(all.map((s) => [s.reference, s]));
  let first = session;
  for (let i = 0; i < 20 && first.rebuyOf; i++) {
    const parent = byReference.get(first.rebuyOf.reference);
    if (!parent) break;
    first = parent;
  }
  let last = first;
  for (let i = 0; i < 20 && last.rebuiltAs; i++) {
    const next = byReference.get(last.rebuiltAs.reference);
    if (!next) break;
    last = next;
  }
  const start = sessionSpan(first).start;
  const end = sessionSpan(last).end;
  if (!start || !end) return null;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}

/**
 * F12: a cancel stock has not acknowledged yet. After the stock request stock must be told (stop searching, or bring the
 * picked goods back to the shelf); the notice stays until stock acknowledges, on every device.
 */
export function needsStockAck(session: MockSession): boolean {
  return (
    session.outcome === 'CUSTOMER_CANCELLED' &&
    Boolean(session.timestamps.product_selection_confirmed_at) &&
    !session.stockAckAt
  );
}

/** The goods had already been picked when the session was cancelled (it was at FOUND or later): they must go back to the shelf. */
export function goodsToReturn(session: MockSession): boolean {
  return (
    session.outcome === 'CUSTOMER_CANCELLED' &&
    ['FOUND', 'SENT_TO_CASHIER', 'CASHIER_RECEIVED', 'CASHIER_SCAN', 'BILL_OPENED'].includes(
      session.state,
    )
  );
}

/**
 * F13: when stock has the order again because the cashier sent it back, and why: the last CASHIER_REJECTED event, as long
 * as it is newer than the last STOCK_FOUND and the session is at the stock stage. Undefined otherwise.
 */
export function cashierRejectNotice(
  session: MockSession,
): {
  reason: string;
  at: string;
  wrongItems?: string[];
  wrongItemIds?: string[];
  wrongItemDetails?: Record<string, { reason: string; note?: string }>;
} | undefined {
  if (session.state !== 'SEARCHING' || session.outcome) return undefined;
  const events = session.events ?? [];
  const reject = [...events].reverse().find((e) => {
    if (e.eventType !== 'CASHIER_REJECTED') return false;
    const meta = e.metadata as { action?: string } | undefined;
    return meta?.action !== 'REMOVE_DAMAGED';
  });
  if (!reject) return undefined;
  const found = [...events].reverse().find((e) => e.eventType === 'STOCK_FOUND');
  if (found && new Date(found.createdAt) > new Date(reject.createdAt)) return undefined;
  const meta = (reject.metadata ?? {}) as {
    reason?: string;
    otherReason?: string | null;
    wrongItems?: string[];
    wrongItemIds?: string[];
    wrongItemDetails?: Record<string, { reason: string; note?: string }>;
  };
  const out: {
    reason: string;
    at: string;
    wrongItems?: string[];
    wrongItemIds?: string[];
    wrongItemDetails?: Record<string, { reason: string; note?: string }>;
  } = {
    reason: [meta.reason, meta.otherReason].filter(Boolean).join(': '),
    at: reject.createdAt,
  };
  if (Array.isArray(meta.wrongItems) && meta.wrongItems.length > 0) {
    out.wrongItems = meta.wrongItems;
  }
  if (Array.isArray(meta.wrongItemIds) && meta.wrongItemIds.length > 0) {
    out.wrongItemIds = meta.wrongItemIds;
  }
  if (meta.wrongItemDetails && typeof meta.wrongItemDetails === 'object') {
    out.wrongItemDetails = meta.wrongItemDetails;
  }
  return out;
}

/**
 * D78: when stock has the order again because Staff or Cashier changed an item (model, color, capacity).
 * Active while session is in SEARCHING (or STOCK_REQUESTED) without an outcome,
 * and the ITEM_CHANGED event is newer than the last STOCK_FOUND.
 */
export function itemChangeNotice(
  session: MockSession,
): {
  at: string;
  actorStaffId: string;
  oldItemId: string;
  oldSkuId: string;
  oldSku: string;
  oldName: string;
  newSkuId: string;
  newSku: string;
  newName: string;
  reason: string;
  note?: string;
  changedByRole: 'STAFF' | 'CASHIER';
  fromState?: string;
  hadPickedOldItem: boolean;
} | undefined {
  if (!['STOCK_REQUESTED', 'SEARCHING'].includes(session.state) || session.outcome) return undefined;
  const events = session.events ?? [];
  const changeEv = [...events].reverse().find((e) => e.eventType === 'ITEM_CHANGED');
  if (!changeEv) return undefined;

  const found = [...events].reverse().find((e) => e.eventType === 'STOCK_FOUND');
  if (found && new Date(found.createdAt) > new Date(changeEv.createdAt)) return undefined;

  const meta = (changeEv.metadata ?? {}) as {
    oldItemId?: string;
    oldSkuId?: string;
    oldSku?: string;
    oldName?: string;
    newSkuId?: string;
    newSku?: string;
    newName?: string;
    reason?: string;
    note?: string | null;
    changedByRole?: 'STAFF' | 'CASHIER';
    fromState?: string;
  };

  const hadPickedOldItem = Boolean(
    meta.fromState &&
      ['FOUND', 'SENT_TO_CASHIER', 'CASHIER_RECEIVED', 'CASHIER_SCAN'].includes(meta.fromState),
  );

  return {
    at: changeEv.createdAt,
    actorStaffId: changeEv.actorStaffId,
    oldItemId: meta.oldItemId || '',
    oldSkuId: meta.oldSkuId || '',
    oldSku: meta.oldSku || '',
    oldName: meta.oldName || meta.oldSku || '',
    newSkuId: meta.newSkuId || '',
    newSku: meta.newSku || '',
    newName: meta.newName || meta.newSku || '',
    reason: meta.reason || '',
    note: meta.note || undefined,
    changedByRole: meta.changedByRole || 'STAFF',
    fromState: meta.fromState,
    hadPickedOldItem,
  };
}

/** `H:MM:SS` (hours are not capped); empty when there is no duration. */
export function formatDuration(ms: number | null): string {
  if (ms === null) return '';
  const total = Math.round(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(total / 3600)}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export function partialFulfillStock(
  session: MockSession,
  outOfStockItems: string[],
  displayTime: string,
): MockSession {
  if (session.state !== 'SEARCHING' || session.outcome) return session;
  const newAccessories = { ...session.selection.accessories };
  for (const item of outOfStockItems) {
    delete newAccessories[item];
  }
  const removeMain = outOfStockItems.includes('MAIN_PRODUCT');
  return {
    ...session,
    state: 'FOUND',
    selection: {
      ...session.selection,
      items: removeMain ? [] : session.selection.items,
      accessories: newAccessories,
    },
    timestamps: {
      ...session.timestamps,
      stock_found_at: displayTime,
    },
  };
}

export function isSameDay(dateStr?: string | null, targetDate: Date = new Date()): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === targetDate.getFullYear() &&
    d.getMonth() === targetDate.getMonth() &&
    d.getDate() === targetDate.getDate()
  );
}

export function isToday(dateStr?: string | null): boolean {
  return isSameDay(dateStr, new Date());
}

export function resolveSessionStatusText(session: {
  state: string;
  outcome?: string | null;
  stockPendingReview?: unknown;
}): string {
  if (session.outcome === 'CUSTOMER_CANCELLED') return 'ยกเลิก';
  if (session.outcome === 'NOT_BUY') return 'ไม่ซื้อ';
  if (session.outcome === 'OUT_OF_STOCK') return 'สินค้าหมด';
  if (session.state === 'COMPLETED') return 'สำเร็จ';
  if (session.stockPendingReview) return 'RETURN_TO_STAFF';
  if (session.state === 'WALK_IN') return 'ลูกค้าเดินเข้าร้าน';
  if (session.state === 'DEMO') return 'DEMO';
  if (session.state === 'PRODUCT_SELECTION') return 'กำลังเลือกสินค้า';
  return `กำลังบริการ (${session.state})`;
}

export function getSessionMissingDescription(session: {
  selection?: { items?: SelectionItem[] } | null;
  stockPendingReview?: {
    missingItems?: string[];
    stockNote?: string;
  } | null;
  outcome?: string | null;
}): string {
  const missing = session.stockPendingReview?.missingItems;
  const items = session.selection?.items ?? [];
  const mainProd = itemsText(items);

  if (missing && missing.length > 0) {
    const missingStr = missing.join(', ');
    const containsMain = items.some((item) =>
      missing.some((text) => text.includes(itemName(item))),
    );
    if (mainProd && !containsMain) {
      return `${missingStr} (ในคำสั่งซื้อ ${mainProd})`;
    }
    return missingStr;
  }

  if (mainProd) {
    return mainProd;
  }

  return 'สินค้าไม่ระบุ';
}

/** The fields of a SKU the memory / capacity / colour dropdowns look at (D79). */
export interface ChoiceSku {
  id: string;
  memory?: string | null;
  storage?: string | null;
}

export const distinct = (values: (string | null | undefined)[]): string[] =>
  [...new Set(values.map((v) => v?.trim() ?? '').filter(Boolean))];

/**
 * What the dropdowns settle on (D79): memory, then capacity, then the SKU. A step with a single choice is filled in, and a
 * step that does not exist for the model (AirPods have no capacity) is skipped; the SKU is only set once it is the one left.
 */
export function settleChoice(
  skus: ChoiceSku[],
  memory: string,
  storage: string,
  autoPickSku = true,
): { memory: string; storage: string; skuId: string } {
  const memories = distinct(skus.map((s) => s.memory));
  let mem = memory;
  if (memories.length > 0 && !mem && memories.length === 1) mem = memories[0];
  if (memories.length > 0 && !mem) return { memory: '', storage: '', skuId: '' };
  const byMemory =
    memories.length > 0
      ? skus.filter((s) => (s.memory?.trim() || '') === mem)
      : skus;
  const storages = distinct(byMemory.map((s) => s.storage));
  let st = storage;
  if (storages.length > 0 && !st && storages.length === 1) st = storages[0];
  if (storages.length > 0 && !st) return { memory: mem, storage: '', skuId: '' };
  const candidates =
    storages.length > 0
      ? byMemory.filter((s) => (s.storage?.trim() || '') === st)
      : byMemory;
  return {
    memory: mem,
    storage: st,
    skuId: autoPickSku && candidates.length === 1 ? candidates[0].id : '',
  };
}

/**
 * D198: Extracts the list of recommended product names that the customer did not buy.
 * Includes items marked as 'RECOMMENDED' or 'INTERESTED' during Step 3 recommendations
 * that were not included in the finalized order (items or accessories).
 */
export function getUnboughtRecommendedProducts(session: MockSession): string[] {
  if (!session.recommendationRecords || session.recommendationRecords.length === 0) {
    return [];
  }

  const purchasedNames = new Set<string>();
  const purchasedSkus = new Set<string>();

  // Main items
  for (const it of session.selection?.items || []) {
    if (it.product) {
      if (it.product.sku) purchasedSkus.add(it.product.sku.toLowerCase().trim());
      if (it.product.product) purchasedNames.add(it.product.product.toLowerCase().trim());
      if (it.product.model) purchasedNames.add(it.product.model.toLowerCase().trim());
      if (it.product.modelName) purchasedNames.add(it.product.modelName.toLowerCase().trim());
    }
  }

  // Accessories
  if (session.selection?.accessories) {
    for (const [key, qty] of Object.entries(session.selection.accessories)) {
      if (Number(qty) > 0) {
        purchasedNames.add(key.toLowerCase().trim());
        purchasedSkus.add(key.toLowerCase().trim());
      }
    }
  }

  const unbought: string[] = [];
  for (const rec of session.recommendationRecords) {
    const recNameLower = (rec.name || '').toLowerCase().trim();
    const recSkuLower = (rec.skuCode || '').toLowerCase().trim();

    const isPurchased =
      (recSkuLower && purchasedSkus.has(recSkuLower)) ||
      (recNameLower && purchasedNames.has(recNameLower));

    if (rec.status === 'RECOMMENDED') {
      if (!isPurchased) {
        unbought.push(rec.name.trim());
      }
    } else if (rec.status === 'INTERESTED') {
      if (!isPurchased) {
        unbought.push(rec.name.trim());
      }
    }
  }

  return [...new Set(unbought.filter(Boolean))];
}

/**
 * D203: Extracts the ordered, deduplicated list of unbought products that need
 * individual NOT_BUY survey responses:
 * - For purchase sessions (dual survey): recommended/interested items from Step 3 that were not purchased.
 * - For cancelled sessions (CUSTOMER_CANCELLED): interested/selected main items, selected accessories,
 *   and recommended/interested items from Step 3. Returns [] if none were recorded (falls back to general NOT_BUY).
 */
export function getUnboughtProductsForSurvey(session: MockSession): string[] {
  const isCancelled =
    session.outcome === 'CUSTOMER_CANCELLED' ||
    Boolean(session.timestamps?.cancelled_at);

  if (!isCancelled) {
    return getUnboughtRecommendedProducts(session);
  }

  const seen = new Set<string>();
  const products: string[] = [];
  const pushUnique = (raw?: string | null) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    products.push(trimmed);
  };

  for (const it of session.selection?.items ?? []) {
    pushUnique(it.product?.product || it.product?.modelName || it.product?.model);
  }

  if (session.selection?.accessories) {
    for (const [key, qty] of Object.entries(session.selection.accessories)) {
      if (Number(qty) > 0) {
        pushUnique(key);
      }
    }
  }

  for (const rec of session.recommendationRecords ?? []) {
    if (rec.status === 'RECOMMENDED' || rec.status === 'INTERESTED') {
      pushUnique(rec.name);
    }
  }

  return products;
}

/**
 * D203: Upserts a survey response into an existing list matching by (target, productName).
 */
export function upsertSurveyResponseInList(
  list: NonNullable<MockSession['surveyResponses']>,
  incoming: NonNullable<MockSession['surveyResponses']>[number],
): NonNullable<MockSession['surveyResponses']> {
  const incomingProduct = incoming.productName?.trim() || null;
  const filtered = list.filter(
    (r) =>
      !(
        r.target === incoming.target &&
        (r.productName?.trim() || null) === incomingProduct
      ),
  );
  return [...filtered, incoming];
}

export interface SurveyCompletionStatus {
  isCancelled: boolean;
  isDual: boolean;
  unboughtProducts: string[];
  buyDone: boolean;
  notBuyDone: boolean;
  notBuyCompletedCount: number;
  notBuyTotalCount: number;
  completedProducts: string[];
  partialProducts: string[];
  remainingProducts: string[];
  isPartial: boolean;
  allDone: boolean;
  nextTarget: 'BUY' | 'NOT_BUY';
}

/**
 * D198, D203: Computes unified completion state for a session's surveys
 * (BUY + per-product NOT_BUY), preserving backwards compatibility with legacy
 * single-row NOT_BUY responses (where productName is null/undefined).
 */
export function getSurveyCompletionStatus(
  session: MockSession,
): SurveyCompletionStatus {
  const responses = session.surveyResponses ?? [];
  const isCancelled =
    session.outcome === 'CUSTOMER_CANCELLED' ||
    Boolean(session.timestamps?.cancelled_at);
  const unboughtProducts = getUnboughtProductsForSurvey(session);
  const isDual = !isCancelled && unboughtProducts.length > 0;

  const existingBuy = responses.find((r) => r.target === 'BUY');
  const buyDone = isCancelled
    ? true
    : Boolean(existingBuy && existingBuy.completed !== false);

  const completedProducts: string[] = [];
  const partialProducts: string[] = [];
  const remainingProducts: string[] = [];
  let notBuyDone = true;
  let notBuyCompletedCount = 0;
  let notBuyTotalCount = 0;

  if (isCancelled || isDual) {
    if (unboughtProducts.length === 0) {
      // Cancelled session with no specific products -> single general NOT_BUY survey
      notBuyTotalCount = 1;
      const existingGeneral = responses.find((r) => r.target === 'NOT_BUY');
      notBuyDone = Boolean(existingGeneral && existingGeneral.completed !== false);
      notBuyCompletedCount = notBuyDone ? 1 : 0;
    } else {
      notBuyTotalCount = unboughtProducts.length;
      const legacyNotBuyDone = responses.some(
        (r) => r.target === 'NOT_BUY' && !r.productName && r.completed !== false,
      );
      if (legacyNotBuyDone) {
        completedProducts.push(...unboughtProducts);
        notBuyCompletedCount = unboughtProducts.length;
        notBuyDone = true;
      } else {
        for (const pName of unboughtProducts) {
          const matched = responses.find(
            (r) =>
              r.target === 'NOT_BUY' &&
              (r.productName?.trim() || '') === pName,
          );
          if (matched && matched.completed !== false) {
            completedProducts.push(pName);
          } else {
            if (matched && matched.completed === false) {
              partialProducts.push(pName);
            }
            remainingProducts.push(pName);
          }
        }
        notBuyCompletedCount = completedProducts.length;
        notBuyDone = notBuyCompletedCount === notBuyTotalCount;
      }
    }
  }

  const allDone = buyDone && notBuyDone;
  const hasAnyIncompleteResponse = responses.some((r) => r.completed === false);
  const isPartial =
    !allDone &&
    (hasAnyIncompleteResponse ||
      partialProducts.length > 0 ||
      (notBuyCompletedCount > 0 && !notBuyDone) ||
      (isDual && buyDone && !notBuyDone));

  const nextTarget: 'BUY' | 'NOT_BUY' = isCancelled
    ? 'NOT_BUY'
    : !buyDone
      ? 'BUY'
      : !notBuyDone
        ? 'NOT_BUY'
        : 'BUY';

  return {
    isCancelled,
    isDual,
    unboughtProducts,
    buyDone,
    notBuyDone,
    notBuyCompletedCount,
    notBuyTotalCount,
    completedProducts,
    partialProducts,
    remainingProducts,
    isPartial,
    allDone,
    nextTarget,
  };
}

