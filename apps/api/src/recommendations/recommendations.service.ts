import { Injectable, Logger } from '@nestjs/common';
import type { PublicAccount } from '../accounts/accounts.service';
import { SessionsService } from '../sessions/sessions.service';
import { FloorAssistClient, FloorAssistError } from './floor-assist.client';
import {
  accessoryCategoryOf,
  searchWordOf,
  slugOf,
  taxonomyLabel,
} from './taxonomy-labels';

export interface RecommendationVariant {
  skuCode: string;
  name: string;
  price: number;
}

/** One card: a slot (Section 1) or an opportunity (Section 2). `id` is stable so a saved record finds its card again. */
export interface RecommendationCard {
  id: string;
  category: string;
  brand: string;
  skuCode: string;
  name: string;
  price: number;
  accessoryCategory?: string;
  variants: RecommendationVariant[];
}

export interface RecommendationsResult {
  /** false when Floor Assist is not configured or did not answer; the step then shows no cards and staff go on. */
  available: boolean;
  groups: { productName: string; cards: RecommendationCard[] }[];
  additional: RecommendationCard[];
}

interface FaAccessoryItem {
  upc: string;
  productName: string;
  brand: string;
  price: number;
}
interface FaAccessories {
  slots?: { taxonomy: string; items?: FaAccessoryItem[] }[];
}
interface FaDevice {
  id: string;
  modelKey: string;
  name: string;
  taxonomy: string;
  priceFrom: number;
}
interface FaOpportunity {
  available?: boolean;
  results?: { taxonomy: string; score: number }[];
}
interface FaTaxonomies {
  taxonomies?: { taxonomy: string; group: string }[];
}
interface FaSearchResult {
  upc: string;
  product_name: string;
  brand?: string;
  taxonomy?: string;
  price_sell?: number;
}
interface FaSearch {
  results?: FaSearchResult[];
}

const SLOTS_PER_PRODUCT = 6;
const LIMIT_PER_SLOT = 12;
const MAX_ADDITIONAL = 4;
const OPPORTUNITY_TOP_K = 12;
const ADDITIONAL_GROUPS = new Set(['devices', 'apple_accessories']);

const norm = (s: string) => s.trim().toLowerCase();

const APPLECARE_TAXONOMY = 'Software & AppleCare';
/**
 * D226: the same model is spelled differently in SES and in Floor Assist ("MacBook Air (M3) 13\"" / "13 inch MacBook Air (M3)",
 * "iPad Air (M2) 11\"" / "iPad Air 11-inch (M2)"). The key keeps every word, the screen size and the chip, drops the
 * punctuation, the "GPS"/"Cellular" words and the order; two names are the same model only when all of that is equal.
 */
export function modelKey(name: string): string {
  const t = name
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/(\d+(?:\.\d+)?)\s*-?\s*(?:inch|in)\b/g, '$1in ')
    .replace(/(\d+(?:\.\d+)?)\s*"/g, '$1in ')
    .replace(/[()+,]/g, ' ')
    .split(/[\s/]+/)
    .filter((w) => w && w !== 'gps' && w !== 'cellular' && w !== '-');
  return t.sort().join(' ');
}
/** The family of a model for a broader search ("MacBook Air (M3) 13\"" -> "MacBook Air"). */
function modelFamily(name: string): string {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\d+(?:\.\d+)?\s*(?:-?\s*inch|-?\s*in|")/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
/** "AppleCare+ for iPhone 17 Pro" / "AppleCare Protection Plan for …" -> the model that follows "for". */
function appleCareModel(productName: string): string | null {
  const m = /^applecare\+?\s+(?:protection plan\s+)?for\s+(.+)$/i.exec(productName.trim());
  return m ? modelKey(m[1]) : null;
}

function currentDevicesOf(
  events: { eventType: string; metadata: unknown }[],
): string[] {
  const created = events.find((e) => e.eventType === 'SESSION_CREATED');
  const meta = created?.metadata;
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return [];
  const devices = (meta as Record<string, unknown>).currentAppleDevices;
  return Array.isArray(devices)
    ? devices.filter((d): d is string => typeof d === 'string' && d.trim() !== '')
    : [];
}

/**
 * D218: Step 3 (product recommendations) comes from Floor Assist v2. What goes out is read from the session on the
 * server (model names, the devices the customer owns); nothing is taken from the client, and nothing is written there.
 */
@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly sessions: SessionsService,
    private readonly floorAssist: FloorAssistClient,
  ) {}

  async forSession(
    user: PublicAccount,
    sessionId: string,
  ): Promise<RecommendationsResult> {
    const session = await this.sessions.getById(user, sessionId);
    const empty: RecommendationsResult = {
      available: false,
      groups: [],
      additional: [],
    };
    if (!this.floorAssist.configured) return empty;

    const productNames = session.items.map(
      (i) => i.sku.model.name || i.sku.model.product.name,
    );
    const owned = currentDevicesOf(session.events);
    try {
      return await this.build(productNames, owned);
    } catch (error) {
      if (!(error instanceof FloorAssistError)) throw error;
      return empty;
    }
  }

  private devices(): Promise<FaDevice[]> {
    return this.floorAssist
      .get<{ devices?: FaDevice[] }>('/api/devices', {}, 10 * 60_000)
      .then((r) => r.devices ?? []);
  }

  private async build(
    productNames: string[],
    owned: string[],
  ): Promise<RecommendationsResult> {
    const devices = await this.devices();
    const deviceOf = (name: string): FaDevice | undefined => {
      const n = norm(name);
      return (
        devices.find((d) => norm(d.name) === n || d.modelKey === n) ??
        devices.find((d) => n.includes(d.modelKey) || norm(d.name).includes(n))
      );
    };

    const groups: RecommendationsResult['groups'] = [];
    const shownTaxonomies = new Set<string>();
    const mainTaxonomies = new Set<string>();
    for (const name of productNames) {
      const device = deviceOf(name);
      if (device) mainTaxonomies.add(device.taxonomy);
      const data = await this.floorAssist.get<FaAccessories>('/api/accessories', {
        model: name,
        taxonomy: device?.taxonomy,
        limit_per_slot: LIMIT_PER_SLOT,
      });
      const cards: RecommendationCard[] = [];
      let slotCards = 0;
      // D219: AppleCare+ of this very model is always the first card, when Floor Assist has one
      const appleCare = await this.appleCareOf(name);
      if (appleCare) cards.push(appleCare);
      for (const slot of data.slots ?? []) {
        const items = slot.items ?? [];
        if (items.length === 0 || slotCards >= SLOTS_PER_PRODUCT) continue;
        slotCards += 1;
        shownTaxonomies.add(slot.taxonomy);
        const variants = items.map((i) => ({
          skuCode: i.upc,
          name: i.productName,
          price: i.price,
        }));
        cards.push({
          id: slugOf(slot.taxonomy),
          category: taxonomyLabel(slot.taxonomy),
          brand: items[0].brand,
          skuCode: variants[0].skuCode,
          name: variants[0].name,
          price: variants[0].price,
          accessoryCategory: accessoryCategoryOf(slot.taxonomy),
          variants,
        });
      }
      groups.push({ productName: name, cards });
    }

    const ownedTaxonomies = new Set<string>();
    for (const name of owned) {
      const device = deviceOf(name);
      if (device) ownedTaxonomies.add(device.taxonomy);
    }
    const additional = await this.additional(
      productNames,
      owned,
      devices,
      new Set([...shownTaxonomies, ...mainTaxonomies, ...ownedTaxonomies]),
    );
    return { available: true, groups, additional };
  }

  private async additional(
    productNames: string[],
    owned: string[],
    devices: FaDevice[],
    skip: Set<string>,
  ): Promise<RecommendationCard[]> {
    const [opportunity, taxonomies] = await Promise.all([
      this.floorAssist.post<FaOpportunity>('/api/opportunity', {
        owned,
        interested: productNames,
        top_k: OPPORTUNITY_TOP_K,
      }),
      this.floorAssist.get<FaTaxonomies>('/api/taxonomies', {}, 60 * 60_000),
    ]);
    const groupOf = new Map(
      (taxonomies.taxonomies ?? []).map((t) => [t.taxonomy, t.group]),
    );
    const ranked = [...(opportunity.results ?? [])]
      .sort((a, b) => b.score - a.score)
      .map((r) => r.taxonomy)
      .filter(
        (t) =>
          ADDITIONAL_GROUPS.has(groupOf.get(t) ?? '') &&
          !skip.has(t) &&
          !/^(others|access)\b/i.test(t),
      );

    const cards: RecommendationCard[] = [];
    for (const taxonomy of ranked) {
      if (cards.length >= MAX_ADDITIONAL) break;
      const variants =
        groupOf.get(taxonomy) === 'devices'
          ? devices
              .filter((d) => d.taxonomy === taxonomy)
              .map((d) => ({ skuCode: d.id, name: d.name, price: d.priceFrom }))
          : await this.accessoryProducts(taxonomy);
      if (variants.length === 0) continue;
      cards.push({
        id: `eco-${slugOf(taxonomy)}`,
        category: taxonomyLabel(taxonomy),
        brand: 'Apple',
        skuCode: variants[0].skuCode,
        name: variants[0].name,
        price: variants[0].price,
        accessoryCategory: accessoryCategoryOf(taxonomy),
        variants,
      });
    }
    return cards;
  }

  /** D219: only the AppleCare whose model is exactly this one; a near model (17 Pro vs 17 Pro Max) is never offered. */
  private async appleCareOf(
    productName: string,
  ): Promise<RecommendationCard | null> {
    try {
      const wanted = modelKey(productName);
      const isThis = (r: FaSearchResult) =>
        r.taxonomy === APPLECARE_TAXONOMY &&
        typeof r.price_sell === 'number' &&
        appleCareModel(r.product_name) === wanted;
      // the name as SES has it first; when Floor Assist spells it differently, a search on the family finds it
      const queries = [`AppleCare+ for ${productName}`];
      const family = modelFamily(productName);
      if (family && family !== productName) queries.push(`AppleCare+ for ${family}`);
      let variants: { skuCode: string; name: string; price: number }[] = [];
      for (const q of queries) {
        const found = await this.floorAssist.get<FaSearch>('/api/products/search', {
          q,
          limit: q === queries[0] ? 24 : 60,
        });
        variants = (found.results ?? []).filter(isThis).map((r) => ({
          skuCode: r.upc,
          name: r.product_name,
          price: r.price_sell as number,
        }));
        if (variants.length > 0) break;
      }
      if (variants.length === 0) return null;
      return {
        id: 'applecare',
        category: 'AppleCare+',
        brand: 'Apple',
        skuCode: variants[0].skuCode,
        name: variants[0].name,
        price: variants[0].price,
        accessoryCategory: 'Apple Care+',
        variants,
      };
    } catch (error) {
      if (error instanceof FloorAssistError) return null;
      throw error;
    }
  }

  private async accessoryProducts(
    taxonomy: string,
  ): Promise<RecommendationVariant[]> {
    try {
      const found = await this.floorAssist.get<FaSearch>('/api/products/search', {
        q: searchWordOf(taxonomy),
        limit: 24,
      });
      return (found.results ?? [])
        .filter((r) => r.taxonomy === taxonomy && typeof r.price_sell === 'number')
        .slice(0, LIMIT_PER_SLOT)
        .map((r) => ({
          skuCode: r.upc,
          name: r.product_name,
          price: r.price_sell as number,
        }));
    } catch (error) {
      if (error instanceof FloorAssistError) {
        this.logger.warn(`no products for ${taxonomy}`);
        return [];
      }
      throw error;
    }
  }
}
