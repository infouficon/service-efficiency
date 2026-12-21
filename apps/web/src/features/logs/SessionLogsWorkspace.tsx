import { useState, useMemo, useEffect } from 'react';
import {
  ClipboardList,
  Building2,
  User as UserIcon,
  Phone,
  Clock,
  Package,
  Search,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Calendar,
  Download,
  CheckSquare,
  Square,
  RotateCcw,
  SlidersHorizontal,
  Info,
  AlertTriangle,
  ClipboardCheck,
} from 'lucide-react';
import { Button, Modal, Notice, Panel } from '../../components/ui';
import { Summary } from '../session/Summary';
import { ReceiptPrint } from '../session/Receipt';
import {
  customerSourceLabel,
  discountTypeLabel,
  formatDuration,
  formatPaymentLabel,
  itemName,
  itemsText,
  receiptTypeLabel,
  stateLabel,
  stepDurations,
  visitDuration,
} from '../session/workflow';
import { formatDisplayPhone } from '../../utils/phone';
import { canSwitchBranchScope } from '../../utils/branchScope';
import type { MockSession, MockUser, Timestamp } from '../../types/session';
import { advanceStepApi, fetchSurveyQuestionsApi } from '../../services/sessionApi';

interface SessionLogsWorkspaceProps {
  user: MockUser;
  sessions: MockSession[];
  /** D204: the history covers every branch (ADMIN) instead of the person's own branch. */
  allBranches: boolean;
  /** D105: ADMIN closes a sale U•POS did not report. */
  onUpdateSession?: (updated: MockSession) => void;
}

type StatusFilter =
  | 'ALL'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'NOT_BUY'
  | 'OUT_OF_STOCK'
  | 'CANCELLED';

type PageSize = 15 | 25 | 50;

const EVENT_TYPE_MAP: Record<string, string> = {
  SESSION_CREATED: 'สร้างคำขอ / เริ่ม Walk-in',
  PRODUCT_SELECTION_STARTED: 'เริ่มเลือกสินค้าที่สนใจ',
  APPLE_DEVICE_SURVEY_COMPLETED: 'บันทึกอุปกรณ์ Apple ที่ใช้',
  PHONE_ENTERED: 'บันทึกเบอร์โทรศัพท์ลูกค้า',
  PRODUCT_SELECTION_CONFIRMED: 'ยืนยันสินค้าที่ต้องการซื้อ',
  SURVEY_SUBMITTED: 'ส่งแบบสำรวจลูกค้า',
  STOCK_REQUESTED: 'ส่งคำขอจัดสินค้าไปห้อง Stock',
  STOCK_SEARCHING: 'Stock กำลังค้นหาสินค้า',
  STOCK_FOUND: 'Stock จัดสินค้า & สแกน Serial ครบ',
  STOCK_PARTIAL_ACCEPTED: 'ลูกค้ายืนยันรับสินค้าเฉพาะที่มี',
  RETURN_TO_STAFF: 'Stock ส่งคืน (สินค้าไม่ครบ/หมด)',
  SENT_TO_CASHIER: 'ส่งต่อแคชเชียร์ / รอ U POS',
  CASHIER_RECEIVED: 'แคชเชียร์รับออเดอร์',
  CASHIER_SCAN: 'แคชเชียร์กำลังสแกนบิล',
  BILL_OPENED: 'เปิดบิลใน POS สำเร็จ',
  COMPLETED: 'ปิดการขายสำเร็จ (Sale Complete)',
  CUSTOMER_CANCELLED: 'ลูกค้ายกเลิกคำขอ',
  NOT_BUY: 'ลูกค้าไม่ซื้อสินค้า',
  OUT_OF_STOCK: 'สินค้าหมดในคลัง',
};

function formatEventLabel(eventType: string): string {
  return EVENT_TYPE_MAP[eventType] || eventType;
}

function formatEventDateTime(isoString: string) {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return { date: '-', time: '-' };
    const time = d.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const date = d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    return { date, time };
  } catch {
    return { date: '-', time: '-' };
  }
}

function formatWalkInTime(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimestampForExport(isoStr?: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const min = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

function getSessionTimestamp(
  s: MockSession,
  key: Timestamp,
  eventTypes?: string[],
): string {
  if (s.timestamps[key]) {
    return formatTimestampForExport(s.timestamps[key]);
  }
  if (s.events && eventTypes && eventTypes.length > 0) {
    const evt = s.events.find((e) => eventTypes.includes(e.eventType));
    if (evt) {
      return formatTimestampForExport(evt.createdAt);
    }
  }
  return '';
}

function getLatestItemText(s: MockSession): string {
  const items = s.selection?.items ?? [];
  if (items.length > 0) {
    const accCount = Object.keys(s.selection.accessories || {}).length;
    const main = itemsText(items);
    return accCount > 0 ? `${main} (+${accCount} อุปกรณ์เสริม)` : main;
  }
  if (s.state === 'WALK_IN' || s.state === 'DEMO') {
    return 'กำลัง DEMO / ให้คำปรึกษา';
  }
  if (s.state === 'PRODUCT_SELECTION') {
    return 'กำลังเลือกสินค้า';
  }
  return 'ยังไม่ระบุสินค้า';
}

function renderStatusTag(s: MockSession) {
  if (s.outcome === 'CUSTOMER_CANCELLED') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fee2e2', color: '#991b1b' }}
      >
        ยกเลิก
      </span>
    );
  }
  if (s.outcome === 'NOT_BUY') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fef3c7', color: '#92400e' }}
      >
        ไม่ซื้อ
      </span>
    );
  }
  if (s.outcome === 'OUT_OF_STOCK') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fee2e2', color: '#991b1b' }}
      >
        สินค้าหมด
      </span>
    );
  }
  if (s.state === 'COMPLETED') {
    return (
      <span
        className="status-tag"
        style={{ background: '#e6f4ea', color: '#137333' }}
      >
        สำเร็จ
      </span>
    );
  }
  if (s.stockPendingReview) {
    return (
      <span
        className="status-tag"
        style={{
          background: 'var(--bg-warning)',
          color: 'var(--color-warning)',
          border: '1px solid var(--border-warning)',
        }}
      >
        <AlertTriangle size={12} strokeWidth={1.75} />
        ส่งกลับ Staff (RETURN_TO_STAFF)
      </span>
    );
  }
  if (s.state === 'WALK_IN') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fdf3e7', color: '#a8621d' }}
      >
        ลูกค้าเดินเข้าร้าน
      </span>
    );
  }
  if (s.state === 'DEMO') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fdf3e7', color: '#a8621d' }}
      >
        DEMO
      </span>
    );
  }
  if (s.state === 'PRODUCT_SELECTION') {
    return (
      <span
        className="status-tag"
        style={{ background: '#fdf3e7', color: '#a8621d' }}
      >
        กำลังเลือกสินค้า
      </span>
    );
  }
  return (
    <span
      className="status-tag"
      style={{ background: '#fdf3e7', color: '#a8621d' }}
    >
      กำลังบริการ ({s.state})
    </span>
  );
}

// Export column definitions grouped by category
interface ExportColumn {
  key: string;
  label: string;
  /** `all` = every loaded session, for columns that follow a "buy again" chain. */
  getValue: (s: MockSession, all: MockSession[]) => string;
}

interface ExportCategory {
  category: string;
  columns: ExportColumn[];
}

const EXPORT_CATEGORIES: ExportCategory[] = [
  {
    category: '1. ข้อมูลพื้นฐาน Session',
    columns: [
      { key: 'queue', label: 'คิว (Queue)', getValue: (s) => s.queue },
      {
        key: 'customerType',
        label: 'ประเภทลูกค้า',
        getValue: (s) =>
          s.customerTypeLetter && s.customerTypeName
            ? `${s.customerTypeLetter} - ${s.customerTypeName}`
            : (s.customerTypeName || s.customerTypeLetter || ''),
      },
      {
        key: 'walkInAt',
        label: 'วันที่และเวลา Walk-in',
        getValue: (s) =>
          formatTimestampForExport(s.timestamps.customer_walk_in_at),
      },
      { key: 'branchCode', label: 'รหัสสาขา (Branch Code)', getValue: (s) => s.branchCode },
      { key: 'branchName', label: 'ชื่อสาขา', getValue: (s) => s.branchName || '' },
      { key: 'staffId', label: 'ผู้ดูแล (Staff ID)', getValue: (s) => s.staffId },
      { key: 'phone', label: 'เบอร์โทรศัพท์ลูกค้า', getValue: (s) => formatDisplayPhone(s.phone) || '' },
      // The queue number repeats (per branch, type and day); this key is unique, so rows can still be joined.
      { key: 'reference', label: 'รหัสอ้างอิงระบบ (ไม่ซ้ำ)', getValue: (s) => s.reference },
    ],
  },
  {
    category: '2. ข้อมูลสินค้าและอุปกรณ์',
    columns: [
      {
        key: 'interestedProduct',
        label: 'สินค้าที่สนใจในขั้นตอนแรก',
        getValue: (s) => {
          const createdEvt = s.events?.find((e) => e.eventType === 'SESSION_CREATED');
          const meta = createdEvt?.metadata as Record<string, unknown> | undefined;
          if (meta) {
            if (Array.isArray(meta.interestedProducts)) {
              return meta.interestedProducts.join('; ');
            }
            if (typeof meta.interestedProduct === 'string') {
              return meta.interestedProduct;
            }
          }
          return '';
        },
      },
      {
        key: 'currentAppleDevices',
        label: 'สินค้า Apple ที่ลูกค้าใช้อยู่',
        getValue: (s) => {
          if (Array.isArray(s.currentAppleDevices) && s.currentAppleDevices.length > 0) {
            return s.currentAppleDevices.join('; ');
          }
          const createdEvt = s.events?.find((e) => e.eventType === 'SESSION_CREATED');
          const meta = createdEvt?.metadata as Record<string, unknown> | undefined;
          if (meta && Array.isArray(meta.currentAppleDevices)) {
            return meta.currentAppleDevices.join('; ');
          }
          return '';
        },
      },
      {
        key: 'surveyAnswers',
        label: 'ผลการตอบแบบสำรวจ (Survey)',
        getValue: (s) => {
          if (!s.surveyResponses || s.surveyResponses.length === 0) return '';
          return s.surveyResponses
            .map((sr) => {
              const prefix =
                sr.target === 'NOT_BUY' && sr.productName
                  ? `[${sr.productName}] `
                  : '';
              return (
                prefix +
                (sr.answers || [])
                  .map(
                    (a) =>
                      `${a.questionTitle}: ${Array.isArray(a.answer) ? a.answer.join(', ') : a.answer}`,
                  )
                  .join(' | ')
              );
            })
            .join(' || ');
        },
      },
      {
        key: 'unboughtRecommended',
        label: 'สินค้าแนะนำที่ไม่ได้ซื้อ',
        getValue: (s) => {
          const names: string[] = [];
          for (const sr of s.surveyResponses || []) {
            if (sr.target !== 'NOT_BUY') continue;
            if (sr.productName?.trim()) {
              names.push(sr.productName.trim());
            } else if (Array.isArray(sr.unboughtProducts)) {
              for (const p of sr.unboughtProducts) {
                if (p?.trim()) names.push(p.trim());
              }
            }
          }
          return [...new Set(names)].join('; ');
        },
      },
      {
        key: 'category',
        label: 'หมวดหมู่สินค้า',
        getValue: (s) =>
          [...new Set((s.selection?.items ?? []).map((i) => i.product.category))].join('; '),
      },
      {
        key: 'product',
        label: 'ชื่อสินค้า',
        getValue: (s) =>
          (s.selection?.items ?? []).map((i) => i.product.product).join('; '),
      },
      {
        key: 'model',
        label: 'รุ่นสินค้า (Model)',
        getValue: (s) => (s.selection?.items ?? []).map(itemName).join('; '),
      },
      {
        key: 'quantity',
        label: 'จำนวนสินค้าหลัก (ตามลำดับรุ่น)',
        getValue: (s) =>
          (s.selection?.items ?? []).map((i) => String(i.quantity)).join('; '),
      },
      {
        key: 'sku',
        label: 'รหัส SKU',
        getValue: (s) =>
          (s.selection?.items ?? []).map((i) => i.product.sku).join('; '),
      },
      {
        key: 'accessories',
        label: 'รายการอุปกรณ์เสริม',
        getValue: (s) =>
          Object.entries(s.selection?.accessories || {})
            .map(([item, qty]) => `${item} (x${qty})`)
            .join('; '),
      },
      {
        key: 'serials',
        label: 'Serial / IMEI สินค้าหลัก',
        getValue: (s) =>
          (s.selection?.items ?? [])
            .flatMap((i) => (i.serials ?? []).map((sn) => sn.sn))
            .join('; '),
      },
      {
        key: 'stockMissingItems',
        label: 'รายการสินค้าที่หาไม่พบ (Stock Missing)',
        getValue: (s) => s.stockPendingReview?.missingItems?.join('; ') || '',
      },
      {
        key: 'stockNote',
        label: 'หมายเหตุฝ่ายคลัง (Stock Note)',
        getValue: (s) => s.stockPendingReview?.stockNote || '',
      },
    ],
  },
  {
    category: '3. สิทธิพิเศษและการชำระเงิน',
    columns: [
      {
        key: 'ontop',
        label: 'Ontop',
        getValue: (s) => (s.selection?.ontop || []).join('; '),
      },
      {
        key: 'points',
        label: 'Points',
        getValue: (s) => (s.selection?.points || []).join('; '),
      },
      {
        key: 'burnPoints',
        label: 'Burn Points',
        getValue: (s) => (s.selection?.burnPoints || []).join('; '),
      },
      {
        key: 'payments',
        label: 'ช่องทางการชำระเงิน',
        getValue: (s) =>
          (s.selection?.payments || [])
            .map((p) => formatPaymentLabel(p, s.selection?.paymentDetails))
            .join('; '),
      },
      {
        key: 'discountType',
        label: 'ประเภทส่วนลด',
        getValue: (s) => discountTypeLabel(s.discountType ?? s.selection?.discountType) ?? '',
      },
      {
        key: 'paymentCardType',
        label: 'ธนาคาร / บัตรเครดิต',
        getValue: (s) =>
          (s.selection?.paymentDetails || [])
            .map((d) => d.cardType)
            .filter(Boolean)
            .join('; ') || '',
      },
      {
        key: 'paymentInstallmentMonths',
        label: 'จำนวนเดือนที่ผ่อน (0% CC)',
        getValue: (s) =>
          (s.selection?.paymentDetails || [])
            .map((d) => (d.installmentMonths ? `${d.installmentMonths} เดือน` : null))
            .filter(Boolean)
            .join('; ') || '',
      },
      {
        key: 'taxInvoice',
        label: 'ประเภทใบเสร็จ',
        getValue: (s) =>
          receiptTypeLabel(
            s.receiptType ?? s.selection?.receiptType,
            s.taxInvoice ?? s.selection?.taxInvoice,
          ) ?? '',
      },
      {
        key: 'vatRefund',
        label: 'ขอ VAT Refund',
        getValue: (s) => ((s.vatRefund ?? s.selection?.vatRefund) ? 'ใช่' : 'ไม่ใช่'),
      },
      {
        key: 'customerSource',
        label: 'ลูกค้ามาจากช่องทางใด',
        getValue: (s) => customerSourceLabel(s.customerSource ?? s.selection?.customerSource) ?? '',
      },
    ],
  },
  {
    category: '4. สถานะและผลลัพธ์',
    columns: [
      { key: 'state', label: 'ขั้นตอนปัจจุบัน (State)', getValue: (s) => s.state },
      { key: 'outcome', label: 'ผลลัพธ์ (Outcome)', getValue: (s) => s.outcome || '' },
      { key: 'reason', label: 'เหตุผลสิ้นสุด/ยกเลิก', getValue: (s) => s.reason || '' },
      {
        key: 'otherReason',
        label: 'รายละเอียดเหตุผลเพิ่มเติม',
        getValue: (s) => s.otherReason || '',
      },
      {
        key: 'cancelledBy',
        label: 'ผู้บันทึกยกเลิก',
        getValue: (s) => s.cancelledBy || '',
      },
      {
        key: 'stockAckAt',
        label: 'Stock รับทราบการยกเลิก (เวลา)',
        getValue: (s) => formatTimestampForExport(s.stockAckAt),
      },
      {
        key: 'stockAckBy',
        label: 'Stock ผู้รับทราบการยกเลิก',
        getValue: (s) => s.stockAckBy || '',
      },
      {
        key: 'posBillNo',
        label: 'เลขบิลใน U•POS',
        getValue: (s) => s.posBillNo || '',
      },
      {
        key: 'posBillOpenedAt',
        label: 'เวลาเปิดบิลจริงใน U•POS',
        getValue: (s) => formatTimestampForExport(s.posBillOpenedAt),
      },
      {
        key: 'rebuyOf',
        label: 'ซื้อใหม่จาก (รหัสอ้างอิงเดิม)',
        getValue: (s) => s.rebuyOf?.reference || '',
      },
      {
        key: 'rebuiltAs',
        label: 'ถูกซื้อใหม่เป็น (รหัสอ้างอิงใหม่)',
        getValue: (s) => s.rebuiltAs?.reference || '',
      },
    ],
  },
  {
    category: '5. บันทึกเวลา (Timestamps ครบทุกขั้นตอน)',
    columns: [
      {
        key: 'ts_customer_walk_in_at',
        label: 'Customer Walk-in At',
        getValue: (s) =>
          getSessionTimestamp(s, 'customer_walk_in_at', [
            'WALK_IN',
            'CUSTOMER_WALK_IN',
          ]),
      },
      {
        key: 'ts_product_selection_start_at',
        label: 'Product Selection Start At',
        getValue: (s) =>
          getSessionTimestamp(s, 'product_selection_start_at', [
            'PRODUCT_SELECTION_START',
            'PRODUCT_SELECTION',
          ]),
      },
      {
        key: 'ts_product_selection_confirmed_at',
        label: 'Product Selection Confirmed At',
        getValue: (s) =>
          getSessionTimestamp(s, 'product_selection_confirmed_at', [
            'CONFIRMATION',
            'PURCHASE_CONFIRMED',
            'STOCK_REQUESTED',
          ]),
      },
      {
        key: 'ts_stock_started_at',
        label: 'Stock Started At',
        getValue: (s) =>
          getSessionTimestamp(s, 'stock_started_at', [
            'SEARCHING',
            'STOCK_STARTED',
          ]),
      },
      {
        key: 'ts_stock_found_at',
        label: 'Stock Found At',
        getValue: (s) =>
          getSessionTimestamp(s, 'stock_found_at', [
            'FOUND',
            'STOCK_FOUND',
          ]),
      },
      {
        key: 'ts_cashier_received_at',
        label: 'Cashier Received At',
        getValue: (s) =>
          getSessionTimestamp(s, 'cashier_received_at', [
            'CASHIER_RECEIVED',
          ]),
      },
      {
        key: 'ts_cashier_scan_at',
        label: 'Cashier Scan At',
        getValue: (s) =>
          getSessionTimestamp(s, 'cashier_scan_at', [
            'CASHIER_SCAN',
          ]),
      },
      {
        key: 'ts_bill_opened_at',
        label: 'Bill Opened At',
        getValue: (s) =>
          getSessionTimestamp(s, 'bill_opened_at', [
            'BILL_OPENED',
            'COMPLETED',
          ]),
      },
      {
        key: 'ts_cancelled_at',
        label: 'Cancelled At',
        getValue: (s) =>
          getSessionTimestamp(s, 'cancelled_at', [
            'CANCELLED',
            'CUSTOMER_CANCELLED',
          ]),
      },
    ],
  },
];

// F14: the time spent in each step, one column per step in H:MM:SS, plus the whole visit in minutes. Derived from the
// server milestones and events (`stepDurations`), so a step that did not happen stays empty.
const BLANK_SESSION = { timestamps: {} } as MockSession;
EXPORT_CATEGORIES.push({
  category: '6. เวลาที่ใช้ในแต่ละขั้นตอน (H:MM:SS)',
  columns: [
    ...stepDurations(BLANK_SESSION).map(({ key, label }) => ({
      key: `dur_${key}`,
      label: `${label} (H:MM:SS)`,
      getValue: (s: MockSession) =>
        formatDuration(stepDurations(s).find((d) => d.key === key)?.ms ?? null),
    })),
    {
      key: 'dur_visit',
      label: 'เวลารวมทั้งการเข้าร้าน รวมการซื้อใหม่ (H:MM:SS)',
      getValue: (s: MockSession, all: MockSession[]) =>
        formatDuration(visitDuration(s, all)),
    },
    {
      key: 'dur_total_minutes',
      label: 'รวมทั้งหมด (นาที)',
      getValue: (s: MockSession) => {
        const ms = stepDurations(s).find((d) => d.key === 'total')?.ms ?? null;
        return ms === null ? '' : (ms / 60000).toFixed(2);
      },
    },
  ],
});

const ALL_COLUMN_KEYS = EXPORT_CATEGORIES.flatMap((cat) =>
  cat.columns.map((col) => col.key),
);

// CSV Export Modal Component
function ExportModal({
  isOpen,
  onClose,
  sessions,
  allBranches,
  userBranchCode,
  userBranchName,
  branchOptions,
  initialStartDate,
  initialEndDate,
  initialBranch,
}: {
  isOpen: boolean;
  onClose: () => void;
  sessions: MockSession[];
  allBranches: boolean;
  userBranchCode?: string;
  userBranchName?: string;
  branchOptions: { code: string; name: string }[];
  initialStartDate: string;
  initialEndDate: string;
  initialBranch: string;
}) {
  const [configuredTitles, setConfiguredTitles] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([
      fetchSurveyQuestionsApi('BUY', true),
      fetchSurveyQuestionsApi('NOT_BUY', true),
    ])
      .then(([buyQs, notBuyQs]) => {
        const titles = [...buyQs, ...notBuyQs]
          .map((q) => q.title.trim())
          .filter(Boolean);
        setConfiguredTitles(Array.from(new Set(titles)));
      })
      .catch(() => {});
  }, []);

  const dynamicCategories = useMemo<ExportCategory[]>(() => {
    const titlesSet = new Set<string>();
    for (const t of configuredTitles) {
      titlesSet.add(t);
    }
    for (const s of sessions) {
      for (const sr of s.surveyResponses ?? []) {
        for (const a of sr.answers ?? []) {
          if (a.questionTitle?.trim()) {
            titlesSet.add(a.questionTitle.trim());
          }
        }
      }
    }
    const distinctTitles = Array.from(titlesSet);

    if (distinctTitles.length === 0) {
      return EXPORT_CATEGORIES;
    }

    const surveyQuestionColumns: ExportColumn[] = distinctTitles.map((title) => ({
      key: `survey_q_${encodeURIComponent(title)}`,
      label: `[Survey] ${title}`,
      getValue: (s: MockSession) => {
        const matches: string[] = [];
        for (const sr of s.surveyResponses ?? []) {
          const matched = (sr.answers ?? []).find(
            (a) => a.questionTitle?.trim() === title,
          );
          if (matched && matched.answer !== undefined && matched.answer !== null) {
            const val = Array.isArray(matched.answer)
              ? matched.answer.join(', ')
              : String(matched.answer);
            matches.push(sr.productName ? `[${sr.productName}] ${val}` : val);
          }
        }
        return matches.join(' | ');
      },
    }));

    return [
      ...EXPORT_CATEGORIES,
      {
        category: '7. ข้อมูลแบบสำรวจ (Survey แยกตามคำถาม)',
        columns: surveyQuestionColumns,
      },
    ];
  }, [sessions, configuredTitles]);

  const allColumnKeys = useMemo(
    () => dynamicCategories.flatMap((cat) => cat.columns.map((col) => col.key)),
    [dynamicCategories],
  );

  const [selectedColumns, setSelectedColumns] = useState<string[]>(() =>
    dynamicCategories.flatMap((cat) => cat.columns.map((col) => col.key)),
  );

  useEffect(() => {
    setSelectedColumns((prev) => Array.from(new Set([...prev, ...allColumnKeys])));
  }, [allColumnKeys]);

  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  // D204: the branch picks follow what the page shows (its branch filter, or every branch loaded) until the user changes them.
  // The scope can change between two exports and the all-branches list can arrive after the modal is opened, so a pick the user
  // has not touched is derived live; each open forgets the last export's picks. The chosen columns are kept.
  const defaultBranches =
    initialBranch && initialBranch !== 'ALL'
      ? [initialBranch]
      : branchOptions.map((b) => b.code);
  const [customBranches, setCustomBranches] = useState<string[] | null>(null);
  const selectedBranches = customBranches ?? defaultBranches;
  // (state adjusted while rendering, the pattern React documents for "reset state when a prop changes")
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    if (isOpen) setCustomBranches(null);
  }

  const toggleColumn = (key: string) => {
    setSelectedColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSelectAllColumns = () => setSelectedColumns(allColumnKeys);
  const handleClearAllColumns = () => setSelectedColumns([]);

  const toggleBranch = (code: string) => {
    setCustomBranches(
      selectedBranches.includes(code)
        ? selectedBranches.filter((c) => c !== code)
        : [...selectedBranches, code],
    );
  };

  const handleSelectAllBranches = () =>
    setCustomBranches(branchOptions.map((b) => b.code));
  const handleClearAllBranches = () => setCustomBranches([]);

  const handleExport = () => {
    if (allBranches && selectedBranches.length === 0) {
      alert('กรุณาเลือกอย่างน้อย 1 สาขาที่ต้องการ Export');
      return;
    }

    if (selectedColumns.length === 0) {
      alert('กรุณาเลือกอย่างน้อย 1 คอลัมน์ที่ต้องการ Export');
      return;
    }

    // Filter sessions
    const filtered = sessions.filter((s) => {
      // Multi-branch filter
      if (allBranches) {
        if (!selectedBranches.includes(s.branchCode) && !selectedBranches.includes(s.branchName)) {
          return false;
        }
      }

      // Date range filter
      if (startDate) {
        const walkIn = s.timestamps.customer_walk_in_at;
        if (!walkIn) return false;
        if (new Date(walkIn) < new Date(`${startDate}T00:00:00`)) return false;
      }
      if (endDate) {
        const walkIn = s.timestamps.customer_walk_in_at;
        if (!walkIn) return false;
        if (new Date(walkIn) > new Date(`${endDate}T23:59:59.999`)) return false;
      }

      return true;
    });

    if (filtered.length === 0) {
      alert('ไม่พบข้อมูล Session ที่ตรงกับเงื่อนไขช่วงวันที่หรือสาขาที่เลือก');
      return;
    }

    // Prepare active column objects
    const allColsMap = new Map<string, ExportColumn>();
    dynamicCategories.forEach((cat) => {
      cat.columns.forEach((col) => allColsMap.set(col.key, col));
    });
    const activeCols = selectedColumns
      .map((k) => allColsMap.get(k))
      .filter((c): c is ExportColumn => Boolean(c));

    // Build CSV header and rows
    const escapeCsv = (str: string): string => {
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headerLine = activeCols.map((c) => escapeCsv(c.label)).join(',');
    const dataLines = filtered.map((s) =>
      activeCols.map((c) => escapeCsv(c.getValue(s, sessions))).join(','),
    );

    const csvContent = [headerLine, ...dataLines].join('\r\n');

    // Create UTF-8 BOM blob and trigger download
    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const nowStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    link.href = url;
    link.setAttribute('download', `customer_session_logs_${nowStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onClose();
  };

  return (
    <Modal
      title={
        <>
          <Download size={18} color="#0abab5" />
          <span>Export ข้อมูล Customer Session Logs</span>
        </>
      }
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="760px"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Date Filters in modal */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '12px',
            background: '#f8faf9',
            padding: '14px',
            borderRadius: '8px',
            border: '1px solid #e2ebe6',
          }}
        >
          <div>
            <label style={{ margin: 0, fontWeight: 600, fontSize: '12px' }}>
              จากวันที่:
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={{ marginTop: '4px' }}
              />
            </label>
          </div>
          <div>
            <label style={{ margin: 0, fontWeight: 600, fontSize: '12px' }}>
              ถึงวันที่:
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={{ marginTop: '4px' }}
              />
            </label>
          </div>
        </div>

        {/* Branch Selection Section */}
        {allBranches ? (
          <div className="export-category-block" style={{ background: '#fff', border: '1px solid #d0ded8' }}>
            <div className="export-category-header">
              <span>
                เลือกสาขาที่ต้องการ Export:{' '}
                <span className="fine" style={{ fontWeight: 500 }}>
                  (เลือกแล้ว {selectedBranches.length} จาก {branchOptions.length} สาขา)
                </span>
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="quick-date-btn"
                  onClick={handleSelectAllBranches}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <CheckSquare size={13} /> เลือกทุกสาขา
                </button>
                <button
                  type="button"
                  className="quick-date-btn clear-btn"
                  onClick={handleClearAllBranches}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Square size={13} /> ล้างทั้งหมด
                </button>
              </div>
            </div>
            <div className="export-columns-grid">
              {branchOptions.map((b) => {
                const isChecked = selectedBranches.includes(b.code);
                return (
                  <label key={b.code} className="export-column-item">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleBranch(b.code)}
                    />
                    <span>
                      <strong>{b.code}</strong> {b.name ? `(${b.name})` : ''}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="export-category-block" style={{ background: '#f8faf9' }}>
            <div className="export-category-header">
              <span>สาขาที่ต้องการ Export:</span>
            </div>
            <label className="export-column-item" style={{ cursor: 'default' }}>
              <input type="checkbox" checked disabled />
              <span>
                <strong>{userBranchCode || 'สาขาตนเอง'}</strong>{' '}
                {userBranchName && userBranchName !== 'ไม่ระบุสาขา' ? `(${userBranchName})` : ''}{' '}
                <span className="fine" style={{ color: '#006663', fontWeight: 600 }}>
                  — สาขาของคุณ
                </span>
              </span>
            </label>
          </div>
        )}

        {/* Column selection toolbar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <strong style={{ fontSize: '13px', color: '#0d3b39' }}>เลือกคอลัมน์ที่ต้องการ Export:</strong>{' '}
            <span className="fine">
              (เลือกแล้ว {selectedColumns.length} จาก {ALL_COLUMN_KEYS.length} คอลัมน์)
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="quick-date-btn"
              onClick={handleSelectAllColumns}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <CheckSquare size={13} /> เลือกทั้งหมด
            </button>
            <button
              type="button"
              className="quick-date-btn clear-btn"
              onClick={handleClearAllColumns}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <Square size={13} /> ล้างทั้งหมด
            </button>
          </div>
        </div>

        {/* Categories of columns */}
        <div style={{ maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
          {dynamicCategories.map((cat) => (
            <div key={cat.category} className="export-category-block">
              <div className="export-category-header">{cat.category}</div>
              <div className="export-columns-grid">
                {cat.columns.map((col) => {
                  const isChecked = selectedColumns.includes(col.key);
                  return (
                    <label key={col.key} className="export-column-item">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleColumn(col.key)}
                      />
                      <span>{col.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <Notice>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', lineHeight: 1.4 }}>
            <Info size={16} color="#0abab5" style={{ flexShrink: 0 }} />
            <span>
              ไฟล์จะถูกบันทึกเป็น <strong>CSV</strong> ในรูปแบบวันที่-เวลา <code>YYYY-MM-DD HH:mm:ss</code> รองรับการคำนวณและเปิดใน <strong>Microsoft Excel</strong>
            </span>
          </span>
        </Notice>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
          <Button variant="secondary" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="primary" onClick={handleExport}>
            <Download size={15} style={{ marginRight: '6px' }} />
            ดาวน์โหลดไฟล์ CSV
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function getRefFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const clean = hash.replace(/^#\/?/, '');
  if (!clean.startsWith('logs')) return null;

  const queryIdx = clean.indexOf('?');
  if (queryIdx !== -1) {
    const sp = new URLSearchParams(clean.slice(queryIdx + 1));
    const ref = sp.get('ref');
    if (ref) return ref;
  }
  const parts = clean.split('?')[0].split('/');
  if (parts.length > 1 && parts[1]) {
    return decodeURIComponent(parts[1]);
  }
  return null;
}

export function SessionLogsWorkspace({
  user,
  sessions,
  allBranches,
  onUpdateSession,
}: SessionLogsWorkspaceProps) {
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');
  /** D105: the till is U•POS; when it never reports the payment, ADMIN closes the sale here (step `complete`). */
  const closeSale = async (session: MockSession) => {
    if (!session.id) return;
    setClosing(true);
    setCloseError('');
    try {
      onUpdateSession?.(await advanceStepApi(session.id, 'complete'));
    } catch (err) {
      setCloseError(err instanceof Error ? err.message : 'ปิดการขายไม่สำเร็จ');
    } finally {
      setClosing(false);
    }
  };
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  // D204: the branch picker only exists while every branch is shown; going back to the home branch drops a pick for another one
  // (state adjusted while rendering, the pattern React documents for "reset state when a prop changes")
  const [wasAllBranches, setWasAllBranches] = useState(allBranches);
  if (wasAllBranches !== allBranches) {
    setWasAllBranches(allBranches);
    if (!allBranches) setSelectedBranch('ALL');
  }
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState<PageSize>(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRef, setSelectedRef] = useState<string | null>(() => getRefFromHash());
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  // on a phone the dates, branch and "clear" fold away behind one button (search and status tabs stay)
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Sync selectedRef with browser hash changes (Back/Forward buttons)
  useEffect(() => {
    const handleHashChange = () => {
      setSelectedRef(getRefFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleSelectRef = (ref: string | null) => {
    if (ref) {
      window.location.hash = `#/logs?ref=${encodeURIComponent(ref)}`;
    } else {
      window.location.hash = `#/logs`;
    }
    setSelectedRef(ref);
  };

  const isAdmin = user.roles.includes('ADMIN');
  const isManager = user.roles.includes('MANAGER');
  const canExport = isAdmin || isManager;

  // Branch scoping (D204): every branch only when `allBranches` (ADMIN, see utils/branchScope.ts); otherwise the user's branch.
  const branchScopedSessions = useMemo(() => {
    if (allBranches) return sessions;
    if (!user.branchCode) return [];
    return sessions.filter((s) => s.branchCode === user.branchCode);
  }, [sessions, allBranches, user.branchCode]);

  // Extract unique branch codes & names for Admin filter
  const branchOptions = useMemo(() => {
    const map = new Map<string, string>();
    branchScopedSessions.forEach((s) => {
      if (s.branchCode) {
        map.set(s.branchCode, s.branchName || '');
      }
    });
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [branchScopedSessions]);

  // Base filtered sessions (filtered by Branch, Date range, and Search query - before applying Status tab filter)
  const baseFilteredSessions = useMemo(() => {
    return branchScopedSessions.filter((s) => {
      // Branch filter (Admin only)
      if (allBranches && selectedBranch !== 'ALL') {
        const matchBranch =
          s.branchCode === selectedBranch || s.branchName === selectedBranch;
        if (!matchBranch) return false;
      }

      // Date range filter
      if (startDate) {
        const walkIn = s.timestamps.customer_walk_in_at;
        if (!walkIn) return false;
        if (new Date(walkIn) < new Date(`${startDate}T00:00:00`)) return false;
      }
      if (endDate) {
        const walkIn = s.timestamps.customer_walk_in_at;
        if (!walkIn) return false;
        if (new Date(walkIn) > new Date(`${endDate}T23:59:59.999`)) return false;
      }

      // Search query
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchRef =
          s.queue.toLowerCase().includes(q) ||
          s.reference.toLowerCase().includes(q);
        const matchPhone =
          s.phone?.toLowerCase().includes(q) ||
          formatDisplayPhone(s.phone).toLowerCase().includes(q) ||
          false;
        const matchStaff = s.staffId?.toLowerCase().includes(q) || false;
        const matchProduct = (s.selection?.items ?? []).some(
          (i) =>
            itemName(i).toLowerCase().includes(q) ||
            i.product.product?.toLowerCase().includes(q) ||
            i.product.sku?.toLowerCase().includes(q),
        );
        const matchBranch =
          s.branchCode?.toLowerCase().includes(q) ||
          s.branchName?.toLowerCase().includes(q) ||
          false;
        return (
          matchRef ||
          matchPhone ||
          matchStaff ||
          matchProduct ||
          matchBranch
        );
      }

      return true;
    });
  }, [
    branchScopedSessions,
    allBranches,
    selectedBranch,
    startDate,
    endDate,
    search,
  ]);

  // Apply Status tab filter & sorting
  const filteredSessions = useMemo(() => {
    return baseFilteredSessions
      .filter((s) => {
        // Status filter
        if (statusFilter === 'ACTIVE') {
          if (s.outcome || s.state === 'COMPLETED') return false;
        } else if (statusFilter === 'COMPLETED') {
          if (s.state !== 'COMPLETED' || s.outcome) return false;
        } else if (statusFilter === 'NOT_BUY') {
          if (s.outcome !== 'NOT_BUY') return false;
        } else if (statusFilter === 'OUT_OF_STOCK') {
          if (s.outcome !== 'OUT_OF_STOCK' && !s.stockPendingReview) return false;
        } else if (statusFilter === 'CANCELLED') {
          if (s.outcome !== 'CUSTOMER_CANCELLED') return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Sort newest first
        const timeA = a.timestamps.customer_walk_in_at
          ? new Date(a.timestamps.customer_walk_in_at).getTime()
          : 0;
        const timeB = b.timestamps.customer_walk_in_at
          ? new Date(b.timestamps.customer_walk_in_at).getTime()
          : 0;
        return timeB - timeA;
      });
  }, [
    baseFilteredSessions,
    statusFilter,
  ]);

  // Pagination calculation
  const totalItems = filteredSessions.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedSessions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSessions.slice(start, start + pageSize);
  }, [filteredSessions, safePage, pageSize]);

  // Selected session for Detail View
  const selectedSession = useMemo(() => {
    if (!selectedRef) return null;
    return branchScopedSessions.find((s) => s.reference === selectedRef) || null;
  }, [branchScopedSessions, selectedRef]);

  // Quick Date Handlers
  const handleSetToday = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    setStartDate(todayStr);
    setEndDate(todayStr);
    setCurrentPage(1);
  };

  // Reset all filters handler
  const handleClearAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setSelectedBranch('ALL');
    setStatusFilter('ALL');
    setCurrentPage(1);
  };

  // Stats calculation based on baseFilteredSessions (dynamic according to active date, branch, and search filters)
  const totalCount = baseFilteredSessions.length;
  const activeCount = baseFilteredSessions.filter(
    (s) => !s.outcome && s.state !== 'COMPLETED',
  ).length;
  const completedCount = baseFilteredSessions.filter(
    (s) => s.state === 'COMPLETED' && !s.outcome,
  ).length;
  const notBuyCount = baseFilteredSessions.filter(
    (s) => s.outcome === 'NOT_BUY',
  ).length;
  const outOfStockCount = baseFilteredSessions.filter(
    (s) => s.outcome === 'OUT_OF_STOCK' || Boolean(s.stockPendingReview),
  ).length;
  const cancelledCount = baseFilteredSessions.filter(
    (s) => s.outcome === 'CUSTOMER_CANCELLED',
  ).length;

  // If a session is selected, render the Full-page Detail View
  if (selectedRef) {
    const rawState = selectedSession?.outcome ?? selectedSession?.state ?? '';
    const thaiStatus = selectedSession ? stateLabel(selectedSession) : '';
    const isCancelled =
      selectedSession?.outcome === 'CUSTOMER_CANCELLED' ||
      selectedSession?.outcome === 'NOT_BUY' ||
      selectedSession?.outcome === 'OUT_OF_STOCK';
    const isCompleted =
      selectedSession?.state === 'COMPLETED' && !selectedSession?.outcome;
    const isPendingReview = Boolean(selectedSession?.stockPendingReview);

    const statusBg = isCancelled
      ? '#fee2e2'
      : isPendingReview
        ? '#fef3c7'
        : isCompleted
          ? '#dcfce7'
          : '#e0f2fe';
    const statusColor = isCancelled
      ? '#991b1b'
      : isPendingReview
        ? '#92400e'
        : isCompleted
          ? '#166534'
          : '#0369a1';
    const statusText = isPendingReview
      ? 'Stock แจ้งสินค้าไม่ครบ'
      : thaiStatus;

    return (
      <div className="session-logs-workspace">
        <div className="back-nav-bar">
          <button
            type="button"
            className="back-btn"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                handleSelectRef(null);
              }
            }}
          >
            <ArrowLeft size={16} /> กลับไปหน้ารายการตาราง
          </button>
        </div>

        {selectedSession ? (
          <Panel
            title={`คิว ${selectedSession.queue || selectedSession.reference.slice(-6)}`}
            eyebrow={`รหัสคำขอ: ${selectedSession.reference} · สาขา ${selectedSession.branchCode}${selectedSession.branchName ? ` (${selectedSession.branchName})` : ''}`}
          >
            {/* Session Info Grid Card */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: '12px',
                padding: '14px 16px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  สถานะปัจจุบัน
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginTop: '4px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      background: statusBg,
                      color: statusColor,
                    }}
                  >
                    {statusText}
                  </span>
                  <small
                    style={{
                      color: '#94a3b8',
                      fontSize: '11px',
                      fontFamily: 'ui-monospace, monospace',
                    }}
                  >
                    ({rawState})
                  </small>
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  เบอร์โทรลูกค้า
                </div>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: '#0f172a',
                    marginTop: '4px',
                  }}
                >
                  {selectedSession.phone
                    ? formatDisplayPhone(selectedSession.phone)
                    : '—'}
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  ผู้ดูแล
                </div>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: '#0f172a',
                    marginTop: '4px',
                  }}
                >
                  {selectedSession.staffId}
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  สาขา
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#0f172a',
                    marginTop: '4px',
                  }}
                >
                  {selectedSession.branchCode}{' '}
                </div>
              </div>
            </div>

            {/* Event Timeline */}
            <div
              className="session-timeline-section"
              style={{ marginBottom: '1.5rem' }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '4px',
                }}
              >
                <Clock size={18} color="#0abab5" />
                <h3
                  style={{
                    margin: 0,
                    fontSize: '16px',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  ลำดับเหตุการณ์และ Event Audit Log
                </h3>
              </div>
              <p
                className="muted"
                style={{ fontSize: '13px', marginBottom: '1.25rem' }}
              >
                บันทึกกิจกรรม Server Timestamp และผู้ดำเนินการ (Actor Staff ID)
                แบบเรียลไทม์
              </p>

              {selectedSession.events && selectedSession.events.length > 0 ? (
                <ol className="timeline" style={{ paddingLeft: '0.5rem' }}>
                  {selectedSession.events.map((evt) => {
                    const { date, time } = formatEventDateTime(evt.createdAt);
                    const eventLabel = formatEventLabel(evt.eventType);

                    return (
                      <li
                        key={evt.id}
                        style={{
                          paddingBottom: '16px',
                          position: 'relative',
                        }}
                      >
                        {/* Top Line: Thai Event Name on Left, Time on Right */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'baseline',
                            justifyContent: 'space-between',
                            gap: '10px',
                            flexWrap: 'wrap',
                            marginBottom: '3px',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '14px',
                              fontWeight: 700,
                              color: '#0f172a',
                              lineHeight: 1.3,
                            }}
                          >
                            {eventLabel}
                          </span>
                          <time
                            dateTime={evt.createdAt}
                            style={{
                              fontSize: '13.5px',
                              fontWeight: 700,
                              color: '#0f766e',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {time} น.
                          </time>
                        </div>

                        {/* Bottom Line: Technical Code Tag, Staff ID, Date */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '12px',
                            color: '#64748b',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontFamily: 'ui-monospace, monospace',
                              fontSize: '10.5px',
                              background: '#f1f5f9',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              color: '#475569',
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            {evt.eventType}
                          </span>
                          <span>
                            โดย Staff: <strong>{evt.actorStaffId === 'U-POS' ? 'U•POS' : evt.actorStaffId}</strong>
                          </span>
                          <span>· {date}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <ol className="timeline">
                  {Object.entries(selectedSession.timestamps).map(
                    ([k, time]) => {
                      const dt = time ? formatEventDateTime(time) : null;
                      return (
                        <li key={k} style={{ paddingBottom: '14px' }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'baseline',
                              gap: '8px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '13.5px',
                                fontWeight: 600,
                                color: '#0f172a',
                              }}
                            >
                              {formatEventLabel(k.toUpperCase())}
                            </span>
                            <time
                              dateTime={time}
                              style={{
                                fontSize: '13px',
                                fontWeight: 600,
                                color: '#0f766e',
                              }}
                            >
                              {dt ? `${dt.time} น.` : '—'}
                            </time>
                          </div>
                          {dt && (
                            <div
                              style={{
                                fontSize: '11.5px',
                                color: '#64748b',
                                marginTop: '2px',
                              }}
                            >
                              <code>{k}</code> · {dt.date}
                            </div>
                          )}
                        </li>
                      );
                    },
                  )}
                </ol>
              )}
            </div>

            {/* Reason Form Info if Terminal */}
            {(selectedSession.reason ||
              selectedSession.otherReason ||
              selectedSession.cancelledBy) && (
              <div
                className="terminal-reason-box"
                style={{
                  padding: '1rem',
                  background: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '1.5rem',
                }}
              >
                <h4>ข้อมูลการสิ้นสุด / ยกเลิก</h4>
                {selectedSession.reason && (
                  <p>
                    <strong>เหตุผล:</strong> {selectedSession.reason}
                  </p>
                )}
                {selectedSession.otherReason && (
                  <p>
                    <strong>รายละเอียดเพิ่มเติม:</strong>{' '}
                    {selectedSession.otherReason}
                  </p>
                )}
                {selectedSession.cancelledBy && (
                  <p>
                    <strong>ผู้บันทึกยกเลิก:</strong>{' '}
                    {selectedSession.cancelledBy}
                  </p>
                )}
              </div>
            )}

            {/* D140: Survey Responses if present */}
            {selectedSession.surveyResponses && selectedSession.surveyResponses.length > 0 && (
              <div
                className="survey-response-box"
                style={{
                  padding: '1rem',
                  background: '#f0fdfa',
                  borderRadius: '8px',
                  border: '1.5px solid #0abab5',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                  <ClipboardCheck size={18} color="#0d9488" />
                  <h4 style={{ margin: 0, color: '#0f766e' }}>ผลการตอบแบบสำรวจ (Survey Responses)</h4>
                </div>
                {selectedSession.surveyResponses.map((sr) => (
                  <div key={sr.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      ประเภท:{' '}
                      <strong>
                        {sr.target === 'BUY'
                          ? 'กรณีซื้อ (BUY)'
                          : sr.productName
                            ? `กรณีไม่ซื้อ — ${sr.productName}`
                            : 'กรณีไม่ซื้อ (NOT_BUY)'}
                      </strong>{' '}
                      · บันทึกโดย Staff: {sr.actorStaffId} (
                      {new Date(sr.createdAt).toLocaleString('th-TH')})
                    </div>
                    {sr.target === 'NOT_BUY' &&
                      (sr.productName ||
                        (Array.isArray(sr.unboughtProducts) &&
                          sr.unboughtProducts.length > 0)) && (
                        <div
                          style={{
                            fontSize: '12px',
                            color: '#92400e',
                            background: '#fef3c7',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            border: '1px solid #fde68a',
                          }}
                        >
                          สินค้าที่ไม่ได้ซื้อ:{' '}
                          <strong>
                            {sr.productName || sr.unboughtProducts?.join(', ')}
                          </strong>
                        </div>
                      )}
                    {sr.answers && Array.isArray(sr.answers) && sr.answers.map((ans, aIdx) => (
                      <div key={aIdx} style={{ background: '#ffffff', padding: '8px 12px', borderRadius: '6px', border: '1px solid #ccfbf1' }}>
                        <div style={{ fontWeight: 600, fontSize: '13px', color: '#0f172a' }}>
                          {aIdx + 1}. {ans.questionTitle}
                        </div>
                        <div style={{ fontSize: '13px', color: '#0f766e', marginTop: '2px' }}>
                          {Array.isArray(ans.answer) ? ans.answer.join(', ') : String(ans.answer)}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Order & Payment Summary */}
            <div className="session-summary-section">
              <Summary session={selectedSession} />
              {selectedSession.confirmed && <ReceiptPrint session={selectedSession} />}
              {user.roles.includes('ADMIN') &&
                !selectedSession.outcome &&
                ['SENT_TO_CASHIER', 'CASHIER_RECEIVED', 'CASHIER_SCAN', 'BILL_OPENED'].includes(selectedSession.state) && (
                  <div style={{ marginTop: '12px' }}>
                    <Notice>
                      ออเดอร์นี้รอ U•POS ถ้า U•POS ไม่ได้แจ้งการชำระเงินมา ADMIN ปิดการขายแทนได้ (บันทึกเวลาตอนกด)
                    </Notice>
                    <Button variant="secondary" disabled={closing} onClick={() => closeSale(selectedSession)}>
                      {closing ? 'กำลังปิดการขาย…' : 'ปิดการขาย (แทน U•POS)'}
                    </Button>
                    {closeError && <Notice error>{closeError}</Notice>}
                  </div>
                )}
            </div>
          </Panel>
        ) : (
          <Panel title="ไม่พบรายการ Session" eyebrow="ไม่พบข้อมูล">
            <p className="muted">
              {canSwitchBranchScope(user) && !allBranches
                ? `ไม่พบ Session นี้ในสาขา ${user.branch} (ถ้าเป็นของสาขาอื่น ติ๊ก "ดูทุกสาขา" ที่หัวจอ) หรือรายการนี้ถูกลบแล้ว`
                : 'ไม่พบข้อมูล Session ที่เลือก หรือรายการนี้ถูกลบแล้ว'}
            </p>
          </Panel>
        )}
      </div>
    );
  }

  // Otherwise, render the Full-width Table View
  const startRowIndex = (safePage - 1) * pageSize;
  const endRowIndex = Math.min(startRowIndex + pageSize, totalItems);

  return (
    <div className="session-logs-workspace">
      {/* Export Modal */}
      {canExport && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          sessions={branchScopedSessions}
          allBranches={allBranches}
          userBranchCode={user.branchCode}
          userBranchName={user.branch}
          branchOptions={branchOptions}
          initialStartDate={startDate}
          initialEndDate={endDate}
          initialBranch={selectedBranch}
        />
      )}

      {/* Header Bar */}
      <div className="workspace-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ClipboardList size={26} color="#0abab5" />
          <div>
            <h2 style={{ margin: 0 }}>
              ประวัติการทำรายการ
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              ตรวจสอบประวัติการบริการ · {allBranches ? 'ทุกสาขา' : `สาขา ${user.branch}`}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', flex: '1 1 auto', justifyContent: 'flex-end' }}>
          <div className="stats-pills">
            <span className="stat-badge pending">กำลังบริการ: {activeCount}</span>
            <span className="stat-badge ready">สำเร็จ: {completedCount}</span>
            <span
              className="stat-badge"
              style={{ background: '#fef3c7', color: '#92400e' }}
            >
              ไม่ซื้อ: {notBuyCount}
            </span>
            <span
              className="stat-badge"
              style={{ background: '#fee2e2', color: '#991b1b' }}
            >
              ยกเลิก/หมด: {outOfStockCount + cancelledCount}
            </span>
          </div>

          {canExport && (
            <button
              type="button"
              className="button primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                fontSize: '13px',
                marginLeft: 'auto',
              }}
              onClick={() => setIsExportModalOpen(true)}
            >
              <Download size={15} /> Export ข้อมูล
            </button>
          )}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="logs-toolbar" data-filters-open={filtersOpen ? 'true' : 'false'}>
        <div className="logs-filters-row">
          {/* Search Input */}
          <div className="logs-search-wrap">
            <input
              type="search"
              placeholder="ค้นหาคิว, เบอร์โทรลูกค้า, ผู้ดูแล, สินค้า..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
            <button
              type="button"
              className="logs-filter-toggle only-mobile"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <SlidersHorizontal size={15} /> ตัวกรอง
              {(startDate || endDate ? 1 : 0) + (selectedBranch !== 'ALL' ? 1 : 0) > 0 &&
                ` (${(startDate || endDate ? 1 : 0) + (selectedBranch !== 'ALL' ? 1 : 0)})`}
            </button>
          </div>

          {/* Date Range Picker with Quick button */}
          <div className="logs-date-range-wrap">
            <span style={{ fontSize: '12px', color: '#4b665c' }}>วันที่:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              title="จากวันที่"
            />
            <span style={{ fontSize: '12px', color: '#8fa49a' }}>—</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              title="ถึงวันที่"
            />
            <button
              type="button"
              className="quick-date-btn"
              onClick={handleSetToday}
            >
              วันนี้
            </button>
          </div>

          {/* Admin Branch Selector */}
          {allBranches && branchOptions.length > 0 && (
            <div className="logs-select-wrap" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <select
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value="ALL">ทุกสาขา</option>
                {branchOptions.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.code}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Status Tabs and Clear Filters Button Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {/* Status Tabs */}
          <div
            className="status-filter-tabs"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}
          >
            {(
              [
                'ALL',
                'ACTIVE',
                'COMPLETED',
                'NOT_BUY',
                'OUT_OF_STOCK',
                'CANCELLED',
              ] as StatusFilter[]
            ).map((f) => (
              <button
                key={f}
                type="button"
                className={`tab-btn ${statusFilter === f ? 'active' : ''}`}
                style={{ fontSize: '0.82rem', padding: '0.35rem 0.75rem' }}
                onClick={() => {
                  setStatusFilter(f);
                  setCurrentPage(1);
                }}
              >
                {f === 'ALL' && `ทั้งหมด (${totalCount})`}
                {f === 'ACTIVE' && `กำลังบริการ (${activeCount})`}
                {f === 'COMPLETED' && `สำเร็จ (${completedCount})`}
                {f === 'NOT_BUY' && `ไม่ซื้อ (${notBuyCount})`}
                {f === 'OUT_OF_STOCK' && `สินค้าหมด / ของขาด (${outOfStockCount})`}
                {f === 'CANCELLED' && `ยกเลิก (${cancelledCount})`}
              </button>
            ))}
          </div>

          {/* Clear Filters Button (Bottom Right) */}
          <button
            type="button"
            className="quick-date-btn clear-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 12px',
            }}
            onClick={handleClearAllFilters}
            title="ล้างตัวกรองทั้งหมด"
          >
            <RotateCcw size={13} /> ล้างตัวกรอง
          </button>
        </div>
      </div>

      {/* Table Section */}
      <div className="table-responsive desktop-logs-table-view">
        <table className="logs-table">
          <thead>
            <tr>
              <th style={{ width: '150px' }}>คิว</th>
              <th style={{ width: '120px' }}>เบอร์ลูกค้า</th>
              <th>รายการล่าสุด</th>
              <th style={{ width: '170px' }}>สถานะ</th>
              <th style={{ width: '110px' }}>ผู้ดูแล</th>
              {allBranches && <th style={{ width: '100px' }}>สาขา</th>}
              <th style={{ width: '130px' }}>เวลา</th>
              <th style={{ width: '110px', textAlign: 'center' }}>จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {paginatedSessions.length === 0 ? (
              <tr>
                <td
                  colSpan={allBranches ? 8 : 7}
                  style={{ textAlign: 'center', padding: '40px 20px' }}
                >
                  <div className="empty-state" style={{ border: 'none', background: 'transparent' }}>
                    <ClipboardList
                      size={36}
                      color="#0abab5"
                      style={{ marginBottom: '8px' }}
                    />
                    <p style={{ margin: 0, fontWeight: 500 }}>
                      ไม่พบรายการ Session ที่ตรงกับเงื่อนไขการค้นหา
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedSessions.map((s) => (
                <tr
                  key={s.reference}
                  className="clickable-row"
                  onClick={() => handleSelectRef(s.reference)}
                >
                  <td>
                    <span className="logs-table-ref">{s.queue}</span>
                  </td>
                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: s.phone ? '#103836' : '#94a3b8',
                      }}
                    >
                      <Phone size={13} /> {formatDisplayPhone(s.phone) || '—'}
                    </span>
                  </td>
                  <td>
                    <strong>{getLatestItemText(s)}</strong>
                    {s.selection?.items?.length > 0 && (
                      <span className="card-sku" style={{ display: 'block', marginTop: '2px' }}>
                        SKU: {s.selection.items.map((i) => i.product.sku).join(', ')}
                      </span>
                    )}
                  </td>
                  <td>{renderStatusTag(s)}</td>
                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: 500,
                      }}
                    >
                      <UserIcon size={13} /> {s.staffId}
                    </span>
                  </td>
                  {allBranches && (
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontWeight: 600,
                          color: '#006663',
                        }}
                        title={s.branchName}
                      >
                        <Building2 size={13} /> {s.branchCode}
                      </span>
                    </td>
                  )}
                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '12px',
                        color: '#64748b',
                      }}
                    >
                      {formatWalkInTime(s.timestamps.customer_walk_in_at)}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      className="button secondary"
                      style={{
                        minWidth: '108px',
                        padding: '5px 10px',
                        fontSize: '12px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectRef(s.reference);
                      }}
                    >
                      <Eye size={13} /> ดูรายละเอียด
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View */}
      <div className="mobile-logs-cards-view">
        {paginatedSessions.length === 0 ? (
          <div className="empty-state" style={{ border: 'none', background: '#fff', borderRadius: '12px', padding: '30px 16px' }}>
            <ClipboardList size={36} color="#0abab5" style={{ marginBottom: '8px' }} />
            <p style={{ margin: 0, fontWeight: 500 }}>
              ไม่พบรายการ Session ที่ตรงกับเงื่อนไขการค้นหา
            </p>
          </div>
        ) : (
          paginatedSessions.map((s) => (
            <div
              key={s.reference}
              className="mobile-log-card"
              onClick={() => handleSelectRef(s.reference)}
            >
              <div className="card-top">
                <span className="card-ref">{s.queue}</span>
                {renderStatusTag(s)}
              </div>
              <div className="mobile-log-product">
                <strong style={{ fontSize: '14px', color: '#103836' }}>{getLatestItemText(s)}</strong>
                {s.selection?.items?.length > 0 && (
                  <span className="card-sku" style={{ marginTop: '2px' }}>
                    SKU: {s.selection.items.map((i) => i.product.sku).join(', ')}
                  </span>
                )}
              </div>
              <div className="mobile-log-meta">
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={12} /> {formatDisplayPhone(s.phone) || 'ไม่มีเบอร์'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <UserIcon size={12} /> {s.staffId}
                  </span>
                  {allBranches && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#006663', fontWeight: 600 }}>
                      <Building2 size={12} /> {s.branchCode}
                    </span>
                  )}
                </div>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#64748b' }}>
                  <Clock size={12} /> {formatWalkInTime(s.timestamps.customer_walk_in_at)}
                </span>
              </div>
              <button
                type="button"
                className="button secondary"
                style={{ width: '100%', marginTop: '6px', minHeight: '38px', fontSize: '13px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectRef(s.reference);
                }}
              >
                <Eye size={14} /> ดูรายละเอียด & Timeline
              </button>
            </div>
          ))
        )}
      </div>

      {/* Pagination Bar */}
        {totalItems > 0 && (
          <div className="logs-pagination-bar">
            <div>
              แสดง <strong>{startRowIndex + 1}</strong> -{' '}
              <strong>{endRowIndex}</strong> จาก{' '}
              <strong>{totalItems}</strong> รายการ
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="fine">แสดงแถวต่อหน้า:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) as PageSize);
                    setCurrentPage(1);
                  }}
                  style={{
                    width: 'auto',
                    margin: 0,
                    padding: '4px 8px',
                    fontSize: '12px',
                  }}
                >
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="logs-pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(1)}
                  title="หน้าแรก"
                >
                  <ChevronsLeft size={14} />
                </button>
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  title="หน้าก่อนหน้า"
                >
                  <ChevronLeft size={14} />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => {
                    // Show current page, first, last, and immediate neighbors
                    return (
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - safePage) <= 1
                    );
                  })
                  .map((p, idx, arr) => {
                    const prevP = arr[idx - 1];
                    const showEllipsis = prevP && p - prevP > 1;
                    return (
                      <span
                        key={p}
                        style={{ display: 'inline-flex', alignItems: 'center' }}
                      >
                        {showEllipsis && (
                          <span
                            style={{ padding: '0 4px', color: '#8fa49a' }}
                          >
                            …
                          </span>
                        )}
                        <button
                          type="button"
                          className={`page-btn ${safePage === p ? 'active' : ''}`}
                          onClick={() => setCurrentPage(p)}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  })}

                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  title="หน้าถัดไป"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="page-btn"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  title="หน้าสุดท้าย"
                >
                  <ChevronsRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
