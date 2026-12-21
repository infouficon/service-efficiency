import {
  ClipboardList,
  User as UserIcon,
  Phone,
  ShoppingBag,
  Percent,
  CreditCard,
  Plane,
  ReceiptText,
  Tag,
  Share2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { FmpStatus, MockSession } from '../../types/session';
import { fmpStatusText } from './fmpStatusText';
import { SnMissingList } from '../stock/BranchUnits';
import {
  customerSourceLabel,
  discountTypeLabel,
  formatPaymentLabel,
  isTaxInvoiceReceipt,
  itemName,
  receiptTypeLabel,
} from './workflow';
import { formatDisplayPhone } from '../../utils/phone';
import { referenceNotes } from '../../utils/referenceNotes';

interface SummaryProps {
  session: MockSession;
  hideHeader?: boolean;
  title?: string;
}

/**
 * D100: the order's FileMaker side in one line (see `fmpStatusText`). D185: what to do comes first in the shop's words;
 * `children` (the serials left off the bill) sit in the same box; FileMaker's own message is folded away for ADMIN/the cashier.
 */
export function FmpStatusLine({ fmp, children }: { fmp: FmpStatus | null | undefined; children?: ReactNode }) {
  const line = fmpStatusText(fmp);
  if (!line) return null;
  return (
    <div className={`fmp-status fmp-status-${line.tone}`} role={line.tone === 'bad' ? 'alert' : undefined}>
      <strong>{line.text}</strong>
      {line.hint && <div className="fine">{line.hint}</div>}
      {children}
      {line.detail && (
        <details className="fmp-status-detail">
          <summary>รายละเอียดจาก U•POS</summary>
          {line.detail}
        </details>
      )}
    </div>
  );
}

export function Summary({
  session,
  hideHeader = false,
  title = 'สรุปข้อมูลคำสั่งซื้อ & การชำระเงิน',
}: SummaryProps) {
  const s = session.selection;
  const branchLabel =
    session.branchName || (session.branchCode ? `สาขา ${session.branchCode}` : '—');

  const accessoriesList = Object.entries(s?.accessories || {});
  // D103: the goods have left stock, so a unit without a serial was sent "scan later"
  const afterStock = ['SENT_TO_CASHIER', 'CASHIER_RECEIVED', 'CASHIER_SCAN', 'BILL_OPENED', 'COMPLETED'].includes(session.state);

  return (
    <div className="cashier-summary-card">
      {!hideHeader && (
        <div className="summary-card-header">
          <ClipboardList size={18} color="#0abab5" />
          <h3 style={{ margin: 0, fontSize: '15px' }}>{title}</h3>
        </div>
      )}

      <div className="summary-subsections-wrap">
        {/* Section A: Customer & Staff Info */}
        <div className="summary-subsection">
          <div className="subsection-title">
            <UserIcon size={15} /> ข้อมูลลูกค้า & ผู้ให้บริการ
          </div>
          <div className="subsection-grid">
            <div className="info-item-row">
              <span className="info-item-label">เบอร์โทรศัพท์ลูกค้า:</span>
              <span className="info-item-value" style={{ letterSpacing: '0.5px' }}>
                {session.phone ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={13} color="#0abab5" /> {formatDisplayPhone(session.phone)}
                  </span>
                ) : (
                  '—'
                )}
              </span>
            </div>
            <div className="info-item-row">
              <span className="info-item-label">Staff ผู้ดูแล:</span>
              <span className="info-item-value">{session.staffId}</span>
            </div>
            <div className="info-item-row">
              <span className="info-item-label">สาขา:</span>
              <span className="info-item-value">{branchLabel}</span>
            </div>
            {session.currentAppleDevices && session.currentAppleDevices.length > 0 && (
              <div className="info-item-row">
                <span className="info-item-label">สินค้า Apple ที่ใช้อยู่:</span>
                <span className="info-item-value">{session.currentAppleDevices.join(', ')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Section B: Product & Accessories */}
        <div className="summary-subsection">
          <div className="subsection-title">
            <ShoppingBag size={15} /> รายการสินค้า & อุปกรณ์เสริม
          </div>
          <div className="subsection-grid">
            {s?.items && s.items.length > 0 ? (
              s.items.map((item) => (
                <div className="info-item-row" key={item.id ?? item.product.id}>
                  <span className="info-item-label">สินค้าหลัก:</span>
                  <span className="info-item-value" style={{ textAlign: 'right' }}>
                    {item.product.category ? `${item.product.category} · ` : ''}
                    {itemName(item)}{' '}
                    <strong style={{ color: '#0abab5' }}>× {item.quantity}</strong>{' '}
                    {item.serials && item.serials.length > 0 && (
                      <div className="fine muted" title="Serial Number ที่ STOCK สแกน">
                        SN: {item.serials.map((serial) => serial.sn).join(', ')}
                      </div>
                    )}
                    {/* D103: STOCK sent units without a serial: not in FileMaker's held bill, the cashier scans them in */}
                    {item.id && afterStock && (item.serials?.length ?? 0) < item.quantity && (
                      <div className="fine serial-pending">
                        ไม่อยู่ในบิลพัก: แคชเชียร์สแกนขายเพิ่มใน FileMaker {item.quantity - (item.serials?.length ?? 0)} เครื่อง
                      </div>
                    )}
                  </span>
                </div>
              ))
            ) : (
              <div className="info-item-row">
                <span className="info-item-label">สินค้าหลัก:</span>
                <span className="muted" style={{ fontSize: '13px' }}>
                  {accessoriesList.length > 0
                    ? 'ซื้อเฉพาะอุปกรณ์เสริม'
                    : 'ยังไม่ได้ระบุสินค้า'}
                </span>
              </div>
            )}
            <div
              className="info-item-row summary-accessory-row"
              style={{ alignItems: 'flex-start' }}
            >
              <span className="info-item-label" style={{ paddingTop: '4px' }}>
                อุปกรณ์เสริม:
              </span>
              <div
                className="summary-accessories-list"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-end',
                  flex: 1,
                }}
              >
                {accessoriesList.length > 0 ? (
                  accessoriesList.map(([name, qty]) => (
                    <span key={name} className="accessory-chip-pill">
                      <strong>{name}</strong>
                      <span style={{ color: '#0abab5', fontWeight: 700 }}>
                        × {qty}
                      </span>
                    </span>
                  ))
                ) : (
                  <span className="muted" style={{ fontSize: '13px' }}>
                    ไม่มีอุปกรณ์เสริม
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section C: Payment & Promotions */}
        <div className="summary-subsection">
          <div className="subsection-title">
            <Percent size={15} /> วิธีชำระเงิน & สิทธิพิเศษ
          </div>
          <div className="subsection-grid">
            <div className="info-item-row">
              <span className="info-item-label">วิธีชำระเงิน:</span>
              <div
                style={{
                  display: 'flex',
                  gap: '6px',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-end',
                }}
              >
                {s?.payments && s.payments.length > 0 ? (
                  s.payments.map((p) => (
                    <span key={p} className="payment-tag-chip">
                      <CreditCard size={12} /> {formatPaymentLabel(p, s.paymentDetails)}
                    </span>
                  ))
                ) : (
                  <span className="muted">—</span>
                )}
              </div>
            </div>
            {(() => {
              const docLabel = receiptTypeLabel(
                s?.receiptType ?? session.receiptType,
                s?.taxInvoice ?? session.taxInvoice,
              );
              const isTax = isTaxInvoiceReceipt(
                s?.receiptType ?? session.receiptType,
                s?.taxInvoice ?? session.taxInvoice,
              );
              const wantsVat = Boolean(s?.vatRefund ?? session.vatRefund);
              if (!docLabel && !wantsVat) return null;
              return (
                <div className="info-item-row">
                  <span className="info-item-label">ประเภทใบเสร็จ / เอกสารภาษี:</span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {docLabel && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: isTax ? 'var(--bg-info)' : 'var(--bg-subtle)',
                          color: isTax ? 'var(--color-info)' : 'var(--text-secondary)',
                          fontSize: '12px',
                          fontWeight: 500,
                          border: isTax ? '1px solid var(--border-info)' : '1px solid var(--border-color)',
                        }}
                      >
                        <ReceiptText size={12} strokeWidth={1.6} />
                        {docLabel}
                      </span>
                    )}
                    {wantsVat && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: 'var(--bg-warning)',
                          color: 'var(--color-warning)',
                          fontSize: '12px',
                          fontWeight: 500,
                          border: '1px solid var(--border-warning)',
                        }}
                      >
                        <Plane size={12} strokeWidth={1.6} />
                        VAT Refund
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}
            {(() => {
              const discount = discountTypeLabel(s?.discountType ?? session.discountType);
              if (!discount) return null;
              return (
                <div className="info-item-row">
                  <span className="info-item-label">ประเภทส่วนลด:</span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: 'var(--primary-subtle)',
                        color: 'var(--primary-dark, var(--text-primary))',
                        fontSize: '12px',
                        fontWeight: 600,
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <Tag size={12} strokeWidth={1.6} />
                      {discount}
                    </span>
                  </div>
                </div>
              );
            })()}
            {(() => {
              const source = customerSourceLabel(s?.customerSource ?? session.customerSource);
              if (!source) return null;
              return (
                <div className="info-item-row">
                  <span className="info-item-label">ช่องทางที่ลูกค้ามา:</span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                        fontSize: '12px',
                        fontWeight: 500,
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <Share2 size={12} strokeWidth={1.6} />
                      {source}
                    </span>
                  </div>
                </div>
              );
            })()}
            {session.fmp && (
              <div className="info-item-row" style={{ alignItems: 'flex-start' }}>
                <span className="info-item-label">U•POS:</span>
                <div className="info-item-value">
                  <FmpStatusLine fmp={session.fmp}>
                    <SnMissingList key={session.id ?? session.reference} fmp={session.fmp} branchCode={session.branchCode} sessionId={session.id} />
                  </FmpStatusLine>
                </div>
              </div>
            )}
            {session.posBillNo && (
              <div className="info-item-row">
                <span className="info-item-label">บิลใน U•POS:</span>
                <span className="info-item-value">
                  {session.posBillNo}
                  {session.posBillOpenedAt
                    ? ` · เปิดเมื่อ ${new Date(session.posBillOpenedAt).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}`
                    : ''}
                </span>
              </div>
            )}
            {s?.ontop && s.ontop.length > 0 && (
              <div className="info-item-row">
                <span className="info-item-label">Ontop:</span>
                <span className="info-item-value">{s.ontop.join(', ')}</span>
              </div>
            )}
            {s?.points && s.points.length > 0 && (
              <div className="info-item-row">
                <span className="info-item-label">สะสมคะแนน:</span>
                <span className="info-item-value">{s.points.join(', ')}</span>
              </div>
            )}
            {s?.burnPoints && s.burnPoints.length > 0 && (
              <div className="info-item-row">
                <span className="info-item-label">ตัดแต้ม (Burn Points):</span>
                <span className="info-item-value">
                  {s.burnPoints.join(', ')}
                </span>
              </div>
            )}
            {referenceNotes(s).map((note) => (
              <div className="info-item-row" key={note.label}>
                <span className="info-item-label">{note.label}:</span>
                <span className="info-item-value">{note.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
