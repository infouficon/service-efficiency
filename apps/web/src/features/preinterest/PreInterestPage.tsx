import { useCallback, useEffect, useMemo, useState } from 'react';
import { Notice, Panel } from '../../components/ui';
import {
  listPreInterestsApi,
  preInterestStatusText,
  setPreInterestStatusApi,
  type PreInterest,
  type PreInterestStatus,
} from './api';
import { countByFilter, filterRows, statusFilters, type StatusFilter } from './flow';

/** D224: the customers waiting for a product: STAFF see their branch, ADMIN/MANAGER all. Status is changed by hand. */
export function PreInterestPage() {
  const [filter, setFilter] = useState<StatusFilter>('WAITING');
  const [rows, setRows] = useState<PreInterest[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    setError('');
    // D227: every row once; the tabs count and filter them here, so the numbers always match the list
    listPreInterestsApi()
      .then(setRows)
      .catch((e: unknown) => {
        setRows(null);
        setError(e instanceof Error ? e.message : 'โหลดรายการไม่สำเร็จ');
      });
  }, []);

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

  const counts = useMemo(() => countByFilter(rows ?? []), [rows]);
  const shown = useMemo(() => filterRows(rows ?? [], filter), [rows, filter]);

  return (
    <Panel title="ลูกค้ารอสินค้า (Pre-interested)">
      <div className="queue-filter-tabs" role="tablist" aria-label="กรองตามสถานะ">
        {statusFilters.map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={`tab-btn ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'ALL' ? 'ทั้งหมด' : preInterestStatusText[f]} ({rows ? counts[f] : 0})
          </button>
        ))}
      </div>
      {error && <Notice>{error}</Notice>}
      {rows && shown.length === 0 && <p>ไม่มีรายการ</p>}
      {rows && shown.length > 0 && (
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
            {shown.map((r) => (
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
