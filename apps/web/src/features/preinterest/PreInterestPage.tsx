import { useCallback, useEffect, useState } from 'react';
import { Button, Notice, Panel } from '../../components/ui';
import {
  listPreInterestsApi,
  preInterestStatusText,
  setPreInterestStatusApi,
  type PreInterest,
  type PreInterestStatus,
} from './api';

const filters: (PreInterestStatus | '')[] = ['WAITING', 'CONTACTED', 'CLOSED', ''];

/** D224: the customers waiting for a product: STAFF see their branch, ADMIN/MANAGER all. Status is changed by hand. */
export function PreInterestPage() {
  const [status, setStatus] = useState<PreInterestStatus | ''>('WAITING');
  const [rows, setRows] = useState<PreInterest[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    setError('');
    listPreInterestsApi(status || undefined)
      .then(setRows)
      .catch((e: unknown) => {
        setRows(null);
        setError(e instanceof Error ? e.message : 'โหลดรายการไม่สำเร็จ');
      });
  }, [status]);

  useEffect(load, [load]);

  const change = async (row: PreInterest, next: PreInterestStatus) => {
    setBusyId(row.id);
    try {
      await setPreInterestStatusApi(row.id, next);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เปลี่ยนสถานะไม่สำเร็จ');
    } finally {
      setBusyId('');
    }
  };

  return (
    <Panel title="ลูกค้ารอสินค้า (Pre-interested)">
      <div className="actions">
        {filters.map((f) => (
          <Button key={f || 'all'} variant={status === f ? 'primary' : 'secondary'} onClick={() => setStatus(f)}>
            {f ? preInterestStatusText[f] : 'ทั้งหมด'}
          </Button>
        ))}
      </div>
      {error && <Notice>{error}</Notice>}
      {rows && rows.length === 0 && <p>ไม่มีรายการ</p>}
      {rows && rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>วันที่</th>
              <th>สาขา</th>
              <th>ลูกค้า</th>
              <th>ติดต่อ</th>
              <th>สินค้าที่รอ</th>
              <th>สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.createdAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</td>
                <td>{r.branchCode}</td>
                <td>
                  {r.firstName} {r.lastName}
                  {r.note ? <small> · {r.note}</small> : null}
                </td>
                <td>
                  {r.phone}
                  {r.email ? <small> · {r.email}</small> : null}
                </td>
                <td>{r.items.map((i) => i.name).join(', ')}</td>
                <td>
                  <select
                    value={r.status}
                    disabled={busyId === r.id}
                    onChange={(e) => void change(r, e.target.value as PreInterestStatus)}
                    aria-label="สถานะ"
                  >
                    {(Object.keys(preInterestStatusText) as PreInterestStatus[]).map((s) => (
                      <option key={s} value={s}>
                        {preInterestStatusText[s]}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
