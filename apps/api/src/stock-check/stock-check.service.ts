import { Injectable, Logger } from '@nestjs/common';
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
  ) {}

  async check(ownBranchId: string | null, rawCode: string, now: Date = new Date()): Promise<StockCheck> {
    const code = rawCode.trim();
    const sku = code
      ? await this.prisma.productSku.findFirst({
          where: { active: true, OR: [{ upc: code }, { sku: code }] },
          include: { model: true },
          orderBy: { sku: 'asc' },
        })
      : null;

    const promo = await this.promotionOf(sku?.upc ?? code, now);
    if (!sku) {
      return {
        code,
        found: false,
        product: null,
        promotion: promo.promotion,
        promotionStatus: promo.status,
        hasOwnBranch: false,
        branches: [],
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
    };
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
