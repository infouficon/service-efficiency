import { useState } from 'react';
import { ScanBarcode } from 'lucide-react';
import { Button, Notice, Panel } from '../../components/ui';
import { api } from '../../services/api';
import { formatBaht } from '../session/price';
import { ProductScan } from './ProductScan';

interface BranchStock {
  id: string;
  code: string;
  name: string;
  isOwn: boolean;
  distanceKm: number | null;
  stock: number | null;
  stockSource: 'unlimited' | 'erp' | 'manual' | null;
  asOf: string | null;
  holdsSerial: boolean;
}

interface SerialFound {
  sn: string;
  state: 'found' | 'not-found' | 'unavailable';
  reason?: string;
  branchCode?: string | null;
  branchName?: string | null;
  stockStatus?: string;
}

interface StockCheck {
  code: string;
  found: boolean;
  product: { sku: string; upc: string | null; name: string; modelName: string; price: number | null } | null;
  promotion: { normalPrice: number | null; discountedPrice: number; startsOn: string; endsOn: string } | null;
  promotionStatus: 'ok' | 'unavailable';
  hasOwnBranch: boolean;
  branches: BranchStock[];
  serial: SerialFound | null;
}

const day = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** D221: scan or type a barcode; price (SES), promotion (Floor Assist) and the stock of every branch, own first, then nearest. */
export function StockCheckPage() {
  const [text, setText] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<StockCheck | null>(null);

  const look = async (raw: string) => {
    const code = raw.trim();
    if (!code) return;
    setText(code);
    setBusy(true);
    setError('');
    try {
      setResult(await api<StockCheck>(`/stock-check?code=${encodeURIComponent(code)}`));
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'ตรวจสอบไม่สำเร็จ ลองใหม่');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="ตรวจราคา โปรโมชัน และสต็อก">
      <form
        className="actions"
        onSubmit={(e) => {
          e.preventDefault();
          void look(text);
        }}
      >
        <input
                    autoComplete="off"
          placeholder="สแกนหรือพิมพ์บาร์โค้ด (UPC), รหัสสินค้า หรือ Serial/IMEI"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="บาร์โค้ดสินค้า"
        />
        <Button type="submit" disabled={busy || !text.trim()}>
          ตรวจสอบ
        </Button>
        <Button variant="secondary" onClick={() => setScanning(true)} disabled={busy}>
          <ScanBarcode size={18} /> สแกนด้วยกล้อง
        </Button>
      </form>
      {scanning && <ProductScan onScan={(code) => void look(code)} onClose={() => setScanning(false)} />}
      {busy && <p>กำลังตรวจสอบ…</p>}
      {error && <Notice>{error}</Notice>}
      {result && !busy && (
        <div className="stock-check-result">
          {result.serial && (
            <Notice>
              {result.serial.state === 'found' ? (
                <>
                  เครื่อง SN <strong>{result.serial.sn}</strong> อยู่ที่สาขา{' '}
                  <strong>
                    {result.serial.branchCode ?? '?'} {result.serial.branchName ?? ''}
                  </strong>{' '}
                  สถานะ {result.serial.stockStatus ?? '—'}
                </>
              ) : result.serial.state === 'not-found' ? (
                <>ไม่พบ Serial {result.serial.sn} ใน FileMaker ลองสแกนบาร์โค้ด UPC ที่กล่องแทน</>
              ) : (
                <>
                  ค้นด้วย Serial ไม่ได้ตอนนี้ ({result.serial.reason ?? 'FileMaker ไม่ตอบ'}) สแกนบาร์โค้ด UPC ที่กล่องแทน
                </>
              )}
            </Notice>
          )}
          {!result.found ? (
            <Notice>
              ไม่พบสินค้ารหัส {result.code} ในระบบ SES (ไม่มีข้อมูลราคาและสต็อก)
            </Notice>
          ) : (
            result.product && (
              <div>
                <h3>{result.product.name}</h3>
                <p>
                  {result.product.modelName} · {result.product.sku}
                  {result.product.upc ? ` · ${result.product.upc}` : ''}
                </p>
                <p>
                  ราคา: <strong>{formatBaht(result.product.price) ?? 'ไม่มีราคาใน SES'}</strong>
                </p>
              </div>
            )
          )}
          {result.promotionStatus === 'unavailable' ? (
            <Notice>
              ดึงโปรโมชันไม่ได้ (Floor Assist ไม่ตอบ) ราคาและสต็อกด้านล่างยังใช้ได้{' '}
              <Button variant="secondary" size="sm" onClick={() => void look(result.code)}>
                ลองใหม่
              </Button>
            </Notice>
          ) : result.promotion ? (
            <p>
              โปรโมชัน: <strong>{formatBaht(result.promotion.discountedPrice)}</strong>
              {result.promotion.normalPrice ? ` (ปกติ ${formatBaht(result.promotion.normalPrice)})` : ''} · ถึง{' '}
              {day(result.promotion.endsOn)} (เริ่ม {day(result.promotion.startsOn)})
            </p>
          ) : (
            <p>ตอนนี้ไม่มีโปรโมชัน</p>
          )}
          {result.found && (
            <>
              {!result.hasOwnBranch && <Notice>บัญชีนี้ไม่มีสาขา จึงเรียงตามรหัสสาขา ไม่มีระยะทาง</Notice>}
              <table>
                <thead>
                  <tr>
                    <th>สาขา</th>
                    <th>ระยะทาง</th>
                    <th>สต็อก</th>
                  </tr>
                </thead>
                <tbody>
                  {result.branches.map((b) => (
                    <tr key={b.id} className={b.holdsSerial ? 'stock-check-serial' : b.stock && b.stock > 0 ? 'stock-check-has' : undefined}>
                      <td>
                        <strong>{b.code}</strong> {b.name}
                        {b.isOwn ? ' (สาขาตนเอง)' : ''}
                        {b.holdsSerial ? ' · เครื่องนี้อยู่ที่นี่' : ''}
                      </td>
                      <td>
                        {b.isOwn
                          ? '—'
                          : b.distanceKm !== null
                            ? `${b.distanceKm} กม.`
                            : result.hasOwnBranch
                              ? 'ยังไม่ตั้งพิกัด'
                              : '—'}
                      </td>
                      <td>
                        {b.stock === null ? (
                          'ไม่มีข้อมูลสต็อก'
                        ) : (
                          <strong>{b.stock}</strong>
                        )}
                        {b.stockSource === 'manual' ? ' (กรอกเอง)' : ''}
                        {b.stockSource === 'unlimited' ? ' (ไม่จำกัด)' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <Button variant="secondary" onClick={() => setScanning(true)}>
            สแกนชิ้นถัดไป
          </Button>
        </div>
      )}
    </Panel>
  );
}
