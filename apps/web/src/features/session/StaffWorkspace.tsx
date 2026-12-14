import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  User as UserIcon,
  Plus,
  ClipboardList,
  Check,
  X,
  Package,
  CreditCard,
  ArrowLeft,
  AlertTriangle,
  Plane,
  ReceiptText,
  Tag,
  RefreshCw,
} from 'lucide-react';
import { Button, Notice, Panel, VoiceToggle } from '../../components/ui';
import { printAlertPhrase, useVoiceAlert } from '../../utils/stockVoiceAlert';
import { PhoneInput } from '../../components/PhoneInput';
import { formatDisplayPhone } from '../../utils/phone';
import {
  cancelReasons,
  changeReasons,
  notBuyReasons,
  stages,
} from '../../constants/options';
import type { MockSession, MockUser, Selection } from '../../types/session';
import { SelectionEditor } from './SelectionEditor';
import { Summary } from './Summary';
import { fmpAlert, fmpStatusText } from './fmpStatusText';
import { ReasonForm } from './ReasonForm';
import { ReturnToStockForm } from './ReturnToStockForm';
import { WalkInForm } from './WalkInForm';
import { ChangeItemModal } from './ChangeItemModal';
import { ReceiptPrint, ReceiptSheet, nowText } from './Receipt';
import { inBranchScope } from '../../utils/branchScope';
import {
  advance,
  confirmSelection,
  discountTypeLabel,
  itemsText,
  phoneIsValid,
  progressIndex,
  receiptTypeBadgeLabel,
  receiptTypeLabel,
  stateLabel,
  type StepAction,
} from './workflow';
import {
  advanceStepApi,
  cancelSessionApi,
  changeSessionItemApi,
  confirmPurchaseApi,
  createWalkInApi,
  rebuyApi,
  recordNotBuyApi,
  resolveStockReviewApi,
  returnToStockApi,
  updateSelectionApi,
} from '../../services/sessionApi';
import { createLatestSaves } from '../../utils/latestSaves';

const previewTime = () => new Date().toISOString();

/** D207: how long typing in the selection must pause before it is saved (one save per pause, not per key). */
const SELECTION_SAVE_DELAY_MS = 500;

/** F11: cancelled for a change (model, colour, capacity, wrong product) and not bought again yet. The server checks it too. */
const canRebuy = (s: MockSession) =>
  s.outcome === 'CUSTOMER_CANCELLED' &&
  (changeReasons as readonly string[]).includes(s.reason ?? '') &&
  !s.rebuiltAs;

interface StaffWorkspaceProps {
  user: MockUser;
  sessions: MockSession[];
  /** D204: the lists cover every branch (ADMIN) instead of the person's own branch. */
  allBranches: boolean;
  onAddSession: (session: MockSession) => void;
  onUpdateSession: (session: MockSession) => void;
}

type FormView = 'normal' | 'notBuy' | 'review' | 'cancel' | 'return';

function isTodaySession(s: MockSession): boolean {
  const getLocalDateStr = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const todayStr = getLocalDateStr(new Date());

  if (s.timestamps.customer_walk_in_at) {
    const d = new Date(s.timestamps.customer_walk_in_at);
    if (!Number.isNaN(d.getTime())) {
      return getLocalDateStr(d) === todayStr;
    }
  }

  if (s.events && s.events.length > 0 && s.events[0].createdAt) {
    const d = new Date(s.events[0].createdAt);
    if (!Number.isNaN(d.getTime())) {
      return getLocalDateStr(d) === todayStr;
    }
  }

  const match = s.reference.match(/^SES-(\d{4})(\d{2})(\d{2})-/);
  if (match) {
    const refDateStr = `${match[1]}-${match[2]}-${match[3]}`;
    return refDateStr === todayStr;
  }

  return false;
}

export function StaffWorkspace({
  user,
  sessions,
  allBranches,
  onAddSession,
  onUpdateSession,
}: StaffWorkspaceProps) {
  const [activeSessionRef, setActiveSessionRef] = useState<string | null>(null);
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, string>>({});
  const [phoneAttempted, setPhoneAttempted] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState<FormView>('normal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [printSession, setPrintSession] = useState<MockSession | null>(null);
  const [changingItemSession, setChangingItemSession] = useState<MockSession | null>(null);

  // Filter staff's branch sessions for today
  const branchSessions = sessions.filter(
    (s) => inBranchScope(s, allBranches, user.branchCode) && isTodaySession(s),
  );

  // SES-64: the account at the counter with the printer (it has the STOCK role) hears every new order sent to stock from
  // another device, until stock takes it, so its order sheet gets printed (stockVoiceAlert.ts)
  const hearsPrintAlert = user.roles.includes('STOCK');
  const printVoice = useVoiceAlert(
    hearsPrintAlert
      ? printAlertPhrase(
          branchSessions
            .filter((s) => s.state === 'STOCK_REQUESTED' && s.staffId !== user.staffId)
            .map((s) => ({ queue: s.queue })),
        )
      : null,
    'ses.printVoice',
  );

  const activeSession =
    branchSessions.find((s) => s.reference === activeSessionRef) || null;

  const currentPhone = activeSession
    ? (phoneDrafts[activeSession.reference] ?? activeSession.phone ?? '')
    : '';

  const finished = Boolean(
    activeSession?.outcome || activeSession?.state === 'COMPLETED',
  );

  // reprint (D58 receipt): a confirmed order that was not cancelled can print its receipt again from here, not only from history.
  // Hidden while the auto print after confirming is on screen, so the page never holds two receipts.
  const canReprint = Boolean(activeSession?.confirmed && !activeSession.outcome && !printSession);

  const progressContainerRef = useRef<HTMLOListElement>(null);

  // on a phone the list and the order take turns: opening an order (or a new walk-in) starts at the top of the page
  useEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 });
  }, [activeSessionRef]);

  // Auto-scroll to progress stepper or top on stage change, form change, or session switch
  useEffect(() => {
    if (activeSessionRef) {
      if (progressContainerRef.current) {
        progressContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [activeSessionRef, activeSession?.state, activeSession?.confirmed, form]);

  /** The customer keeps what is left (D40 ACCEPT_PARTIAL): the server drops the missing items and the session moves on to FOUND. */
  const handleCustomerAcceptPartial = async (session: MockSession) => {
    if (!session.stockPendingReview || !session.id) return;
    setBusy(true);
    setError('');
    try {
      const updated = await resolveStockReviewApi(session.id, 'ACCEPT_PARTIAL');
      onUpdateSession({ ...updated, stockPendingReview: undefined });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  /** The customer wants other items instead (D40 CHANGE_ITEMS): the missing items drop out and the selection reopens. */
  const handleCustomerChangeItems = async (session: MockSession) => {
    if (!session.stockPendingReview || !session.id) return;
    setBusy(true);
    setError('');
    try {
      const updated = await resolveStockReviewApi(session.id, 'CHANGE_ITEMS');
      onUpdateSession({ ...updated, stockPendingReview: undefined });
      setForm('normal');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const startNewWalkIn = async (phone: string) => {
    setBusy(true);
    setError('');
    try {
      const newS = await createWalkInApi(user.branchCode, phone);
      onAddSession(newS);
      setActiveSessionRef(newS.reference);
      setForm('normal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้าง Session ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleStep = async (action: StepAction) => {
    if (!activeSession) return;
    setBusy(true);
    setError('');
    try {
      await flushSelectionSave(activeSession.id);
      if (action === 'startSelection' && activeSession.id) {
        const phoneToSave = phoneDrafts[activeSession.reference] ?? activeSession.phone ?? '';
        await updateSelectionApi(activeSession.id, activeSession.selection, phoneToSave);
      }
      if (activeSession.id) {
        const updated = await advanceStepApi(activeSession.id, action);
        onUpdateSession(updated);
      } else {
        const updated = advance(activeSession, action, new Date().toISOString());
        onUpdateSession(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ดำเนินการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  /** F11: a new session with the old data and the old queue number; the cancelled one stays cancelled. */
  const handleRebuy = async () => {
    if (!activeSession?.id) return;
    setBusy(true);
    setError('');
    try {
      const created = await rebuyApi(activeSession.id);
      onUpdateSession({
        ...activeSession,
        rebuiltAs: { id: created.id ?? '', reference: created.reference },
      });
      onAddSession(created);
      setActiveSessionRef(created.reference);
      setForm('normal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ซื้อใหม่ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleStartSelection = () => {
    if (!activeSession) return;
    if (!phoneIsValid(currentPhone)) {
      setPhoneAttempted((prev) => ({ ...prev, [activeSession.reference]: true }));
      return;
    }
    handleStep('startSelection');
  };

  const handleConfirm = async () => {
    if (!activeSession) return;
    setBusy(true);
    setError('');
    try {
      let updated: MockSession;
      if (activeSession.id) {
        await flushSelectionSave(activeSession.id); // D207: the server confirms (and prints) what it has saved
        updated = await confirmPurchaseApi(activeSession.id);
        onUpdateSession(updated);
      } else {
        updated = confirmSelection(activeSession, new Date().toISOString());
        onUpdateSession(updated);
      }
      setForm('normal');
      setPrintSession(updated);

      const handleAfterPrint = () => {
        window.removeEventListener('afterprint', handleAfterPrint);
        setActiveSessionRef(null);
        setForm('normal');
        setPrintSession(null);
      };
      window.addEventListener('afterprint', handleAfterPrint, { once: true });

      setTimeout(() => {
        if (typeof window.print === 'function') {
          window.print();
        } else {
          handleAfterPrint();
        }
      }, 150);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ยืนยันการสั่งซื้อไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelCurrent = async (reason: string, text: string) => {
    if (!activeSession) return;
    setBusy(true);
    setError('');
    try {
      if (activeSession.id) {
        const updated = await cancelSessionApi(activeSession.id, reason, text);
        onUpdateSession(updated);
      } else {
        const updated: MockSession = {
          ...activeSession,
          outcome: 'CUSTOMER_CANCELLED',
          reason,
          otherReason: text || undefined,
          cancelledBy: user.staffId,
          timestamps: {
            ...activeSession.timestamps,
            cancelled_at: new Date().toISOString(),
          },
        };
        onUpdateSession(updated);
      }
      setForm('normal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ยกเลิกไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  /** F13/D105: the cashier (in U•POS) found the wrong unit; STAFF sends the order back to stock with which items and why. */
  const handleReturnToStock = async (
    reason: string,
    text: string,
    wrongItems?: string[],
    wrongItemIds?: string[],
    wrongItemDetails?: Record<string, { reason: string; note?: string }>,
  ) => {
    if (!activeSession?.id) return;
    setBusy(true);
    setError('');
    try {
      onUpdateSession(await returnToStockApi(activeSession.id, reason, text || undefined, wrongItems, wrongItemIds, wrongItemDetails));
      setForm('normal');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งกลับ Stock ไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  /** D78: staff changes item and sends back to stock. */
  const handleChangeItem = async (
    oldItemId: string,
    newSkuId: string,
    reason: string,
    note?: string,
  ) => {
    if (!changingItemSession || !changingItemSession.id) return;
    setError('');
    const updated = await changeSessionItemApi(
      changingItemSession.id,
      oldItemId,
      newSkuId,
      reason,
      note,
    );
    onUpdateSession(updated);
    setChangingItemSession(null);
  };

  // D207: the selection is saved once typing pauses, one save at a time, newest value wins (see latestSaves)
  const [selectionSaves] = useState(() => createLatestSaves(SELECTION_SAVE_DELAY_MS));
  const flushSelectionSave = (sessionId: string | undefined) =>
    sessionId ? selectionSaves.flush(sessionId) : Promise.resolve();
  // a page closed, reloaded or put in the background right after typing still saves the last keys
  useEffect(() => {
    const sendAll = () => selectionSaves.sendAll();
    const onHide = () => document.visibilityState === 'hidden' && sendAll();
    window.addEventListener('pagehide', sendAll);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', sendAll);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [selectionSaves]);

  const handleUpdateSelection = (selection: Selection) => {
    if (!activeSession) return;
    onUpdateSession({ ...activeSession, selection });
    const sessionId = activeSession.id;
    if (!sessionId) return;
    const phone = activeSession.phone;
    selectionSaves.edit(sessionId, () => updateSelectionApi(sessionId, selection, phone), onUpdateSession);
  };

  const handleUpdatePhone = async (cleanPhone: string, isValid: boolean) => {
    if (!activeSession) return;
    setPhoneDrafts((prev) => ({ ...prev, [activeSession.reference]: cleanPhone }));
    setPhoneAttempted((prev) => ({ ...prev, [activeSession.reference]: false }));
    onUpdateSession({ ...activeSession, phone: cleanPhone });
    if (activeSession.id && isValid) {
      try {
        const updated = await updateSelectionApi(
          activeSession.id,
          activeSession.selection,
          cleanPhone,
        );
        onUpdateSession(updated);
      } catch {
        // Ignored until submit
      }
    }
  };

  const pendingStockSessions = branchSessions.filter(
    (s) =>
      !s.outcome &&
      Boolean(s.stockPendingReview) &&
      (user.roles.includes('ADMIN') ||
        user.roles.includes('MANAGER') ||
        s.staffId === user.staffId),
  );

  return (
    <div className="staff-workspace" data-mobile-detail={activeSession ? 'true' : 'false'}>
      <div className="workspace-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <UserIcon size={24} color="#0abab5" />
          <div>
            <h2 style={{ margin: 0 }}>พื้นที่บริการหน้าร้าน</h2>
            <p className="muted" style={{ margin: 0 }}>
              {allBranches ? 'ทุกสาขา' : `สาขา ${user.branch}`}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {hearsPrintAlert && <VoiceToggle on={printVoice.on} onToggle={printVoice.toggle} />}
          <Button
            onClick={() => {
              setActiveSessionRef(null);
              setForm('normal');
            }}
            disabled={busy}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={16} />
              รับลูกค้าใหม่
            </span>
          </Button>
        </div>
      </div>

      {error && (
        <div style={{ marginBottom: '1rem' }}>
          <Notice error>{error}</Notice>
        </div>
      )}

      {pendingStockSessions.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '1.25rem' }}>
          {pendingStockSessions.map((ps) => (
            <Notice key={ps.reference} error>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <span>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <AlertTriangle size={16} color="#dc2626" />
                    ฝ่ายคลัง (Stock) แจ้งเตือน:
                  </strong>{' '}
                  {ps.queueNo != null ? (
                    <>
                      <strong>{ps.queue}</strong>
                    </>
                  ) : (
                    <>
                      <strong>{formatDisplayPhone(ps.phone) || ps.reference}</strong>
                    </>
                  )}{' '}
                  ({itemsText(ps.selection.items) || 'สินค้า'}) —{' '}
                  มีสินค้าไม่พบ/หมด ({ps.stockPendingReview?.missingItems.join(', ')})
                </span>
                <Button
                  size="sm"
                  onClick={() => {
                    setActiveSessionRef(ps.reference);
                    setForm('normal');
                  }}
                >
                  เปิดดูและถามลูกค้า
                </Button>
              </div>
            </Notice>
          ))}
        </div>
      )}

      <div className="staff-layout">
        <div className="staff-sessions-sidebar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
            <ClipboardList size={18} color="#0abab5" />
            <h3 style={{ margin: 0 }}>Session หน้าร้าน ({branchSessions.length})</h3>
          </div>
          <div className="queue-card-list">
            {branchSessions.map((s) => {
              // D140: an order FileMaker refused / cancelled the held bill of stands out in the list, not only in its summary
              const fmpTag = s.stockPendingReview ? null : fmpAlert(s.fmp);
              return (
              <div
                key={s.reference}
                className={`queue-card ${activeSessionRef === s.reference ? 'selected' : ''} ${fmpTag ? 'fmp-alert' : ''}`}
                onClick={() => {
                  setActiveSessionRef(s.reference);
                  setForm('normal');
                }}
              >
                <div className="card-top">
                  <span className="card-ref">
                    {s.queueNo != null ? `${s.queue}` : `${formatDisplayPhone(s.phone) || s.reference}`}
                  </span>
                  {s.stockPendingReview ? (
                    <span
                      className="status-tag status-outcome"
                      style={{
                        background: '#fef2f2',
                        color: '#b91c1c',
                        border: '1px solid #fecaca',
                      }}
                    >
                      <AlertTriangle size={12} strokeWidth={1.75} />
                      <span>สินค้าไม่ครบ</span>
                    </span>
                  ) : fmpTag ? (
                    <span className="status-tag status-fmp-alert" title={fmpStatusText(s.fmp)?.text}>
                      <AlertTriangle size={12} strokeWidth={1.75} />
                      <span>{fmpTag}</span>
                    </span>
                  ) : (
                    <span
                      className={`status-tag ${s.outcome ? 'status-outcome' : `status-${s.state.toLowerCase()}`}`}
                    >
                      <span className="only-desktop">{s.outcome ?? s.state}</span>
                      <span className="only-mobile">{stateLabel(s)}</span>
                    </span>
                  )}
                </div>
                <div className="card-product">
                  {itemsText(s.selection.items) || 'ยังไม่ระบุสินค้า'}
                </div>
                <div className="card-meta">
                  <span>ผู้ดูแล: {s.staffId}</span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    {s.queueNo != null && <span>{formatDisplayPhone(s.phone) || 'ยังไม่มีเบอร์'}</span>}
                    {(() => {
                      const discount = discountTypeLabel(
                        s.discountType ?? s.selection?.discountType,
                      );
                      return discount ? (
                        <span
                          style={{
                            color: 'var(--primary-dark, var(--text-primary))',
                            fontWeight: 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          <Tag size={12} strokeWidth={1.6} />
                          {discount}
                        </span>
                      ) : null;
                    })()}
                    {(() => {
                      const badge = receiptTypeBadgeLabel(
                        s.receiptType ?? s.selection?.receiptType,
                        s.taxInvoice ?? s.selection?.taxInvoice,
                      );
                      return badge ? (
                        <span
                          style={{
                            color: 'var(--color-info)',
                            fontWeight: 500,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <ReceiptText size={13} strokeWidth={1.6} />
                          {badge}
                        </span>
                      ) : null;
                    })()}
                    {(s.vatRefund ?? s.selection?.vatRefund) && (
                      <span
                        style={{
                          color: 'var(--color-warning)',
                          fontWeight: 500,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <Plane size={13} strokeWidth={1.6} />
                        VAT
                      </span>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        <div className="staff-main-panel">
          {!activeSession ? (
            <div className="content-grid">
              <Panel
                title="รับลูกค้าใหม่"
                eyebrow="ลงทะเบียนลูกค้าหน้าร้าน"
              >
                <WalkInForm busy={busy} onSubmit={startNewWalkIn} />
              </Panel>
            </div>
          ) : (
            <>
              <section className="session-strip">
                <div className="session-strip-main">
                  <div className="session-strip-top-row">
                    <button
                      type="button"
                      className="mobile-back-to-queue-btn"
                      onClick={() => setActiveSessionRef(null)}
                    >
                      <ArrowLeft size={14} /> ลูกค้าวันนี้ ({branchSessions.length})
                    </button>
                    <span className={`state-pill only-mobile ${finished ? 'terminal' : ''}`}>
                      {stateLabel(activeSession)}
                    </span>
                  </div>
                  {/* <span className="eyebrow">
                    {activeSession.queueNo != null ? 'QUEUE' : 'CUSTOMER'} · {activeSession.branchName}
                  </span> */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', width: '100%' }}>
                    <h2 className="queue-title" style={{ margin: 0 }}>
                      {activeSession.queueNo != null
                        ? `${activeSession.queue}`
                        : `${formatDisplayPhone(activeSession.phone) || activeSession.reference}`}
                    </h2>
                    {(activeSession.vatRefund ?? activeSession.selection?.vatRefund) && (
                      <span className="only-tablet-mobile" style={{ marginLeft: 'auto' }}>
                        <span
                          className="status-tag"
                          style={{
                            background: 'var(--bg-warning)',
                            color: 'var(--color-warning)',
                            border: '1px solid var(--border-warning)',
                          }}
                        >
                          <Plane size={12} strokeWidth={1.6} />
                          VAT Refund
                        </span>
                      </span>
                    )}
                  </div>
                  {activeSession.rebuyOf && (
                    <span className="status-tag status-found" style={{ marginRight: '8px' }}>
                      ซื้อใหม่ (ใช้คิวเดิม)
                    </span>
                  )}
                  {(() => {
                    const activeReceipt = activeSession.receiptType ?? activeSession.selection?.receiptType;
                    const activeTax = activeSession.taxInvoice ?? activeSession.selection?.taxInvoice;
                    const badge = receiptTypeBadgeLabel(activeReceipt, activeTax);
                    const fullLabel = receiptTypeLabel(activeReceipt, activeTax);
                    return badge && fullLabel ? (
                      <span
                        className="status-tag"
                        style={{
                          background: 'var(--bg-info)',
                          color: 'var(--color-info)',
                          border: '1px solid var(--border-info)',
                          marginRight: '6px',
                        }}
                      >
                        <ReceiptText size={12} strokeWidth={1.6} />
                        {fullLabel}
                      </span>
                    ) : null;
                  })()}
                  {(() => {
                    const discount = discountTypeLabel(
                      activeSession.discountType ?? activeSession.selection?.discountType,
                    );
                    return discount ? (
                      <span
                        className="status-tag"
                        style={{
                          background: 'var(--primary-subtle)',
                          color: 'var(--primary-dark, var(--text-primary))',
                          border: '1px solid var(--border-color)',
                          marginRight: '6px',
                        }}
                      >
                        <Tag size={12} strokeWidth={1.6} />
                        {discount}
                      </span>
                    ) : null;
                  })()}
                  {/* the phone is the title until the order gets its queue number: then it is shown here once */}
                  {activeSession.queueNo != null && (
                    <span className="muted">
                      Customer Phone · {formatDisplayPhone(activeSession.phone) || 'ไม่มีเบอร์โทร'}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  {(activeSession.vatRefund ?? activeSession.selection?.vatRefund) && (
                    <span
                      className="status-tag vat-desktop"
                      style={{
                        background: 'var(--bg-warning)',
                        color: 'var(--color-warning)',
                        border: '1px solid var(--border-warning)',
                      }}
                    >
                      <Plane size={12} strokeWidth={1.6} />
                      VAT Refund
                    </span>
                  )}
                  <span className={`state-pill only-desktop ${finished ? 'terminal' : ''}`}>
                    {activeSession.outcome ?? stateLabel(activeSession)}
                  </span>
                </div>
              </section>

              <ol className="progress" ref={progressContainerRef}>
                {stages.map((label, index) => {
                  const pIndex = progressIndex(activeSession, form === 'review');
                  return (
                    <li
                      key={label}
                      className={
                        index === pIndex
                          ? 'current'
                          : index < pIndex
                            ? 'done'
                            : ''
                      }
                      aria-current={
                        index === pIndex
                          ? 'step'
                          : undefined
                      }
                    >
                      <span>
                        {index < pIndex ? <Check size={14} /> : index + 1}
                      </span>
                      {label}
                    </li>
                  );
                })}
              </ol>

              <div className="content-grid">
                <div>
                  <Panel
                    title={
                      finished
                        ? 'สิ้นสุดการบริการ'
                        : form === 'review'
                          ? 'ตรวจสอบและยืนยันข้อมูลสั่งซื้อ'
                          : form === 'cancel'
                            ? 'ยืนยันการยกเลิกบริการ'
                            : form === 'return'
                              ? 'ส่งสินค้ากลับ Stock (หยิบผิด)'
                              : undefined
                    }
                    eyebrow={!finished && form === 'normal' ? undefined : 'ขั้นตอนปัจจุบัน'}
                  >
                    {finished ? (
                      <>
                        <Notice>
                          {activeSession.outcome ?? 'COMPLETED'} · Session
                          นี้สิ้นสุดแล้ว
                        </Notice>
                        {(activeSession.reason ||
                          activeSession.otherReason) && (
                          <p>
                            สาเหตุ: {activeSession.reason}{' '}
                            {activeSession.otherReason}
                          </p>
                        )}
                        {activeSession.cancelledBy && (
                          <p>ผู้ยกเลิก: {activeSession.cancelledBy}</p>
                        )}
                        <Summary session={activeSession} />
                        {canRebuy(activeSession) && (
                          <div className="rebuy-box">
                            <p>
                              <strong>ลูกค้าต้องการเปลี่ยนสินค้า</strong> — ซื้อใหม่ได้ทันที
                              โดยดึงข้อมูลเดิมมาแก้ไข
                              {activeSession.queueNo != null ? ` และใช้คิว ${activeSession.queue} เดิม` : ''}
                            </p>
                            <Button onClick={handleRebuy} disabled={busy}>
                              {activeSession.queueNo != null ? `ซื้อใหม่ (คิว ${activeSession.queue})` : 'ซื้อใหม่'}
                            </Button>
                          </div>
                        )}
                        {(() => {
                          const backHome = (
                            <Button
                              onClick={() => {
                                setActiveSessionRef(null);
                                setForm('normal');
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <ArrowLeft size={16} />
                                กลับหน้าหลัก / พร้อมรับลูกค้าใหม่
                              </span>
                            </Button>
                          );
                          return canReprint ? (
                            <ReceiptPrint session={activeSession}>{backHome}</ReceiptPrint>
                          ) : (
                            <div style={{ marginTop: '1rem' }}>{backHome}</div>
                          );
                        })()}
                      </>
                    ) : form === 'cancel' ? (
                      <ReasonForm
                        options={cancelReasons}
                        onBack={() => setForm('normal')}
                        label="ยืนยันการยกเลิก"
                        onSubmit={handleCancelCurrent}
                      />
                    ) : form === 'return' ? (
                      <ReturnToStockForm session={activeSession} onBack={() => setForm('normal')} onSubmit={handleReturnToStock} />
                    ) : (
                      <>
                        {activeSession.stockPendingReview && (
                          <div style={{ marginBottom: '1.25rem' }}>
                            <Notice error>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
                                  <AlertTriangle size={18} color="#dc2626" />
                                  ฝ่าย Stock แจ้ง: สินค้าบางรายการไม่พบ / หมด
                                </div>
                                {activeSession.stockPendingReview.stockNote && (
                                  <div>
                                    <strong>หมายเหตุจาก Stock:</strong> <em>"{activeSession.stockPendingReview.stockNote}"</em>
                                  </div>
                                )}
                                <div>
                                  <strong style={{ color: '#991b1b' }}>รายการที่ไม่พบ/หมด:</strong>{' '}
                                  {activeSession.stockPendingReview.missingItems.join(', ')}
                                </div>
                                {activeSession.stockPendingReview.foundItems.length > 0 && (
                                  <div>
                                    <strong style={{ color: '#0d8a72' }}>รายการที่มีพร้อมส่ง:</strong>{' '}
                                    {activeSession.stockPendingReview.foundItems.join(', ')}
                                  </div>
                                )}
                                <p style={{ margin: '4px 0 8px', fontSize: '13px' }}>
                                  กรุณาสอบถามลูกค้าและเลือกดำเนินการตามความประสงค์:
                                </p>
                                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                                    <Button
                                      size="sm"
                                      onClick={() => handleCustomerAcceptPartial(activeSession)}
                                      disabled={busy || activeSession.stockPendingReview.foundItems.length === 0}
                                      title={activeSession.stockPendingReview.foundItems.length === 0 ? 'ไม่มีสินค้าที่พบพร้อมจัดส่ง' : undefined}
                                    >
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <Check size={14} /> 1. ยืนยันซื้อเฉพาะที่เหลือ
                                        {activeSession.stockPendingReview.foundItems.length === 0 && (
                                          <span style={{ fontSize: '11px', opacity: 0.8 }}>(ไม่มีสินค้าพร้อมส่ง)</span>
                                        )}
                                      </span>
                                    </Button>
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => handleCustomerChangeItems(activeSession)}
                                    disabled={busy}
                                  >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <Plus size={14} /> 2. เพิ่ม/เปลี่ยนสินค้าอื่น
                                    </span>
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => setForm('cancel')}
                                    disabled={busy}
                                  >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <X size={14} /> 3. ลูกค้ายกเลิกทั้งหมด
                                    </span>
                                  </Button>
                                </div>
                              </div>
                            </Notice>
                          </div>
                        )}

                        {(activeSession.state === 'PRODUCT_SELECTION' ||
                          ['WALK_IN', 'DEMO', 'DECISION'].includes(activeSession.state)) &&
                          (form === 'review' ? (
                            <>
                              <div
                                style={{
                                  marginBottom: '1rem',
                                  padding: '1rem',
                                  background: '#f8fafc',
                                  borderRadius: '8px',
                                  border: '1px solid #e2e8f0',
                                }}
                              >
                                <label style={{ display: 'block', fontWeight: 600, fontSize: '14px', marginBottom: '6px' }}>
                                  เบอร์โทรศัพท์ลูกค้า
                                </label>
                                <div style={{ maxWidth: '360px', marginTop: '6px' }}>
                                  <PhoneInput
                                    key={activeSession.reference}
                                    value={currentPhone}
                                    onChange={(newPhone, valid) => handleUpdatePhone(newPhone, valid)}
                                  />
                                </div>
                                {currentPhone && !phoneIsValid(currentPhone) && (
                                  <p className="field-error" style={{ margin: '4px 0 0 0', fontSize: '13px' }}>
                                    กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง (เบอร์ไทยไม่ต้องใส่ 0 นำหน้า หรือเลือกประเทศสำหรับเบอร์ต่างประเทศ)
                                  </p>
                                )}
                              </div>
                              <Summary session={activeSession} />
                              <div className="actions">
                                <Button
                                  variant="secondary"
                                  onClick={() => setForm('normal')}
                                >
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    <ArrowLeft size={16} /> กลับไปแก้ไข
                                  </span>
                                </Button>
                                <Button onClick={handleConfirm} disabled={!phoneIsValid(currentPhone)}>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    <Check size={16} /> ยืนยันการสั่งซื้อ
                                  </span>
                                </Button>
                              </div>
                            </>
                          ) : (
                            <SelectionEditor
                              value={activeSession.selection}
                              onChange={handleUpdateSelection}
                              onReview={() => setForm('review')}
                            />
                          ))}

                        {['STOCK_REQUESTED', 'SEARCHING', 'FOUND'].includes(
                          activeSession.state,
                        ) && (
                          <>
                            <Notice>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <Package size={16} />
                                คำขออยู่ในกระบวนการของฝ่าย Stock
                              </span>
                            </Notice>
                            <p className="muted">
                              ฝ่ายคลังกำลังจัดเตรียมสินค้า สามารถสลับไปหน้า
                              "คลังสินค้า" เพื่ออัปเดตสถานะได้
                            </p>
                            <Summary session={activeSession} />
                            {(() => {
                              const changeItem = (
                                <Button
                                  variant="secondary"
                                  onClick={() => setChangingItemSession(activeSession)}
                                >
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                    <RefreshCw size={15} /> เปลี่ยนสินค้า (รุ่น/สี/ความจุ)
                                  </span>
                                </Button>
                              );
                              return canReprint ? (
                                <ReceiptPrint session={activeSession}>{changeItem}</ReceiptPrint>
                              ) : (
                                <div style={{ marginTop: '16px' }}>{changeItem}</div>
                              );
                            })()}
                          </>
                        )}

                        {[
                          'SENT_TO_CASHIER',
                          'CASHIER_RECEIVED',
                          'CASHIER_SCAN',
                          'BILL_OPENED',
                        ].includes(activeSession.state) && (
                          <>
                            <Notice>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <CreditCard size={16} />
                                {activeSession.state === 'BILL_OPENED'
                                  ? `เปิดบิลใน U•POS แล้ว${activeSession.posBillNo ? ` (บิล ${activeSession.posBillNo})` : ''} รอชำระเงิน`
                                  : 'ส่งของถึงแคชเชียร์แล้ว รอเปิดบิลใน U•POS'}
                              </span>
                            </Notice>
                            <p className="muted">
                              แคชเชียร์ทำรายการใน U•POS ระบบอัปเดตสถานะให้เอง ถ้าแคชเชียร์แจ้งว่าหยิบผิด/ชำรุด กด "ส่งกลับ Stock"
                            </p>
                            <Summary session={activeSession} />
                            {(() => {
                              // D105: the cashier works in U•POS and tells the staff; the staff sends the order back
                              const sendBack =
                                activeSession.state !== 'BILL_OPENED' ? (
                                  <Button variant="secondary" onClick={() => setForm('return')}>
                                    ส่งกลับ Stock (หยิบผิด)
                                  </Button>
                                ) : null;
                              if (canReprint) return <ReceiptPrint session={activeSession}>{sendBack}</ReceiptPrint>;
                              return sendBack && <div style={{ marginTop: '16px' }}>{sendBack}</div>;
                            })()}
                          </>
                        )}

                        {!finished &&
                          form !== 'review' && (
                            <div className="cancel-action" style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e2ebe6' }}>
                              <Button
                                variant="danger"
                                onClick={() => setForm('cancel')}
                              >
                                ยกเลิกคำขอบริการ
                              </Button>
                            </div>
                          )}
                      </>
                    )}
                  </Panel>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {changingItemSession && (
        <ChangeItemModal
          session={changingItemSession}
          isOpen={Boolean(changingItemSession)}
          onClose={() => setChangingItemSession(null)}
          onSubmit={handleChangeItem}
        />
      )}
      {printSession &&
        createPortal(
          <ReceiptSheet session={printSession} printedAt={nowText()} />,
          document.body,
        )}
    </div>
  );
}
