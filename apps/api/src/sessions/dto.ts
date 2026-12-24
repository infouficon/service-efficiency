import { Type } from 'class-transformer';
import { IsCustomerPhone } from '../common/phone.util';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const RECEIPT_TYPES = [
  'TAX_CORPORATE',
  'TAX_INDIVIDUAL',
  'SIMPLIFIED',
] as const;

export type ReceiptTypeValue = (typeof RECEIPT_TYPES)[number];

export const DISCOUNT_TYPES = [
  'GENERAL',
  'ENTERPRISE',
  'EDU',
  'UNIDAYS',
  'MED',
] as const;

export type DiscountTypeValue = (typeof DISCOUNT_TYPES)[number];

export const CUSTOMER_SOURCES = [
  'WALK_IN',
  'STORE_PICKUP',
  'OTHER',
  'WEBSITE',
  'FACEBOOK',
  'INSTAGRAM',
  'TIKTOK',
  'LINE_OA',
  'GOOGLE_SEARCH',
  'INFLUENCER',
  'FRIEND_REFERRAL',
  'EVENT_BOOTH',
  'FLYER_PRINT',
  'RETURNING_CUSTOMER',
] as const;

export type CustomerSourceValue = (typeof CUSTOMER_SOURCES)[number];

export const STEP_ACTIONS = [
  'startDemo',
  'endDemo',
  'buy',
  'startSelection',
  'search',
  'found',
  'send',
  // D105: no receive / scan / bill: the cashiers work in U•POS, which reports the bill and the payment (/integrations/pos/bills).
  // `complete` is ADMIN's fallback while U•POS reports nothing.
  'complete',
] as const;

export type StepAction = (typeof STEP_ACTIONS)[number];

/** D226: one accessory named at Step 1 under "อื่นๆ". */
export class InterestedAccessoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  accessoryName!: string;

  @IsInt()
  @Min(1)
  @Max(99)
  quantity!: number;
}

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  branchId?: string;

  /** D56, D120, D133: a walk-in can start at interested products before phone number is entered. */
  @IsOptional()
  @ValidateIf((_obj, val) => val !== undefined && val !== null && val !== '')
  @IsString()
  @IsCustomerPhone()
  phone?: string;

  /** D57: the customer type picked at the phone step. Left out, the active type with the lowest letter is used. */
  @IsOptional()
  @IsString()
  @MaxLength(36)
  customerTypeId?: string;

  /** D134: customer's currently used Apple product categories */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  currentAppleDevices?: string[];

  /** D131, D132: the product(s) the customer was interested in at walk-in (optional, up to 3 SKUs). */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  skuId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  skuIds?: string[];

  /** D226: Step 1's 9th tile "อื่นๆ". Its accessory detail is optional; without it only the word is kept. */
  @IsOptional()
  @IsBoolean()
  interestedOther?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => InterestedAccessoryDto)
  accessories?: InterestedAccessoryDto[];
}

/** D92: the serial numbers scanned for one main product (`itemId` = the SessionItem), exactly `quantity` of them. */
export class StepSerialsDto {
  @IsString()
  @MaxLength(36)
  itemId!: string;

  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  sn!: string[];
}

/** D101: one serial number STOCK just scanned for one main product (the order's SessionItem). */
export class AddSerialDto {
  @IsString()
  @MaxLength(36)
  itemId!: string;

  @IsString()
  @MaxLength(80)
  sn!: string;
}

export class AdvanceStepDto {
  @IsIn(STEP_ACTIONS)
  action!: StepAction;

  /** D92: for `send`: the serial numbers; left out (D101), the ones STOCK scanned while searching are used and must be complete. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => StepSerialsDto)
  serials?: StepSerialsDto[];

  /**
   * Retired by D111 (was D103 "send with serials missing"): always refused with a Thai message. Kept in the DTO only so a stock
   * screen left open from before the change gets that message instead of the validator's "property should not exist".
   */
  @IsOptional()
  @IsBoolean()
  serialsLater?: boolean;
}

export class NotBuyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  reason!: string;

  @IsOptional()
  @IsString()
  otherReason?: string;
}

export class CancelSessionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  reason!: string;

  @IsOptional()
  @IsString()
  otherReason?: string;
}

/** F13: the cashier sends an order back to stock; the reason is required (`อื่น ๆ` needs text, like every other reason). */
export class CashierRejectDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  reason!: string;

  @IsOptional()
  @IsString()
  otherReason?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  wrongItems?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  wrongItemIds?: string[];

  @IsOptional()
  @IsObject()
  wrongItemDetails?: Record<string, { reason: string; note?: string }>;
}

export class OutOfStockDto {
  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  otherReason?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  outOfStockItems?: string[];

  @IsOptional()
  @IsIn(['cancel', 'partial'])
  action?: 'cancel' | 'partial';

  @IsOptional()
  @IsString()
  note?: string;
}

export class AccessorySelectionDto {
  @IsString()
  @IsNotEmpty()
  accessoryName!: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}

/** One main product of a session (F3): a SKU (its id or its SKU code) and how many. */
export class SessionItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  skuId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}

export class SessionPaymentDetailDto {
  @IsString()
  @MaxLength(64)
  method!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  cardType?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  installmentMonths?: number;
}

/** D206: what STAFF noted for one On top (reference-details.ts). */
export class OntopDetailDto {
  @IsString()
  @MaxLength(64)
  name!: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999)
  amount?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  tradeInRef?: string | null;
}

/** D206: what STAFF noted for one points card (reference-details.ts). */
export class PointDetailDto {
  @IsString()
  @MaxLength(64)
  card!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  memberNo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99_999_999)
  burned?: number | null;
}

export class UpdateSelectionDto {
  @IsOptional()
  @ValidateIf((_obj, val) => val !== undefined && val !== null && val !== '')
  @IsString()
  @IsCustomerPhone()
  phone?: string;

  /** The main products as a whole list; left out, the current ones stay. An empty list clears them. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SessionItemDto)
  items?: SessionItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccessorySelectionDto)
  accessories?: AccessorySelectionDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ontop?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  points?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  burnPoints?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  payments?: string[];

  /** D127: structured payment details with optional cardType and installmentMonths */
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SessionPaymentDetailDto)
  paymentDetails?: SessionPaymentDetailDto[];

  /** D121: customer requests VAT refund (tourists). */
  @IsOptional()
  @IsBoolean()
  vatRefund?: boolean;

  /** D121: customer requests full tax invoice (legacy flag, derived when receiptType is set). */
  @IsOptional()
  @IsBoolean()
  taxInvoice?: boolean;

  /** D128: customer receipt type choice (corporate tax invoice, individual tax invoice, simplified receipt). */
  @IsOptional()
  @IsIn(RECEIPT_TYPES)
  receiptType?: ReceiptTypeValue;

  /** D134: customer's currently used Apple product categories */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  currentAppleDevices?: string[];

  /** D146: customer discount type category. */
  @IsOptional()
  @IsIn(DISCOUNT_TYPES)
  discountType?: DiscountTypeValue;

  /** D146: customer acquisition / lead source channel. */
  @IsOptional()
  @IsIn(CUSTOMER_SOURCES)
  customerSource?: CustomerSourceValue;

  /** D198: customer recommendation records from Step 3 */
  @IsOptional()
  @IsArray()
  recommendationRecords?: Record<string, unknown>[];

  /** SES-55 / D205: what the customer pays, in baht; `null` clears it. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999)
  paidAmount?: number | null;

  /** D206: amount and trade-in number per On top picked; `null` clears them, left out they stay. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => OntopDetailDto)
  ontopDetails?: OntopDetailDto[] | null;

  /** D206: membership number and points burned per points card; `null` clears them, left out they stay. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PointDetailDto)
  pointDetails?: PointDetailDto[] | null;

  /**
   * D205 single boxes, replaced by the lists above. Still accepted (and ignored) so a page opened before 1.0.21 can keep
   * saving instead of failing validation until it is reloaded.
   */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  ontopAmount?: number | null;

  @IsOptional()
  @IsString()
  tradeInRef?: string | null;

  @IsOptional()
  @IsString()
  memberNo?: string | null;

  @IsOptional()
  @IsInt()
  burnedPoints?: number | null;
}

export class ReportStockMissingDto {
  /** What is missing, as text for the review and the history (accessories are matched by this name). */
  @IsArray()
  @IsString({ each: true })
  missingItems!: string[];

  /** F3: the ids of the missing main products (`SessionItem.id`). Left out, they are matched by name, as before F3. */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  missingItemIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  foundItems?: string[];

  @IsOptional()
  @IsString()
  stockNote?: string;
}

export class ResolveStockReviewDto {
  @IsIn(['ACCEPT_PARTIAL', 'CHANGE_ITEMS', 'CANCEL'])
  action!: 'ACCEPT_PARTIAL' | 'CHANGE_ITEMS' | 'CANCEL';

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  otherReason?: string;
}

export class ChangeSessionItemDto {
  @IsString()
  @IsNotEmpty()
  oldItemId!: string;

  @IsString()
  @IsNotEmpty()
  newSkuId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(191)
  reason!: string;

  @IsOptional()
  @IsString()
  note?: string;
}
