import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { Notice } from '../../components/ui';
import { api } from '../../services/api';
import type { MockUser } from '../../types/session';

/**
 * D214: how much of the real selling goes through SES. "Real" = the bills the cashiers closed in the ERP (read by the API
 * from warroom); SES's side = the Customer Sessions and the U•POS bill number reported for each. A branch is counted from
 * the first day it used SES.
 */

interface Counts {
  bills: number;
  deviceBills: number;
  sessions: number;
  bought: number;
  cancelled: number;
  open: number;
  withBill: number;
  matched: number;
  matchedDevice: number;
  matchedElsewhere: number;
  billNotFound: number;
}
interface Report {
  from: string;
  to: string;
  branches: (Counts & { code: string; name: string; startedOn: string | null; countedFrom: string | null })[];
  days: (Counts & { date: string })[];
  total: Counts;
  latestBillAt: string | null;
  billsError: string | null;
  usage: Usage;
}
interface Timing {
  timed: number;
  avgMin: number | null;
  medianMin: number | null;
  p90Min: number | null;
  steps: { select: number | null; stock: number | null; cashier: number | null; handover: number | null };
  buckets: { under2: number; to10: number; to30: number; over30: number };
  /** D217: sessions whose customer signed the goods-receipt form in FileMaker, and the whole sale up to then */
  signed: number;
  signedLate: number;
  endToEnd: { avgMin: number | null; medianMin: number | null; p90Min: number | null };
}
interface StaffUsage {
  staff: string;
  name: string;
  branch: string | null;
  sessions: number;
  bought: number;
  cancelled: number;
  open: number;
  matched: number;
  bills: number;
  deviceBills: number;
  medianMin: number | null;
}
interface Usage {
  timing: Timing;
  branchTiming: Record<string, Timing>;
  staff: StaffUsage[];
}

type Basis = 'all' | 'device';
type Preset = 'today' | '7' | '30' | 'month' | 'lastMonth' | 'custom';

/** Today in Bangkok, YYYY-MM-DD. */
function bangkokToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
}
function shift(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
function presetRange(preset: Exclude<Preset, 'custom'>): { from: string; to: string } {
  const today = bangkokToday();
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7') return { from: shift(today, -6), to: today };
  if (preset === '30') return { from: shift(today, -29), to: today };
  const monthStart = `${today.slice(0, 8)}01`;
  if (preset === 'month') return { from: monthStart, to: today };
  const lastEnd = shift(monthStart, -1);
  return { from: `${lastEnd.slice(0, 8)}01`, to: lastEnd };
}
const PRESETS: { id: Exclude<Preset, 'custom'>; label: string }[] = [
  { id: 'today', label: 'วันนี้' },
  { id: '7', label: '7 วัน' },
  { id: '30', label: '30 วัน' },
  { id: 'month', label: 'เดือนนี้' },
  { id: 'lastMonth', label: 'เดือนก่อน' },
];

const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function dayLabel(day: string, withYear = false): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${THAI_MONTHS[m - 1]}${withYear ? ` ${y + 543}` : ''}`;
}
function rangeLabel(from: string, to: string): string {
  return from === to ? dayLabel(from, true) : `${dayLabel(from)} – ${dayLabel(to, true)}`;
}
const fmt = (n: number) => n.toLocaleString('en-US');
function pct(part: number, whole: number): string {
  if (!whole) return '–';
  return `${((100 * part) / whole).toFixed(1)}%`;
}

/** What one basis counts: every bill, or only bills that sold a main device (what SES is for). */
const base = (c: Counts, basis: Basis) =>
  basis === 'all' ? { bills: c.bills, matched: c.matched } : { bills: c.deviceBills, matched: c.matchedDevice };
/** Sessions whose U•POS bill is a real complete bill (this branch's or another's, e.g. head office). */
const realBill = (c: Counts) => Math.max(0, c.withBill - c.billNotFound);

export function CoverageDashboard({ user }: { user: MockUser }) {
  const isAdmin = user.roles.includes('ADMIN');
  const [preset, setPreset] = useState<Preset>('7');
  const [range, setRange] = useState(() => presetRange('7'));
  const [branch, setBranch] = useState('');
  const [basis, setBasis] = useState<Basis>('all');
  const [report, setReport] = useState<Report | null>(null);
  const [branchOptions, setBranchOptions] = useState<{ code: string; name: string }[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  // the request the page shows; `done` is the last one answered, so "loading" needs no state set inside the effect
  const requestKey = `${range.from}|${range.to}|${isAdmin ? branch : ''}|${reloadKey}`;
  const [done, setDone] = useState<{ key: string; error: string | null } | null>(null);
  const loading = done?.key !== requestKey;
  const error = loading ? null : done?.error ?? null;

  useEffect(() => {
    let live = true;
    const q = new URLSearchParams({ from: range.from, to: range.to });
    if (isAdmin && branch) q.set('branch', branch);
    api<Report>(`/reports/ses-coverage?${q.toString()}`)
      .then((r) => {
        if (!live) return;
        setReport(r);
        // the branch list comes from the unfiltered answer, so picking one branch does not empty the list
        if (!branch) setBranchOptions(r.branches.map((b) => ({ code: b.code, name: b.name })));
        setDone({ key: requestKey, error: null });
      })
      .catch((e: unknown) => {
        if (!live) return;
        // never leave the previous filter's numbers under the new filter's error
        setReport(null);
        setDone({ key: requestKey, error: e instanceof Error ? e.message : 'โหลดข้อมูลไม่สำเร็จ' });
      });
    return () => {
      live = false;
    };
  }, [range.from, range.to, branch, isAdmin, requestKey]);

  const choosePreset = (p: Exclude<Preset, 'custom'>) => {
    setPreset(p);
    setRange(presetRange(p));
  };
  const setDay = (key: 'from' | 'to', value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    setPreset('custom');
    setRange((r) => {
      const next = { ...r, [key]: value };
      return next.from > next.to ? { from: value, to: value } : next;
    });
  };

  const total = report?.total;
  const main = total ? base(total, basis) : null;
  const other = total ? base(total, basis === 'all' ? 'device' : 'all') : null;

  return (
    <div className="cov-dashboard viz-root">
      <div className="workspace-header-bar">
        <div className="cov-title">
          <BarChart3 size={26} color="#0abab5" aria-hidden />
          <div>
            <h2>Dashboard การใช้งาน SES</h2>
            <p className="cov-sub">เทียบ session ที่เปิดใน SES กับบิลจริงที่ปิดใน ERP · นับแต่ละสาขาตั้งแต่วันแรกที่ใช้ SES</p>
          </div>
        </div>
      </div>

      {/* Filters: one row above everything they scope */}
      <div className="cov-filters" role="group" aria-label="ตัวกรอง">
        <div className="cov-seg" role="radiogroup" aria-label="ช่วงวันที่">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={preset === p.id}
              className={preset === p.id ? 'active' : ''}
              onClick={() => choosePreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="cov-date">
          <span>จาก</span>
          <input type="date" value={range.from} max={range.to} onChange={(e) => setDay('from', e.target.value)} />
        </label>
        <label className="cov-date">
          <span>ถึง</span>
          <input type="date" value={range.to} max={bangkokToday()} onChange={(e) => setDay('to', e.target.value)} />
        </label>
        {isAdmin && (
          <label className="cov-date">
            <span>สาขา</span>
            <select value={branch} onChange={(e) => setBranch(e.target.value)}>
              <option value="">ทุกสาขาที่ใช้ SES</option>
              {branchOptions.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="cov-seg" role="radiogroup" aria-label="นับบิลแบบไหน">
          <button type="button" role="radio" aria-checked={basis === 'all'} className={basis === 'all' ? 'active' : ''} onClick={() => setBasis('all')}>
            ทุกบิล
          </button>
          <button type="button" role="radio" aria-checked={basis === 'device'} className={basis === 'device' ? 'active' : ''} onClick={() => setBasis('device')}>
            บิลที่มีเครื่อง
          </button>
        </div>
        <button type="button" className="cov-reload" onClick={() => setReloadKey((k) => k + 1)} disabled={loading} title="โหลดใหม่">
          <RefreshCw size={16} className={loading ? 'spin' : ''} aria-hidden /> <span>โหลดใหม่</span>
        </button>
      </div>

      {error && <Notice error>{error}</Notice>}
      {report?.billsError && (
        <Notice>
          {report.billsError} · ตัวเลขฝั่ง SES ยังถูกต้อง แต่ยังเทียบกับบิลจริงไม่ได้
        </Notice>
      )}

      {!report && loading && <p className="cov-muted">กำลังโหลด…</p>}

      {report && total && main && other && (
        <div className={`cov-body ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
          <p className="cov-range">
            {rangeLabel(report.from, report.to)}
            {report.branches.length > 0 && ` · ${report.branches.map((b) => b.code).join(', ')}`}
          </p>

          {report.branches.length === 0 ? (
            <Notice>ช่วงนี้ยังไม่มีสาขาที่ใช้ SES</Notice>
          ) : (
            <>
              <section className="cov-kpis" aria-label="ตัวเลขหลัก">
                <div className="cov-hero">
                  <span className="cov-label">{basis === 'all' ? 'บิลที่ผ่าน SES' : 'บิลที่มีเครื่อง ผ่าน SES'}</span>
                  <strong className="cov-hero-value">{pct(main.matched, main.bills)}</strong>
                  <span className="cov-note">
                    {fmt(main.matched)} จาก {fmt(main.bills)} บิล{basis === 'device' ? 'ที่มีเครื่อง' : ''}
                  </span>
                  <Meter part={main.matched} whole={main.bills} label="สัดส่วนบิลที่ผ่าน SES" />
                </div>
                <div className="cov-tile">
                  <span className="cov-label">{basis === 'all' ? 'บิลที่มีเครื่อง ผ่าน SES' : 'ทุกบิล ผ่าน SES'}</span>
                  <strong className="cov-tile-value">{pct(other.matched, other.bills)}</strong>
                  <span className="cov-note">
                    {fmt(other.matched)} จาก {fmt(other.bills)} บิล
                  </span>
                </div>
                <div className="cov-tile">
                  <span className="cov-label">Session ที่ผูกบิลจริงได้</span>
                  <strong className="cov-tile-value">{pct(realBill(total), total.sessions)}</strong>
                  <span className="cov-note">
                    {fmt(realBill(total))} จาก {fmt(total.sessions)} session
                  </span>
                </div>
                <div className="cov-tile">
                  <span className="cov-label">Session ต่อบิลทั้งหมด</span>
                  <strong className="cov-tile-value">{pct(total.sessions, main.bills)}</strong>
                  <span className="cov-note">
                    {fmt(total.sessions)} session / {fmt(main.bills)} บิล
                  </span>
                </div>
              </section>

              <section className="cov-card" aria-labelledby="cov-daily-title">
                <header className="cov-card-head">
                  <h3 id="cov-daily-title">บิลจริงรายวัน: ผ่าน SES กับไม่ผ่าน</h3>
                  <Legend
                    items={[
                      { label: 'ผ่าน SES', color: 'var(--viz-accent)' },
                      { label: 'ไม่ผ่าน SES', color: 'var(--viz-rest)' },
                    ]}
                  />
                </header>
                <DailyChart days={report.days} basis={basis} />
              </section>

              <section className="cov-card" aria-labelledby="cov-sessions-title">
                <header className="cov-card-head">
                  <h3 id="cov-sessions-title">Session ทั้งหมด {fmt(total.sessions)} รายการ จบอย่างไร</h3>
                </header>
                <SessionSplit total={total} />
              </section>

              <section className="cov-card" aria-labelledby="cov-time-title">
                <header className="cov-card-head">
                  <h3 id="cov-time-title">เวลาต่อการขาย (เปิด session → เปิดบิล → ลูกค้าเซ็นรับ)</h3>
                </header>
                <TimingPanel usage={report.usage} />
              </section>

              <section className="cov-card" aria-labelledby="cov-staff-title">
                <header className="cov-card-head">
                  <h3 id="cov-staff-title">พนักงานขาย: บิลใน ERP กับการใช้ SES</h3>
                </header>
                <StaffTable staff={report.usage.staff} basis={basis} hasBills={!report.billsError} />
              </section>

              <section className="cov-card" aria-labelledby="cov-branch-title">
                <header className="cov-card-head">
                  <h3 id="cov-branch-title">รายสาขา</h3>
                </header>
                <BranchTable report={report} basis={basis} />
              </section>
            </>
          )}

          <p className="cov-foot">
            บิลจริงอ่านจาก warroom ซึ่งดึงจาก ERP เป็นรอบ (12:15, 15:15, 18:15, 21:15, 23:45) ตัวเลขของวันนี้จึงตามหลังได้ถึงราว 3 ชม.
            {report.latestBillAt && ` · บิลล่าสุดที่เห็น ${formatBillTime(report.latestBillAt)}`}
            {' '}· “บิลที่มีเครื่อง” = บิลที่ขาย iPhone, iPad, Mac, Watch, AirPods, Apple TV, HomePod หรือ AirTag อย่างน้อย 1 ชิ้น
            {total.matchedElsewhere > 0 &&
              ` · มี ${fmt(total.matchedElsewhere)} session ที่บิลออกจากสาขาอื่น (เช่น HO) จึงไม่นับเป็นบิลของสาขา`}
          </p>
        </div>
      )}
    </div>
  );
}

const mins = (m: number | null) => (m === null ? '–' : m < 10 ? `${m.toFixed(1)} นาที` : `${Math.round(m)} นาที`);

/**
 * Median and average minutes per sale, to the bill and (D217) to the customer's signature on FileMaker's goods-receipt form, the
 * steps in their natural order (one hue, bars on one baseline), and the spread.
 */
function TimingPanel({ usage }: { usage: Usage }) {
  const t = usage.timing;
  if (!t.timed) return <p className="cov-muted">ยังไม่มีการขายที่มีเวลาเปิดบิลในช่วงนี้</p>;
  const steps = [
    { label: 'เปิด session → เลือกสินค้าเสร็จ', value: t.steps.select },
    { label: 'เลือกเสร็จ → คลังหาเจอ', value: t.steps.stock },
    { label: 'คลังหาเจอ → แคชเชียร์เปิดบิล', value: t.steps.cashier },
    ...(t.signed ? [{ label: `เปิดบิล → ลูกค้าเซ็นรับ (${fmt(t.signed)} บิล)`, value: t.steps.handover }] : []),
  ];
  const top = Math.max(1, ...steps.map((x) => x.value ?? 0));
  const b = t.buckets;
  const quick = t.timed ? Math.round((100 * b.under2) / t.timed) : 0;
  const e = t.endToEnd;
  return (
    <div className="cov-timing">
      <span className="cov-timing-sub">ถึงเปิดบิล</span>
      <div className="cov-timing-figs">
        <div>
          <span className="cov-label">มัธยฐาน</span>
          <strong className="cov-tile-value">{mins(t.medianMin)}</strong>
        </div>
        <div>
          <span className="cov-label">เฉลี่ย</span>
          <strong className="cov-tile-value">{mins(t.avgMin)}</strong>
        </div>
        <div>
          <span className="cov-label">90% เสร็จภายใน</span>
          <strong className="cov-tile-value">{mins(t.p90Min)}</strong>
        </div>
        <div>
          <span className="cov-label">การขายที่วัดได้</span>
          <strong className="cov-tile-value">{fmt(t.timed)}</strong>
        </div>
      </div>
      <span className="cov-timing-sub">ถึงลูกค้าเซ็นรับสินค้า (จบ process)</span>
      {t.signed ? (
        <div className="cov-timing-figs">
          <div>
            <span className="cov-label">มัธยฐาน</span>
            <strong className="cov-tile-value">{mins(e.medianMin)}</strong>
          </div>
          <div>
            <span className="cov-label">เฉลี่ย</span>
            <strong className="cov-tile-value">{mins(e.avgMin)}</strong>
          </div>
          <div>
            <span className="cov-label">90% เสร็จภายใน</span>
            <strong className="cov-tile-value">{mins(e.p90Min)}</strong>
          </div>
          <div>
            <span className="cov-label">เซ็นรับแล้ว</span>
            <strong className="cov-tile-value">
              {fmt(t.signed)} <span className="cov-of">/ {fmt(t.timed)}</span>
            </strong>
          </div>
        </div>
      ) : (
        <p className="cov-muted">ยังไม่มีบิลที่ลูกค้าเซ็นฟอร์มตรวจรับสินค้าในช่วงนี้</p>
      )}
      <div className="cov-steps" role="list" aria-label="เวลาเฉลี่ยแต่ละขั้น">
        {steps.map((x) => (
          <div className="cov-step" role="listitem" key={x.label}>
            <span className="cov-step-name">{x.label}</span>
            <span className="cov-step-bar">
              <span style={{ width: `${((x.value ?? 0) / top) * 100}%` }} />
            </span>
            <span className="cov-step-val">{mins(x.value)}</span>
          </div>
        ))}
      </div>
      <p className="cov-muted small">
        &lt; 2 นาที {fmt(b.under2)} · 2–10 นาที {fmt(b.to10)} · 10–30 นาที {fmt(b.to30)} · &gt; 30 นาที {fmt(b.over30)}
        {quick >= 20 &&
          ` · ${quick}% จบภายใน 2 นาที: session ส่วนนี้น่าจะเปิดตอนลูกค้าตัดสินใจซื้อแล้ว ไม่ใช่ตอนลูกค้าเดินเข้าร้าน เวลานี้จึงไม่ใช่เวลาบริการจริง`}
      </p>
      <p className="cov-muted small">
        เวลาเซ็นรับ = ตอนลูกค้าเซ็นฟอร์มตรวจรับสินค้าใน FileMaker Go แล้วกดยืนยัน (SES อ่านจาก FileMaker ทุก 10 นาที) ·
        บิลที่ไม่ได้ใช้ฟอร์มนี้จะไม่มีเวลาเซ็น
        {t.signedLate > 0 && ` · เซ็นหลังเปิดบิลเกิน 3 ชม. ${fmt(t.signedLate)} บิล (รับเครื่องทีหลัง) ไม่นับในเวลา`}
      </p>
    </div>
  );
}

/** Every salesperson on a bill or a session in the range: bills in the ERP against sessions in SES. */
function StaffTable({ staff, basis, hasBills }: { staff: StaffUsage[]; basis: Basis; hasBills: boolean }) {
  const [showAll, setShowAll] = useState(false);
  if (!staff.length) return <p className="cov-muted">ยังไม่มีข้อมูลพนักงานในช่วงนี้</p>;
  const billsOf = (p: StaffUsage) => (basis === 'all' ? p.bills : p.deviceBills);
  const rows = [...staff].sort((a, b) => billsOf(b) - billsOf(a) || b.sessions - a.sessions);
  const nonUsers = rows.filter((p) => p.sessions === 0 && billsOf(p) > 0).length;
  const shown = showAll ? rows : rows.slice(0, 20);
  return (
    <div>
      {hasBills && nonUsers > 0 && (
        <p className="cov-muted small" style={{ marginTop: 0 }}>
          มี {fmt(nonUsers)} คนที่มีบิล{basis === 'device' ? 'ที่มีเครื่อง' : ''}ใน ERP แต่ไม่เปิด SES เลยในช่วงนี้
        </p>
      )}
      <div className="table-responsive">
        <table className="admin-table cov-table">
          <thead>
            <tr>
              <th>พนักงาน</th>
              <th>สาขา</th>
              <th className="num">{basis === 'all' ? 'บิลใน ERP' : 'บิลที่มีเครื่อง'}</th>
              <th className="num">Session</th>
              <th className="num">ซื้อจบ</th>
              <th className="num">ยกเลิก</th>
              <th className="num">ค้าง</th>
              <th className="num">บิลผ่าน SES</th>
              <th>% ผ่าน SES</th>
              <th className="num">เวลามัธยฐาน</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const bills = billsOf(p);
              return (
                <tr key={p.staff}>
                  <td>
                    <strong>{p.name}</strong> <span className="cov-muted small">{p.staff}</span>
                    {p.sessions === 0 && bills > 0 && <span className="cov-tag">ไม่ใช้ SES</span>}
                  </td>
                  <td>{p.branch ?? '–'}</td>
                  <td className="num">{hasBills ? fmt(bills) : '–'}</td>
                  <td className="num">{fmt(p.sessions)}</td>
                  <td className="num">{fmt(p.bought)}</td>
                  <td className="num">{fmt(p.cancelled)}</td>
                  <td className="num">{fmt(p.open)}</td>
                  <td className="num">{hasBills ? fmt(p.matched) : '–'}</td>
                  <td>
                    {hasBills && bills > 0 ? (
                      <div className="cov-share">
                        <span className="num">{pct(Math.min(p.matched, bills), bills)}</span>
                        <Meter part={Math.min(p.matched, bills)} whole={bills} label={`${p.name} ผ่าน SES`} thin />
                      </div>
                    ) : (
                      <span className="cov-muted">–</span>
                    )}
                  </td>
                  <td className="num">{mins(p.medianMin)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 20 && (
        <button type="button" className="cov-more" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${fmt(rows.length)} คน`}
        </button>
      )}
      <p className="cov-muted small">
        บิลนับตามพนักงานขายที่อยู่ในบิล ERP · “บิลผ่าน SES” = บิลของสาขาที่ session ของคนนั้นผูกไว้ (คนที่เปิด session กับคนในบิลอาจไม่ใช่คนเดียวกัน)
      </p>
    </div>
  );
}

function formatBillTime(at: string): string {
  const [d, t] = at.split(/[ T]/);
  return `${dayLabel(d)}${t ? ` ${t.slice(0, 5)}` : ''}`;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="cov-legend">
      {items.map((i) => (
        <li key={i.label}>
          <span className="cov-key" style={{ background: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** A ratio against its whole: the fill is the accent, the track a light step of the same hue. */
function Meter({ part, whole, label, thin }: { part: number; whole: number; label: string; thin?: boolean }) {
  const share = whole ? Math.min(1, part / whole) : 0;
  return (
    <div className={`cov-meter ${thin ? 'thin' : ''}`} role="img" aria-label={`${label} ${pct(part, whole)}`}>
      <span style={{ width: `${share * 100}%` }} />
    </div>
  );
}

/** Measures the width the chart may use. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceMax(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { top: Math.ceil(max / step) * step, step };
}

/** Stacked columns, one per day: the bills that went through SES (accent) under the rest (gray). */
function DailyChart({ days, basis }: { days: Report['days']; basis: Basis }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const data = days.map((d) => {
    const b = base(d, basis);
    return { date: d.date, bills: b.bills, matched: Math.min(b.matched, b.bills), sessions: d.sessions };
  });
  const height = 240;
  const pad = { top: 12, right: 8, bottom: 28, left: 40 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const { top, step } = niceMax(Math.max(0, ...data.map((d) => d.bills)));
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, band * 0.6));
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56))));
  const tip = hover !== null ? data[hover] : null;

  const onKey = (e: KeyboardEvent<SVGRectElement>, i: number) => {
    if (e.key === 'ArrowRight') setHover(Math.min(data.length - 1, i + 1));
    if (e.key === 'ArrowLeft') setHover(Math.max(0, i - 1));
  };

  return (
    <div className="cov-chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="กราฟบิลจริงรายวัน แยกบิลที่ผ่าน SES และไม่ผ่าน">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'cov-axis' : 'cov-grid'} />
              <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="cov-tick">
                {fmt(v)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = pad.left + band * i + band / 2;
            const x = cx - barW / 2;
            const restH = ((d.bills - d.matched) / top) * plotH;
            const matchedH = (d.matched / top) * plotH;
            const gap = d.matched > 0 && d.bills - d.matched > 0 ? 2 : 0;
            const baseY = y(0);
            return (
              <g key={d.date} className={hover === i ? 'is-hover' : ''}>
                {d.matched > 0 && (
                  <path
                    d={columnPath(x, baseY - matchedH, barW, matchedH, restH === 0)}
                    className="cov-bar-accent"
                  />
                )}
                {restH > 0 && (
                  <path
                    d={columnPath(x, baseY - matchedH - restH, barW, Math.max(0, restH - gap), true)}
                    className="cov-bar-rest"
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="cov-tick">
                    {dayLabel(d.date)}
                  </text>
                )}
                <rect
                  x={pad.left + band * i}
                  y={pad.top}
                  width={band}
                  height={plotH}
                  className="cov-hit"
                  tabIndex={0}
                  aria-label={`${dayLabel(d.date, true)} บิล ${d.bills} ผ่าน SES ${d.matched} (${pct(d.matched, d.bills)})`}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onKeyDown={(e) => onKey(e, i)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {tip && hover !== null && width > 0 && (
        <div
          className="cov-tooltip"
          style={{
            left: Math.min(width - 190, Math.max(0, pad.left + band * hover + band / 2 - 95)),
            top: 0,
          }}
          role="status"
        >
          <div className="cov-tooltip-title">{dayLabel(tip.date, true)}</div>
          <div className="cov-tooltip-row">
            <span className="cov-line-key accent" />
            <strong>{fmt(tip.matched)}</strong> ผ่าน SES ({pct(tip.matched, tip.bills)})
          </div>
          <div className="cov-tooltip-row">
            <span className="cov-line-key rest" />
            <strong>{fmt(tip.bills - tip.matched)}</strong> ไม่ผ่าน SES
          </div>
          <div className="cov-tooltip-row muted">
            บิล{basis === 'device' ? 'ที่มีเครื่อง' : 'ทั้งหมด'} <strong>{fmt(tip.bills)}</strong> · session <strong>{fmt(tip.sessions)}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

/** A column segment: square at the bottom; a 4px rounded top when it is the data end of the stack. */
function columnPath(x: number, y: number, w: number, h: number, roundTop: boolean): string {
  if (h <= 0) return '';
  const r = roundTop ? Math.min(4, w / 2, h) : 0;
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** One whole (every session) split into how each ended: a tall segmented bar with a legend. */
function SessionSplit({ total }: { total: Counts }) {
  // only a bought session should carry a bill; clamp so the parts never add up to more than the sessions
  const linked = Math.min(realBill(total), total.bought);
  const parts = [
    { label: 'ผูกบิลจริงได้', value: linked, color: 'var(--viz-1)', ink: '#ffffff' },
    { label: 'ซื้อจบ แต่ไม่พบบิลจริง', value: Math.max(0, total.bought - linked), color: 'var(--viz-2)', ink: '#ffffff' },
    { label: 'ลูกค้ายกเลิก', value: total.cancelled, color: 'var(--viz-3)', ink: '#ffffff' },
    { label: 'ยังค้างอยู่', value: total.open, color: 'var(--viz-4)', ink: '#0b0b0b' },
  ];
  const whole = parts.reduce((s, p) => s + p.value, 0);
  if (!whole) return <p className="cov-muted">ยังไม่มี session ในช่วงนี้</p>;
  return (
    <div>
      <div className="cov-split" role="img" aria-label={parts.map((p) => `${p.label} ${p.value} (${pct(p.value, whole)})`).join(', ')}>
        {parts
          .filter((p) => p.value > 0)
          .map((p) => {
            const share = p.value / whole;
            return (
              <span
                key={p.label}
                style={{ flexGrow: p.value, background: p.color, color: p.ink }}
                title={`${p.label} ${fmt(p.value)} (${pct(p.value, whole)})`}
              >
                {share >= 0.08 ? pct(p.value, whole) : ''}
              </span>
            );
          })}
      </div>
      <ul className="cov-legend cov-legend-split">
        {parts.map((p) => (
          <li key={p.label}>
            <span className="cov-key" style={{ background: p.color }} aria-hidden />
            {p.label} <strong>{fmt(p.value)}</strong>
          </li>
        ))}
      </ul>
      <p className="cov-muted small">
        “ไม่พบบิลจริง” = ปิดใน SES แล้ว แต่ไม่มีเลขบิล U•POS หรือบิลนั้นถูกยกเลิก/ยังไม่เข้า warroom
        {total.billNotFound > 0 && ` (เลขบิลที่หาไม่เจอ ${fmt(total.billNotFound)})`}
      </p>
    </div>
  );
}

/** Per branch, with a thin meter beside each share: the table also serves as the chart's table view. */
function BranchTable({ report, basis }: { report: Report; basis: Basis }) {
  const rows = useMemo(() => [...report.branches].sort((a, b) => base(b, basis).bills - base(a, basis).bills), [report, basis]);
  return (
    <div className="table-responsive">
      <table className="admin-table cov-table">
        <thead>
          <tr>
            <th>สาขา</th>
            <th className="num">บิลทั้งหมด</th>
            <th className="num">บิลที่มีเครื่อง</th>
            <th className="num">Session</th>
            <th className="num">ซื้อจบ</th>
            <th className="num">ยกเลิก</th>
            <th className="num">ค้าง</th>
            <th className="num">บิลผ่าน SES</th>
            <th>% ผ่าน SES ({basis === 'all' ? 'ทุกบิล' : 'บิลที่มีเครื่อง'})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => {
            const m = base(b, basis);
            return (
              <tr key={b.code}>
                <td>
                  <strong>{b.code}</strong> <span className="cov-muted">{b.name}</span>
                  {b.countedFrom && b.countedFrom > report.from && (
                    <div className="cov-muted small">นับตั้งแต่ {dayLabel(b.countedFrom)} (วันแรกที่ใช้ SES)</div>
                  )}
                </td>
                <td className="num">{fmt(b.bills)}</td>
                <td className="num">{fmt(b.deviceBills)}</td>
                <td className="num">{fmt(b.sessions)}</td>
                <td className="num">{fmt(b.bought)}</td>
                <td className="num">{fmt(b.cancelled)}</td>
                <td className="num">{fmt(b.open)}</td>
                <td className="num">{fmt(m.matched)}</td>
                <td>
                  <div className="cov-share">
                    <span className="num">{pct(m.matched, m.bills)}</span>
                    <Meter part={m.matched} whole={m.bills} label={`${b.code} ผ่าน SES`} thin />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        {rows.length > 1 && (
          <tfoot>
            <tr>
              <td>
                <strong>รวม</strong>
              </td>
              <td className="num">{fmt(report.total.bills)}</td>
              <td className="num">{fmt(report.total.deviceBills)}</td>
              <td className="num">{fmt(report.total.sessions)}</td>
              <td className="num">{fmt(report.total.bought)}</td>
              <td className="num">{fmt(report.total.cancelled)}</td>
              <td className="num">{fmt(report.total.open)}</td>
              <td className="num">{fmt(base(report.total, basis).matched)}</td>
              <td>
                <div className="cov-share">
                  <span className="num">{pct(base(report.total, basis).matched, base(report.total, basis).bills)}</span>
                  <Meter part={base(report.total, basis).matched} whole={base(report.total, basis).bills} label="รวม ผ่าน SES" thin />
                </div>
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
