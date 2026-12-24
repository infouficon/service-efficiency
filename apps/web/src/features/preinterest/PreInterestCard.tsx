import { useEffect, useState } from 'react';
import { Button, Modal, Notice } from '../../components/ui';
import {
  createPreInterestApi,
  fetchSessionPreInterestApi,
  preInterestStatusText,
  type PreInterest,
} from './api';

/**
 * D224: on an order that ended because the product was missing, STAFF can note the customer's name, phone and e-mail to call
 * them when it is back. Optional: nothing blocks closing the order. Shows nothing when the order is not eligible.
 */
/**
 * D224/D225: the form. `onSaved` after a save; `onClose` for every other way out (skip, X, Esc, backdrop): it is optional, so
 * leaving is the same as skipping and never blocks what comes next.
 */
export function PreInterestFormModal({
  sessionId,
  phone,
  onSaved,
  onClose,
}: {
  sessionId: string;
  phone?: string;
  onSaved: (record: PreInterest) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [tel, setTel] = useState(phone ?? '');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [consent, setConsent] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      onSaved(
        await createPreInterestApi(sessionId, {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: tel.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
          consent,
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ');
      setBusy(false);
    }
  };

  return (
    <Modal title="ลูกค้ารอสินค้า (Pre-interested)" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          ชื่อ
          <input value={firstName} maxLength={100} required onChange={(e) => setFirstName(e.target.value)} />
        </label>
        <label>
          นามสกุล
          <input value={lastName} maxLength={100} required onChange={(e) => setLastName(e.target.value)} />
        </label>
        <label>
          เบอร์โทร
          <input value={tel} inputMode="tel" required onChange={(e) => setTel(e.target.value)} />
        </label>
        <label>
          อีเมล (ไม่บังคับ)
          <input type="email" value={email} maxLength={191} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          หมายเหตุ (ไม่บังคับ)
          <input value={note} maxLength={300} placeholder="เช่น สี ความจุที่ต้องการ" onChange={(e) => setNote(e.target.value)} />
        </label>
        <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>ลูกค้ายินยอมให้ร้านติดต่อกลับเรื่องสินค้านี้ (ใช้ข้อมูลเพื่อการติดต่อนี้เท่านั้น)</span>
        </label>
        {error && <Notice>{error}</Notice>}
        <div className="actions">
          <Button type="submit" disabled={busy || !consent || !firstName.trim() || !lastName.trim() || !tel.trim()}>
            บันทึก
          </Button>
          <Button variant="secondary" onClick={onClose}>
            ข้าม ไม่ขอเก็บข้อมูล
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * D224: on an order that ended because the product was missing, STAFF can note the customer's name, phone and e-mail to call
 * them when it is back. Optional: nothing blocks closing the order. Shows nothing when the order is not eligible.
 */
export function PreInterestCard({ sessionId, phone }: { sessionId: string; phone?: string }) {
  const [state, setState] = useState<{ eligible: boolean; record: PreInterest | null } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchSessionPreInterestApi(sessionId)
      .then((s) => alive && setState(s))
      .catch(() => alive && setState(null));
    return () => {
      alive = false;
    };
  }, [sessionId]);

  if (!state || (!state.eligible && !state.record)) return null;

  return (
    <div className="rebuy-box">
      {state.record ? (
        <p>
          <strong>บันทึกลูกค้ารอสินค้าแล้ว</strong> · {state.record.firstName} {state.record.lastName} ·{' '}
          {preInterestStatusText[state.record.status]}
        </p>
      ) : (
        <>
          <p>
            <strong>ลูกค้าอยากได้เมื่อมีสินค้า?</strong> — จดชื่อ เบอร์ และอีเมล เพื่อติดต่อกลับเมื่อสินค้ามา (ไม่บังคับ)
          </p>
          <Button onClick={() => setOpen(true)}>บันทึกลูกค้ารอสินค้า</Button>
        </>
      )}
      {open && (
        <PreInterestFormModal
          sessionId={sessionId}
          phone={phone}
          onClose={() => setOpen(false)}
          onSaved={(record) => {
            setState({ eligible: true, record });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
