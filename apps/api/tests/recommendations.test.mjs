import assert from 'node:assert/strict';
import { test } from 'node:test';

const { RecommendationsService } = await import('../dist/recommendations/recommendations.service.js');
const { FloorAssistError } = await import('../dist/recommendations/floor-assist.client.js');

const session = {
  items: [{ sku: { model: { name: 'iPhone 17 Pro', product: { name: 'iPhone' } } } }],
  events: [{ eventType: 'SESSION_CREATED', metadata: { currentAppleDevices: ['iPad Air'] } }],
};
const sessions = { getById: async () => session };
const item = (upc, name, price) => ({ upc, productName: name, brand: 'B', price });

function fakeClient(overrides = {}) {
  const calls = [];
  const client = {
    configured: true,
    calls,
    async get(path, query) {
      calls.push(['GET', path, query]);
      if (overrides.fail) throw new FloorAssistError('down');
      if (path === '/api/devices')
        return {
          devices: [
            { id: 'iphone17Pro', modelKey: 'iphone 17 pro', name: 'iPhone 17 Pro', taxonomy: 'iPhone|pro', priceFrom: 40000 },
            { id: 'ipadAir', modelKey: 'ipad air', name: 'iPad Air', taxonomy: 'iPad|Air', priceFrom: 20000 },
            { id: 'airpods4', modelKey: 'airpods 4', name: 'AirPods 4', taxonomy: 'Air Pod|gen', priceFrom: 4790 },
          ],
        };
      if (path === '/api/accessories')
        return {
          slots: [
            { taxonomy: 'iPhone|Case', items: [item('1', 'Case A', 790), item('2', 'Case B', 890)] },
            { taxonomy: 'iPhone|Lens', items: [] },
          ],
        };
      if (path === '/api/taxonomies')
        return {
          taxonomies: [
            { taxonomy: 'iPhone|Case', group: 'third_party_accessories' },
            { taxonomy: 'iPad|Air', group: 'devices' },
            { taxonomy: 'Air Pod|gen', group: 'devices' },
            { taxonomy: 'Apple Pencil & Stylus', group: 'apple_accessories' },
            { taxonomy: 'Audio|Headphones & Speakers', group: 'apple_accessories' },
          ],
        };
      if (path === '/api/products/search' && String(query.q).startsWith('AppleCare+ for'))
        return {
          results: [
            { upc: 'ac-promax', product_name: 'AppleCare+ for iPhone 17 Pro Max', taxonomy: 'Software & AppleCare', price_sell: 7790 },
            { upc: 'ac-pro', product_name: 'AppleCare+ for iPhone 17 Pro', taxonomy: 'Software & AppleCare', price_sell: 7790 },
            { upc: 'ac-other', product_name: 'AppleCare+ for iPhone 17 Pro', taxonomy: 'Others|Others', price_sell: 1 },
          ],
        };
      if (path === '/api/products/search')
        return {
          results: [
            { upc: 'p1', product_name: 'Pencil Pro', taxonomy: 'Apple Pencil & Stylus', price_sell: 4490 },
            { upc: 'x', product_name: 'Pencil Case', taxonomy: 'Others|Others', price_sell: 240 },
          ],
        };
      throw new Error(`unexpected GET ${path}`);
    },
    async post(path, body) {
      calls.push(['POST', path, body]);
      return {
        results: [
          { taxonomy: 'iPhone|Case', score: 0.9 }, // already a card in section 1
          { taxonomy: 'iPad|Air', score: 0.8 }, // the customer owns it
          { taxonomy: 'Air Pod|gen', score: 0.7 },
          { taxonomy: 'Audio|Headphones & Speakers', score: 0.65 }, // search finds nothing in this taxonomy
          { taxonomy: 'Apple Pencil & Stylus', score: 0.6 },
          { taxonomy: 'Unknown|Thing', score: 0.5 }, // not in /api/taxonomies
        ],
      };
    },
    ...overrides,
  };
  return client;
}

test('D218: cards come from Floor Assist; owned, shown and non-ecosystem taxonomies are left out', async () => {
  const client = fakeClient();
  const result = await new RecommendationsService(sessions, client).forSession({}, 's1');
  assert.equal(result.available, true);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].productName, 'iPhone 17 Pro');
  assert.deepEqual(
    result.groups[0].cards.map((c) => [c.id, c.category, c.accessoryCategory, c.skuCode, c.variants.length]),
    [
      ['applecare', 'AppleCare+', 'Apple Care+', 'ac-pro', 1],
      ['iphone-case', 'เคส', 'Case', '1', 2],
    ],
  );
  assert.deepEqual(result.additional.map((c) => [c.id, c.skuCode]), [
    ['eco-air-pod-gen', 'airpods4'],
    ['eco-apple-pencil-stylus', 'p1'],
  ]);
  const opp = client.calls.find((c) => c[1] === '/api/opportunity');
  assert.deepEqual(opp[2], { owned: ['iPad Air'], interested: ['iPhone 17 Pro'], top_k: 12 }, 'read from the session');
  const acc = client.calls.find((c) => c[1] === '/api/accessories');
  assert.equal(acc[2].taxonomy, 'iPhone|pro');
});

test('D218: not configured or Floor Assist down gives available:false and never throws', async () => {
  const off = await new RecommendationsService(sessions, fakeClient({ configured: false })).forSession({}, 's1');
  assert.deepEqual(off, { available: false, groups: [], additional: [] });
  const down = await new RecommendationsService(sessions, fakeClient({ fail: true })).forSession({}, 's1');
  assert.equal(down.available, false);
});

test('D219: no AppleCare card when Floor Assist has none for exactly this model', async () => {
  const client = fakeClient();
  const get = client.get.bind(client);
  client.get = async (path, query) =>
    path === '/api/products/search' && String(query.q).startsWith('AppleCare+ for')
      ? { results: [{ upc: 'x', product_name: 'AppleCare+ for iPhone 17 Pro Max', taxonomy: 'Software & AppleCare', price_sell: 7790 }] }
      : get(path, query);
  const result = await new RecommendationsService(sessions, client).forSession({}, 's1');
  assert.deepEqual(result.groups[0].cards.map((c) => c.id), ['iphone-case']);
});

test('D226: the AppleCare of a model Floor Assist spells differently is found; a near model still is not', async () => {
  const { modelKey } = await import('../dist/recommendations/recommendations.service.js');
  assert.equal(modelKey('MacBook Air (M3) 13"'), modelKey('13 inch MacBook Air (M3)'));
  assert.equal(modelKey('iPad Air (M2) 11"'), modelKey('iPad Air 11-inch (M2)'));
  assert.equal(modelKey('Apple Watch Series 10 (GPS)'), modelKey('Apple Watch Series 10'));
  assert.notEqual(modelKey('iPhone 17 Pro'), modelKey('iPhone 17 Pro Max'));
  assert.notEqual(modelKey('MacBook Air (M3) 13"'), modelKey('MacBook Air (M3) 15"'));
  assert.notEqual(modelKey('iPad Air (M2) 11"'), modelKey('iPad Air (M2) 13"'));
});
