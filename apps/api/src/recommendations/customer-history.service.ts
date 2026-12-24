import { Injectable, Logger } from '@nestjs/common';
import { SessionsService, type CustomerPurchaseItem } from '../sessions/sessions.service';
import { FloorAssistClient, FloorAssistError } from './floor-assist.client';

interface FaOwned {
  taxonomy?: string | null;
  group?: string | null;
  display_name?: string | null;
  product_name?: string | null;
}

interface FaPurchase {
  bill?: string | null;
  date?: string | null;
  time?: string | null;
  upc?: string | null;
  name?: string | null;
  category?: string | null;
  brand?: string | null;
}

interface FaCustomerHistory {
  found?: boolean;
  owned?: FaOwned[];
  purchases?: FaPurchase[];
}

export interface CustomerLookup {
  phone: string;
  currentAppleDevices: string[] | null;
  purchaseHistory: CustomerPurchaseItem[];
  source: 'floor-assist' | 'ses' | 'both' | 'none';
}

/** Step-2 categories (customerAppleCategories) that a device taxonomy family or a product name points to. */
const FAMILY_CATEGORY: Record<string, string> = {
  iPhone: 'iPhone',
  iPad: 'iPad',
  Mac: 'Mac',
  Watch: 'Watch',
  'Air Pod': 'AirPods',
};

const NAME_CATEGORY: [RegExp, string][] = [
  [/airtag/i, 'AirTag'],
  [/homepod/i, 'HomePod'],
  [/apple\s*tv|\btv\s*4k\b/i, 'Apple TV'],
  [/airpods?|air\s*pods?/i, 'AirPods'],
  [/macbook|imac|mac\s*(mini|studio|pro)\b/i, 'Mac'],
  [/apple\s*watch|\bwatch\s*(se|series|ultra)\b/i, 'Watch'],
  [/ipad/i, 'iPad'],
  [/iphone/i, 'iPhone'],
];

const ORDER = ['iPhone', 'iPad', 'Mac', 'Watch', 'AirPods', 'Apple TV', 'HomePod', 'AirTag'];

/** D220: guess the category from a device taxonomy ("iPhone|pro max") or, failing that, from the product name. */
export function appleCategoryOf(taxonomy?: string | null, name?: string | null): string | null {
  const family = (taxonomy ?? '').split('|')[0].trim();
  if (FAMILY_CATEGORY[family]) return FAMILY_CATEGORY[family];
  const text = name ?? '';
  for (const [pattern, category] of NAME_CATEGORY) if (pattern.test(text)) return category;
  return null;
}

function thaiDate(iso: string): string {
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(new Date(iso));
}

/**
 * D220: Step 2 looks the customer up in Floor Assist first and merges what SES already knows (D135/D202). The phone is
 * sent only from here (server side), never logged and never cached. Floor Assist failing never blocks the sale.
 */
@Injectable()
export class CustomerHistoryService {
  private readonly logger = new Logger(CustomerHistoryService.name);

  constructor(
    private readonly sessions: SessionsService,
    private readonly floorAssist: FloorAssistClient,
  ) {}

  async lookup(phone?: string): Promise<CustomerLookup> {
    const ses = await this.sessions.getCustomerHistory(phone);
    const fa = await this.fromFloorAssist(ses.phone || phone?.trim() || '');

    const devices = new Set<string>(ses.currentAppleDevices ?? []);
    const faDevices = new Set<string>();
    for (const o of fa?.owned ?? []) {
      if (o.group && o.group !== 'devices') continue;
      const category = appleCategoryOf(o.taxonomy, o.display_name ?? o.product_name);
      if (category) faDevices.add(category);
    }
    for (const p of fa?.purchases ?? []) {
      // the brand column is sometimes wrong (an Apple TV filed under TP-LINK), so the name counts too
      if (!/^apple$/i.test(p.brand ?? '') && !/^\s*apple\b/i.test(p.name ?? '')) continue;
      const category = appleCategoryOf(null, p.name);
      if (category) faDevices.add(category);
    }
    for (const c of faDevices) devices.add(c);

    const purchaseHistory: CustomerPurchaseItem[] = [...ses.purchaseHistory];
    const seen = new Map<string, number>();
    for (const p of fa?.purchases ?? []) {
      if (!p.name || !p.date) continue;
      const base = `${p.bill ?? ''}-${p.upc ?? p.name}`;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      const at = new Date(`${p.date}T${p.time || '00:00'}:00+07:00`);
      if (Number.isNaN(at.getTime())) continue;
      purchaseHistory.push({
        id: `fa-${base}-${n}`,
        category: p.category || 'สินค้า',
        title: p.name,
        subtitle: p.brand || '',
        purchasedDateText: thaiDate(at.toISOString()),
        purchasedAt: at.toISOString(),
      });
    }
    purchaseHistory.sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));

    const fromFa = Boolean(fa?.found) && (faDevices.size > 0 || (fa?.purchases?.length ?? 0) > 0);
    const fromSes = (ses.currentAppleDevices?.length ?? 0) > 0 || ses.purchaseHistory.length > 0;
    return {
      phone: ses.phone,
      currentAppleDevices: devices.size
        ? ORDER.filter((c) => devices.has(c)).concat([...devices].filter((c) => !ORDER.includes(c)))
        : null,
      purchaseHistory,
      source: fromFa && fromSes ? 'both' : fromFa ? 'floor-assist' : fromSes ? 'ses' : 'none',
    };
  }

  private async fromFloorAssist(phone: string): Promise<FaCustomerHistory | null> {
    if (!phone || !this.floorAssist.configured) return null;
    try {
      return await this.floorAssist.post<FaCustomerHistory>('/api/customer-history', { phone }, 0);
    } catch (error) {
      if (!(error instanceof FloorAssistError)) throw error;
      this.logger.warn('Floor Assist customer history is not available; using SES history only');
      return null;
    }
  }
}
