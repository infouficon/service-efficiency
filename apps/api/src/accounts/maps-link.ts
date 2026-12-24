/** D222: read a branch's position from a Google Maps link. Pure parsing here; short links are followed by `resolveMapsLink`. */

export interface LatLng {
  latitude: number;
  longitude: number;
}

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 5_000;

export class MapsLinkError extends Error {}

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** The coordinates written in the link itself, or null. The pin (`!3d..!4d..`) wins over the map centre (`@lat,lng`). */
export function parseMapsLink(link: string): LatLng | null {
  let text = link.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // keep the raw text
  }
  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},${num}`),
    new RegExp(`[?&](?:q|ll|query|center|destination)=${num}[,+ ]\\s*${num}`),
  ];
  for (const pattern of patterns) {
    const m = pattern.exec(text);
    if (!m) continue;
    const latitude = Number(m[1]);
    const longitude = Number(m[2]);
    if (inRange(latitude, longitude)) return { latitude, longitude };
  }
  return null;
}

/** Only Google Maps itself may be opened (the server must not be a way to reach anywhere else). */
export function isGoogleMapsUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') return true;
  if (host === 'goo.gl') return url.pathname.startsWith('/maps');
  if (host === 'maps.google.com') return true;
  const isGoogle = /^(www\.)?google\.(com|co\.th)$/.test(host);
  return isGoogle && url.pathname.startsWith('/maps');
}

type Fetcher = (url: string, init: { redirect: 'manual'; signal: AbortSignal; headers: Record<string, string> }) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
}>;

const HELP =
  'อ่านพิกัดจากลิงก์นี้ไม่ได้ เปิดลิงก์ในเบราว์เซอร์ แล้วคัดลอกลิงก์เต็มจากแถบที่อยู่ (ต้องมี @ละติจูด,ลองจิจูด) มาวาง หรือกรอกตัวเลขเอง';

/** Position from a pasted link: read it straight when it has one, otherwise follow a short link (Google domains only). */
export async function resolveMapsLink(
  link: string,
  fetcher: Fetcher = fetch as unknown as Fetcher,
): Promise<LatLng> {
  let current = link.trim();
  if (!isGoogleMapsUrl(current)) throw new MapsLinkError('ใส่ได้เฉพาะลิงก์ Google Maps (https://...)');
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const found = parseMapsLink(current);
    if (found) return found;
    let res;
    try {
      res = await fetcher(current, {
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; SES)' },
      });
    } catch {
      throw new MapsLinkError(HELP);
    }
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!next) break;
    let absolute: string;
    try {
      absolute = new URL(next, current).toString();
    } catch {
      break;
    }
    if (!isGoogleMapsUrl(absolute)) break;
    current = absolute;
  }
  throw new MapsLinkError(HELP);
}
