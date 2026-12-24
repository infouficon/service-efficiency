import assert from 'node:assert/strict';
import { test } from 'node:test';

const { parseMapsLink, resolveMapsLink, isGoogleMapsUrl, MapsLinkError } = await import('../dist/accounts/maps-link.js');

test('D222: coordinates are read from the usual Google Maps link forms', () => {
  const pin = 'https://www.google.com/maps/place/iStudio/@13.7461,100.5300,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x1!8m2!3d13.7466!4d100.5393';
  assert.deepEqual(parseMapsLink(pin), { latitude: 13.7466, longitude: 100.5393 }); // the pin wins over the centre
  assert.deepEqual(parseMapsLink('https://www.google.com/maps/@13.75,100.5,15z'), { latitude: 13.75, longitude: 100.5 });
  assert.deepEqual(parseMapsLink('https://maps.google.com/?q=13.75,100.5'), { latitude: 13.75, longitude: 100.5 });
  assert.deepEqual(parseMapsLink('https://www.google.com/maps?ll=18.79%2C98.98&z=15'), { latitude: 18.79, longitude: 98.98 });
  assert.equal(parseMapsLink('https://www.google.com/maps/place/iStudio+Central'), null);
  assert.equal(parseMapsLink('https://www.google.com/maps/@95.0,100.5,15z'), null); // out of range
});

test('D222: only Google Maps links are accepted', () => {
  assert.equal(isGoogleMapsUrl('https://maps.app.goo.gl/abc'), true);
  assert.equal(isGoogleMapsUrl('https://goo.gl/maps/abc'), true);
  assert.equal(isGoogleMapsUrl('https://www.google.com/maps/place/x'), true);
  for (const bad of ['http://maps.app.goo.gl/abc', 'https://evil.example/maps/@1,2', 'https://google.com.evil.example/maps', 'https://goo.gl/other', 'https://www.google.com/search?q=1,2', 'not a url'])
    assert.equal(isGoogleMapsUrl(bad), false, bad);
});

const reply = (status, location) => ({ status, headers: { get: (n) => (n.toLowerCase() === 'location' ? location ?? null : null) } });

test('D222: a short link is followed to the full link (Google only, a few hops, no body read)', async () => {
  const seen = [];
  const fetcher = async (url) => {
    seen.push(url);
    return url.startsWith('https://maps.app.goo.gl')
      ? reply(302, 'https://www.google.com/maps/place/x/@13.75,100.5,17z')
      : reply(200);
  };
  const out = await resolveMapsLink('https://maps.app.goo.gl/abc', fetcher);
  assert.deepEqual(out, { latitude: 13.75, longitude: 100.5 });
  assert.equal(seen.length, 1);
});

test('D222: a redirect away from Google, a loop, a failure or a link with no position is refused', async () => {
  const to = (location) => async () => reply(302, location);
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/a', to('https://evil.example/x')), MapsLinkError);
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/a', to('https://maps.app.goo.gl/b')), MapsLinkError);
  await assert.rejects(resolveMapsLink('https://maps.app.goo.gl/a', async () => { throw new Error('net'); }), MapsLinkError);
  await assert.rejects(resolveMapsLink('https://www.google.com/maps/place/iStudio', async () => reply(200)), MapsLinkError);
  await assert.rejects(resolveMapsLink('https://example.com/@1,2', async () => reply(200)), MapsLinkError);
});
