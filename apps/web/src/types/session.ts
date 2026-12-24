export type WorkflowState =
  | 'WALK_IN'
  | 'DEMO'
  | 'DECISION'
  | 'PRODUCT_SELECTION'
  | 'STOCK_REQUESTED'
  | 'SEARCHING'
  | 'FOUND'
  | 'SENT_TO_CASHIER'
  | 'CASHIER_RECEIVED'
  | 'CASHIER_SCAN'
  | 'BILL_OPENED'
  | 'COMPLETED';

// UI outcome, not a choice of physical state/outcome storage (OQ-04).
export type Outcome = 'NOT_BUY' | 'OUT_OF_STOCK' | 'CUSTOMER_CANCELLED';
export type Role = 'ADMIN' | 'MANAGER' | 'STAFF' | 'STOCK' | 'CASHIER';

export interface Branch {
  id: string;
  code: string;
  name: string;
  phone: string;
}

export interface StaffMember {
  id: string;
  staffId: string;
  firstName?: string;
  lastName?: string;
  name: string;
  branchCode: string;
  branchName: string;
  roles: Role[];
  active: boolean;
}

export interface MockUser {
  staffId: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  roles: Role[];
  branch: string;
  branchCode?: string;
}

export interface ProductModel {
  id: string;
  category: string;
  name: string;
  code: string;
}

export interface ProductSKU {
  id: string;
  modelId: string;
  modelName: string;
  category: string;
  sku: string;
  name: string;
  color?: string;
  storage?: string;
  memory?: string;
  price?: number | null;
  attributes?: Record<string, string>;
}

export interface Product {
  id: string;
  category: string;
  product: string;
  model: string;
  /** The model's own name when `model` shows the SKU name instead; the IMEI/SN rule (D125) reads both, as the server does. */
  modelName?: string;
  sku: string;
  price?: number | null;
  stock?: number;
  /** Where `stock` comes from: `unlimited` = the ADMIN switch is on (D59, nothing is blocked), `erp` = warroom (D52), `manual` = kept by ADMIN (D41). */
  stockSource?: 'unlimited' | 'erp' | 'manual';
  /** ISO time of the warroom snapshot behind an `erp` stock number. */
  erpAsOf?: string | null;
  branchActive?: boolean;
  color?: string;
  storage?: string;
  memory?: string;
  attributes?: Record<string, string>;
}

/** D127: card options (banks/issuers and installment months) for payment methods */
export interface PaymentCardOption {
  id: string;
  paymentMethodId: string;
  name: string;
  active: boolean;
  position: number;
  installmentMonths?: number[] | null;
}

/** A payment method staff can pick (F6): kept by ADMIN. The name is what a session stores. */
export interface PaymentMethod {
  id: string;
  name: string;
  active: boolean;
  position: number;
  /** D89: the FMP payment type this method is filed under; null = not set (FileMaker is told "อื่นๆ") */
  fmpType: string | null;
  /** D127: card options (e.g. for Full Credit Card and 0% Credit Card) */
  cardOptions?: PaymentCardOption[];
}

export interface CategoryAttributeSpec {
  key: string;
  label: string;
  options?: string[];
  required?: boolean;
}

/** A product category (D72), kept by ADMIN and added by the warroom sync. The name is what products store. */
export interface Category {
  id: string;
  name: string;
  active: boolean;
  position: number;
  /** accessory-like: not offered as a main product in the picker */
  isAccessory: boolean;
  /** created by the warroom sync */
  erpManaged: boolean;
  /** D142: specification templates for this category */
  attributes?: CategoryAttributeSpec[];
  /** back office list only */
  productCount?: number;
}

/** D130: where an order sent to the cashier goes: the real FileMaker (U•POS), nowhere, or the test FileMaker. */
export type FmpPushMode = 'production' | 'off' | 'uat';

/** Global ADMIN switches (D59, D130). `updatedAt` / `updatedBy` are sent to ADMIN only. */
export interface AppSettings {
  stockUnlimited: boolean;
  fmpPushMode: FmpPushMode;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

/** One main product of a session (F3): the catalog entry picked and how many. */
export interface SelectionItem {
  /** `SessionItem.id` on the server; absent while the item only exists in the browser. */
  id?: string;
  /** `product.id` is the SKU id. */
  product: Product;
  quantity: number;
  /** D92/D101: the serial numbers STOCK scanned at the shelf, in the order scanned; `id` lets STOCK remove a wrong scan. */
  serials?: { id: string; sn: string }[];
}

export interface PaymentDetail {
  method: string;
  cardType?: string | null;
  installmentMonths?: number | null;
}

export type ReceiptType = 'TAX_CORPORATE' | 'TAX_INDIVIDUAL' | 'SIMPLIFIED';

export type DiscountType = 'GENERAL' | 'ENTERPRISE' | 'EDU' | 'UNIDAYS' | 'MED';

export type CustomerSource =
  | 'WALK_IN'
  | 'STORE_PICKUP'
  | 'OTHER'
  | 'WEBSITE'
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'TIKTOK'
  | 'LINE_OA'
  | 'GOOGLE_SEARCH'
  | 'INFLUENCER'
  | 'FRIEND_REFERRAL'
  | 'EVENT_BOOTH'
  | 'FLYER_PRINT'
  | 'RETURNING_CUSTOMER';

export interface Selection {
  /** The main products, in the order the staff added them; empty = none chosen yet. */
  items: SelectionItem[];
  accessories: Record<string, string>;
  ontop: string[];
  points: string[];
  burnPoints: string[];
  payments: string[];
  /** D127: structured payment details including cardType and installmentMonths */
  paymentDetails?: PaymentDetail[];
  /** D121: customer requests VAT refund (tourists). */
  vatRefund?: boolean;
  /** D121 / D128: derived tax invoice boolean for compatibility; prefer `receiptType`. */
  taxInvoice?: boolean;
  /** D128: selected receipt type (required before confirming). */
  receiptType?: ReceiptType | null;
  /** D146: selected discount type (required before confirming). */
  discountType?: DiscountType | null;
  /** D146: customer acquisition / lead source channel (required before confirming). */
  customerSource?: CustomerSource | null;
  /** SES-55 / D205: what the customer pays (baht). */
  paidAmount?: number | null;
  /** D206: per On top picked: its amount (baht) and, for a trade-in, the UTEC / COMASIA contract number. */
  ontopDetails?: OntopDetail[];
  /** D206: per points card: the membership number and the points burned on it. */
  pointDetails?: PointDetail[];
}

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

export type Timestamp =
  | 'customer_walk_in_at'
  | 'demo_start_at'
  | 'demo_end_at'
  | 'decision_at'
  | 'product_selection_start_at'
  | 'product_selection_confirmed_at'
  | 'stock_started_at'
  | 'stock_found_at'
  | 'cashier_received_at'
  | 'cashier_scan_at'
  | 'bill_opened_at'
  | 'cancelled_at';

export interface SessionEventItem {
  id: string;
  eventType: string;
  actorStaffId: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
}

/** A back-office customer type (D57, D69, D70): its letter is the queue letter ("A012") and the sort order. */
export interface CustomerType {
  id: string;
  letter: string;
  name: string;
  description?: string | null;
  active: boolean;
  paymentMethods?: string[] | null;
  ontop?: string[] | null;
  points?: string[] | null;
  burnPoints?: string[] | null;
}

export interface MockSession {
  id?: string;
  /** The branch's phone and the address its receipt QR opens (F9, F10). */
  branchPhone?: string;
  branchRegistrationUrl?: string;
  /** Internal key (SES-YYYYMMDD-NNNNNN): React keys, lookups, links. Staff see `queue` instead (D57). */
  reference: string;
  /** What staff call the customer by, e.g. "A012" (letter + number); before confirmation it is the phone number (D70). */
  queue: string;
  queueNo?: number | null;
  queueLetter?: string | null;
  customerTypeId?: string;
  customerTypeLetter?: string;
  customerTypeName?: string;
  branchCode: string;
  branchName: string;
  phone: string;
  staffId: string;
  state: WorkflowState;
  selection: Selection;
  confirmed: boolean;
  outcome?: Outcome;
  reason?: string;
  otherReason?: string;
  cancelledBy?: string;
  /** F17 (D60): the bill U•POS opened for this order, as U•POS reported it: its number and the real time. */
  posBillNo?: string;
  posBillOpenedAt?: string;
  /** D121 / D128: customer requests VAT refund or receipt type */
  vatRefund?: boolean;
  taxInvoice?: boolean;
  receiptType?: ReceiptType | null;
  /** D146: discount type and customer acquisition source */
  discountType?: DiscountType | null;
  customerSource?: CustomerSource | null;
  /** D100: the order's FileMaker side: the latest message SES sent and what FileMaker answered (null: nothing sent). */
  fmp?: FmpStatus | null;
  /** F12: when and by whom stock acknowledged this cancel; absent while stock still has to act. */
  stockAckAt?: string;
  stockAckBy?: string;
  /** F11: the cancelled session this one was bought again from, and the one that replaced this (cancelled) one. */
  rebuyOf?: { id: string; reference: string };
  rebuiltAs?: { id: string; reference: string };
  stockPendingReview?: {
    missingItems: string[];
    /** `SessionItem.id`s of the missing main products (F3). */
    missingItemIds?: string[];
    foundItems: string[];
    stockNote?: string;
    reportedAt: string;
    acknowledgedAt?: string;
    acknowledgedBy?: string;
  };
  timestamps: Partial<Record<Timestamp, string>>;
  events?: SessionEventItem[];
  /** D134: Apple device categories surveyed in Step 2 */
  currentAppleDevices?: string[];
  /** D140: Survey responses recorded for this session */
  surveyResponses?: SurveyResponseItem[];
  /** D153: Step 3 product recommendations state */
  recommendationsReviewed?: boolean;
  recommendationRecords?: Array<{
    id: string;
    name: string;
    skuCode: string;
    section: 'MAIN' | 'ADDITIONAL';
    status: 'RECOMMENDED' | 'INTERESTED' | 'OWNED' | 'OLD_MODEL' | 'NONE';
  }>;
}

export type SurveyTarget = 'BUY' | 'NOT_BUY';
export type SurveyQuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';

export interface SurveyQuestion {
  id: string;
  target: SurveyTarget;
  title: string;
  description?: string | null;
  questionType: SurveyQuestionType;
  options?: string[] | null;
  allowOther?: boolean;
  required: boolean;
  requiredNow?: boolean;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SurveyAnswer {
  questionId: string;
  questionTitle: string;
  questionType: string;
  answer: string | string[];
}

export interface SurveyResponseItem {
  id: string;
  sessionId: string;
  target: SurveyTarget;
  productName?: string | null;
  actorStaffId: string;
  completed?: boolean;
  unboughtProducts?: string[];
  answers: SurveyAnswer[];
  createdAt: string;
  updatedAt?: string;
}

export type AppView =
  | 'staff'
  | 'stock'
  | 'surveys'
  | 'products'
  | 'logs'
  | 'dashboard'
  | 'stockcheck'
  | 'preinterest'
  | 'admin';

/** D100: what the shop sees of FileMaker for one order. */
export interface FmpStatus {
  /** delivery of SES's message: pending / sending / sent / failed; skipped = held back by ADMIN's switch (D130) */
  status: 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' | 'superseded';
  /** D130: which FileMaker it went to: PRODUCTION, UAT, or NONE (skipped) */
  target?: 'PRODUCTION' | 'UAT' | 'NONE';
  attempts: number;
  error: string | null;
  /** FileMaker's answer (the `ses` script or a callback): success / error / reported; null = no answer yet */
  ackStatus: 'success' | 'error' | 'reported' | null;
  ackMessage: string | null;
  /** D140: why this needs a person, by the API's one rule (the same as Admin's "ออเดอร์ที่ต้องดู"); null = it does not */
  attention?: 'failed' | 'stuck' | 'ack-error' | 'sn-skipped' | null;
  /** D183: serials FileMaker left off the held bill (its `snCheck`): code SN_NOT_FOUND, SN_WRONG_BRANCH, ... */
  snMissing?: { sn: string; partNo: string | null; code: string | null; branch: string | null; model: string | null }[];
  at: string;
}
