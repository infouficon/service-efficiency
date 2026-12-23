import assert from 'node:assert/strict';
import { test } from 'node:test';

const { CustomerHistoryService, appleCategoryOf } = await import('../dist/recommendations/customer-history.service.js');
const { FloorAssistError } = await import('../dist/recommendations/floor-assist.client.js');

const ses = {
  getCustomerHistory: async (phone) => ({
    phone: phone ?? '',
    currentAppleDevices: ['iPad'],
    purchaseHistory: [
      { id: 's1', category: 'iPad', title: 'iPad', subtitle: 'Apple', purchasedDateText: 'x', purchasedAt: '2026-01-01T00:00:00.000Z' },
    ],
  }),
};

const faAnswer = {
  found: true,
  owned: [
    { taxonomy: 'iPhone|pro max', group: 'devices', display_name: 'iPhone|pro max' },
    { taxonomy: 'Air Pod|pro', group: 'devices', display_name: 'Air Pod|pro' },
    { taxonomy: 'iPhone|Case', group: 'third_party_accessories', display_name: 'iPhone|Case' },
  ],
  purchases: [
    { bill: 'B1', date: '2026-12-17', time: '18:58', upc: 'u1', name: 'Apple  MXH02TH/A TV 4K 64GB', category: 'x', brand: 'TP-LINK' },
    { bill: 'B1', date: '2026-12-17', time: '18:58', upc: 'u1', name: 'Apple  MXH02TH/A TV 4K 64GB', category: 'x', brand: 'TP-LINK' },
    { bill: 'B2', date: '2026-09-22', time: '10:17', upc: 'u2', name: 'STM case iPad', category: 'iPad Case', brand: 'STM' },
  ],
};

function client({ fail = false, configured = true } = {}) {
  const calls = [];
  return {
    calls,
    configured,
    async post(path, body, ttl) {
      calls.push([path, body, ttl]);
      if (fail) throw new FloorAssistError('down');
      return faAnswer;
    },
  };
}

test('D218: Floor Assist devices are guessed and merged with SES, phone never cached', async () => {
  const c = client();
  const out = await new CustomerHistoryService(ses, c).lookup('0800000000');
  assert.deepEqual(out.currentAppleDevices, ['iPhone', 'iPad', 'AirPods', 'Apple TV']);
  assert.equal(out.source, 'both');
  assert.equal(out.purchaseHistory.length, 4);
  assert.equal(new Set(out.purchaseHistory.map((p) => p.id)).size, 4);
  assert.equal(c.calls[0][2], 0);
});

test('D218: Floor Assist down or not configured falls back to SES', async () => {
  for (const opts of [{ fail: true }, { configured: false }]) {
    const out = await new CustomerHistoryService(ses, client(opts)).lookup('0800000000');
    assert.deepEqual(out.currentAppleDevices, ['iPad']);
    assert.equal(out.source, 'ses');
  }
});

test('D218: category guessed from taxonomy, then from name', () => {
  assert.equal(appleCategoryOf('Watch|ultra'), 'Watch');
  assert.equal(appleCategoryOf(null, 'HomePod mini'), 'HomePod');
  assert.equal(appleCategoryOf(null, 'Case for iPhone'), 'iPhone');
  assert.equal(appleCategoryOf('Storage & Networking', 'SanDisk'), null);
});
