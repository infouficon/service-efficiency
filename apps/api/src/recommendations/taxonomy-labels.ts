/** D216: how a Floor Assist taxonomy reads in the Step 3 cards, and which Step 5 accessory category it feeds. */
const LABELS: Record<string, string> = {
  'iPhone|Case': 'เคส',
  'Access|Case': 'เคส',
  'iPhone|Screen Protector': 'ฟิล์มกันรอย',
  'Access|Film': 'ฟิล์มกันรอย',
  'iPhone|Lens': 'เลนส์กล้อง',
  'Power|Charging & Power Banks': 'ที่ชาร์จและพาวเวอร์แบงก์',
  'Power|Cables & Connectors': 'สายชาร์จและหัวต่อ',
  'Apple Pencil & Stylus': 'ปากกาและสไตลัส',
  'Audio|Headphones & Speakers': 'หูฟังและลำโพง',
  'Creative|Drawing & Photo': 'อุปกรณ์วาดและถ่ายภาพ',
  'Mac|Mice & Keyboards': 'เมาส์และคีย์บอร์ด',
  'Software & AppleCare': 'ซอฟต์แวร์และ AppleCare',
  'Apple Watch|Bands & Accessories': 'สายนาฬิกาและอุปกรณ์เสริม',
  'Storage & Networking': 'อุปกรณ์จัดเก็บและเครือข่าย',
  'Wallet & Lanyards': 'กระเป๋าและสายคล้อง',
};

const FAMILY_LABELS: Record<string, string> = {
  'Air Pod': 'หูฟังไร้สาย',
  iPad: 'แท็บเล็ต',
  Watch: 'สมาร์ทวอทช์',
  Mac: 'คอมพิวเตอร์ Mac',
  iPhone: 'iPhone',
};

export function taxonomyLabel(taxonomy: string): string {
  const exact = LABELS[taxonomy];
  if (exact) return exact;
  const [family, tail] = taxonomy.split('|');
  if (FAMILY_LABELS[family]) return FAMILY_LABELS[family];
  return tail ?? taxonomy;
}

/** The Step 5 accessory category (apps/web/src/constants/options.ts `accessories`) a taxonomy feeds, if any. */
const ACCESSORY_CATEGORY: Record<string, string> = {
  'iPhone|Case': 'Case',
  'Access|Case': 'Case',
  'iPhone|Screen Protector': 'Protection',
  'Access|Film': 'Protection',
  'iPhone|Lens': 'Protection',
  'Power|Charging & Power Banks': 'Power & Battery',
  'Power|Cables & Connectors': 'Charging',
  'Apple Pencil & Stylus': 'Apple Pencil',
  'Audio|Headphones & Speakers': 'Headphones & speakers',
  'Software & AppleCare': 'Apple Care+',
};

export function accessoryCategoryOf(taxonomy: string): string | undefined {
  if (ACCESSORY_CATEGORY[taxonomy]) return ACCESSORY_CATEGORY[taxonomy];
  if (taxonomy.startsWith('Air Pod|')) return 'AirPods & Audio';
  return undefined;
}

/** A word to search `/api/products/search` with, to list the products of an accessory taxonomy. */
const SEARCH_WORD: Record<string, string> = {
  'Apple Pencil & Stylus': 'Pencil',
  'Audio|Headphones & Speakers': 'Headphones',
  'Creative|Drawing & Photo': 'Drawing',
  'Mac|Mice & Keyboards': 'Magic',
  'Power|Charging & Power Banks': 'Charger',
  'Power|Cables & Connectors': 'Cable',
  'Software & AppleCare': 'AppleCare',
};

export function searchWordOf(taxonomy: string): string {
  if (SEARCH_WORD[taxonomy]) return SEARCH_WORD[taxonomy];
  const tail = taxonomy.split('|')[1] ?? taxonomy;
  return tail.split(/[\s&,]+/)[0] ?? tail;
}

export function slugOf(taxonomy: string): string {
  return taxonomy
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
