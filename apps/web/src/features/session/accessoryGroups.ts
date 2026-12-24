import type { Category } from '../../types/session';
import type { CatalogProduct } from './catalog';

export interface AccessoryGroup {
  id: string;
  name: string;
  category?: Category;
  products: CatalogProduct[];
  modelsCount: number;
  skusCount: number;
}

/** The categories ADMIN marked as accessories (D72); before they load, only "Accessories". */
export function accessoryCategoryNamesOf(categoryList: Category[] | null): Set<string> {
  if (categoryList && categoryList.length > 0) {
    return new Set(categoryList.filter((c) => c.isAccessory).map((c) => c.name));
  }
  return new Set(['Accessories']);
}

/** D188: accessory groups taken from the catalog products of an accessory-like category, sorted by name. */
export function buildAccessoryGroups(
  catalog: CatalogProduct[] | null,
  accessoryCategoryNames: Set<string>,
  categoryList: Category[] | null,
): AccessoryGroup[] {
  if (!catalog || catalog.length === 0) return [];
  const map = new Map<string, Omit<AccessoryGroup, 'modelsCount' | 'skusCount'>>();
  for (const p of catalog) {
    const isAccy =
      accessoryCategoryNames.has(p.category) ||
      p.category.toLowerCase().includes('accy') ||
      p.category.toLowerCase().includes('accessories');
    if (!isAccy) continue;
    const groupName = p.name.trim();
    if (!groupName) continue;
    const key = groupName.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.products.push(p);
    } else {
      const matchingCat = categoryList?.find(
        (c) =>
          c.name.trim().toLowerCase() === key ||
          (key.startsWith('ipad case') && c.name.toLowerCase().startsWith('ipad case')),
      );
      map.set(key, {
        id: p.id,
        name: groupName,
        category: matchingCat ? { ...matchingCat, name: groupName } : undefined,
        products: [p],
      });
    }
  }
  return Array.from(map.values())
    .map((g) => {
      const modelNames = new Set<string>();
      let skusCount = 0;
      for (const prod of g.products) {
        for (const m of prod.models || []) {
          modelNames.add(m.name.trim().toLowerCase());
          skusCount += m.skus?.length || 0;
        }
      }
      return { ...g, modelsCount: modelNames.size, skusCount };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'th'));
}
