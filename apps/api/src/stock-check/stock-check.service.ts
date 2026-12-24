import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { PublicAccount } from '../accounts/accounts.service';
import { SerialCheckService } from '../warroom/serial-check.service';
import { FloorAssistClient, FloorAssistError } from '../recommendations/floor-assist.client';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';

interface FaOverlay {
  upc: string;
  normalPrice?: number | null;
  discountedPrice?: number | null;
  proStart?: string | null;
  proEnd?: string | null;
}

export interface Promotion {
  normalPrice: number | null;
  discountedPrice: number;
  /** ISO dates (Bangkok), both ends included */
  startsOn: string;
  endsOn: string;
}

export interface BranchStock {
  id: string;
  code: string;
  name: string;
  isOwn: boolean;
  /** straight-line km from the staff's own branch; null when either branch has no position (D221) */
  distanceKm: number | null;
  stock: number | null;
  stockSource: 'unlimited' | 'erp' | 'manual' | null;
  asOf: Date | null;
  /** D223: the scanned serial is physically in this branch's stock record */
  holdsSerial: boolean;
}

/** D223: what was found for a scanned Serial No. / IMEI (asked of FileMaker). */
export interface SerialFound {
  sn: string;
  state: 'found' | 'not-found' | 'unavailable';
  reason?: string;
  branchCode?: string | null;
  branchName?: string | null;
  stockStatus?: string;
}

export interface StockCheck {
  code: string;
  found: boolean;
  product: {
    sku: string;
    upc: string | null;
    name: string;
    modelName: string;
    price: number | null;
  } | null;
  /** from Floor Assist; `unavailable` = it did not answer or is not set up, so "no promotion" is not known */
  promotion: Promotion | null;
  promotionStatus: 'ok' | 'unavailable';
  hasOwnBranch: boolean;
  branches: BranchStock[];
  /** D223: present when the code looked like a Serial No. / IMEI and no SKU carries it as a barcode */
  serial: SerialFound | null;
}

/** dd/mm/yyyy (Floor Assist) -> yyyy-mm-dd, or null */
function isoDay(text?: string | null): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((text ?? '').trim());
  if (!m) return null;
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

/** The day it is in Bangkok, from the server clock (never the client's). */
function bangkokToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(now);
}

/** D223: an IMEI (15 digits) or an Apple serial (starts with a letter, 8-20 letters and digits), D124/D125. A UPC (12-13 digits) is neither. */
export function looksLikeSerial(code: string): boolean {
  const c = code.trim().toUpperCase();
  return /^\d{15}$/.test(c) || /^[A-Z][A-Z0-9]{7,19}$/.test(c);
}

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * D221: scan a barcode, see the price (SES), the promotion (Floor Assist) and the stock of every branch (SES), the staff's
 * own branch first and then the nearest. Read only.
 */
@Injectable()
export class StockCheckService {
  private readonly logger = new Logger(StockCheckService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly floorAssist: FloorAssistClient,
    private readonly serials: SerialCheckService,
  ) {}

  private skuByCode(code: string) {
    return this.prisma.productSku.findFirst({
      where: { active: true, OR: [{ upc: code }, { sku: code }] },
      include: { model: true },
      orderBy: { sku: 'asc' },
    });
  }

  async check(user: Pick<PublicAccount, 'branchId'>, rawCode: string, now: Date = new Date()): Promise<StockCheck> {
    const ownBranchId = user.branchId ?? null;
    const code = rawCode.trim();
    let sku = code ? await this.skuByCode(code) : null;

    // D223: not a barcode of any SKU, but shaped like an IMEI or a Serial No.: ask FileMaker which product it is
    let serial: SerialFound | null = null;
    let serialUpc: string | null = null;
    if (!sku && looksLikeSerial(code)) {
      const located = await this.locateSerial(user as PublicAccount, code);
      serial = located.serial;
      serialUpc = located.upc;
      if (serialUpc) sku = await this.skuByCode(serialUpc);
    }

    const promo = await this.promotionOf(sku?.upc ?? serialUpc ?? code, now);
    if (!sku) {
      return {
        code,
        found: false,
        product: null,
        promotion: promo.promotion,
        promotionStatus: promo.status,
        hasOwnBranch: false,
        branches: [],
        serial,
      };
    }

    const [branches, stocks] = await Promise.all([
      this.prisma.branch.findMany({ where: { active: true }, orderBy: { code: 'asc' } }),
      this.products.stockAcrossBranches(sku.id),
    ]);
    const stockOf = new Map(stocks.map((s) => [s.branchId, s]));
    const own = branches.find((b) => b.id === ownBranchId) ?? null;
    const ownPos =
      own && own.latitude != null && own.longitude != null
        ? { latitude: own.latitude, longitude: own.longitude }
        : null;

    const rows: BranchStock[] = branches.map((b) => {
      const s = stockOf.get(b.id);
      const km =
        ownPos && b.latitude != null && b.longitude != null
          ? distanceKm(ownPos, { latitude: b.latitude, longitude: b.longitude })
          : null;
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        isOwn: b.id === ownBranchId,
        distanceKm: b.id === ownBranchId ? 0 : km === null ? null : Math.round(km * 10) / 10,
        stock: s ? s.stock : null,
        stockSource: s ? s.source : null,
        asOf: s?.asOf ?? null,
        holdsSerial: serial?.state === 'found' && serial.branchCode === b.code,
      };
    });
    // own branch, then by distance, then the ones without a position by code
    rows.sort((a, b) => {
      if (a.isOwn !== b.isOwn) return a.isOwn ? -1 : 1;
      if ((a.distanceKm === null) !== (b.distanceKm === null)) return a.distanceKm === null ? 1 : -1;
      if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm)
        return a.distanceKm - b.distanceKm;
      return a.code.localeCompare(b.code);
    });

    return {
      code,
      found: true,
      product: {
        sku: sku.sku,
        upc: sku.upc,
        name: sku.name,
        modelName: sku.model.name,
        price: sku.price != null ? Number(sku.price) : null,
      },
      promotion: promo.promotion,
      promotionStatus: promo.status,
      hasOwnBranch: own !== null,
      branches: rows,
      serial,
    };
  }

  private async locateSerial(user: PublicAccount, code: string): Promise<{ serial: SerialFound; upc: string | null }> {
    const sn = code.toUpperCase();
    try {
      const answer = await this.serials.locate(user, sn);
      if (answer.status !== 'ok') return { serial: { sn, state: 'unavailable', reason: answer.reason }, upc: null };
      if (!answer.unit) return { serial: { sn, state: 'not-found' }, upc: null };
      return {
        serial: {
          sn,
          state: 'found',
          branchCode: answer.unit.branchCode,
          branchName: answer.unit.branchName,
          stockStatus: answer.unit.status,
        },
        upc: answer.unit.upc,
      };
    } catch (error) {
      if (!(error instanceof ForbiddenException)) throw error;
      return {
        serial: { sn, state: 'unavailable', reason: 'สิทธิ์ค้นด้วย Serial: ฝ่ายคลัง, หน้าร้าน หรือ ADMIN เท่านั้น' },
        upc: null,
      };
    }
  }

  private async promotionOf(
    upc: string,
    now: Date,
  ): Promise<{ promotion: Promotion | null; status: 'ok' | 'unavailable' }> {
    if (!upc || !this.floorAssist.configured) return { promotion: null, status: 'unavailable' };
    try {
      const data = await this.floorAssist.get<{ overlays?: FaOverlay[] }>('/api/promo-file-prices', {}, 10 * 60_000);
      const today = bangkokToday(now);
      for (const o of data.overlays ?? []) {
        if (o.upc !== upc || typeof o.discountedPrice !== 'number') continue;
        const startsOn = isoDay(o.proStart);
        const endsOn = isoDay(o.proEnd);
        if (!startsOn || !endsOn || today < startsOn || today > endsOn) continue;
        return {
          promotion: {
            normalPrice: typeof o.normalPrice === 'number' ? o.normalPrice : null,
            discountedPrice: o.discountedPrice,
            startsOn,
            endsOn,
          },
          status: 'ok',
        };
      }
      return { promotion: null, status: 'ok' };
    } catch (error) {
      if (!(error instanceof FloorAssistError)) throw error;
      this.logger.warn('Floor Assist promotions are not available');
      return { promotion: null, status: 'unavailable' };
    }
  }
}
