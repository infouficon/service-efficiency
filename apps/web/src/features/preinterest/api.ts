import { api } from '../../services/api';

export type PreInterestStatus = 'WAITING' | 'CONTACTED' | 'CLOSED';

export interface PreInterest {
  id: string;
  sessionId: string;
  sessionReference: string;
  branchId: string;
  branchCode: string;
  branchName: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  note: string | null;
  items: { sku: string; name: string }[];
  status: PreInterestStatus;
  consentAt: string;
  createdAt: string;
  createdBy: string;
  statusBy: string | null;
  statusAt: string | null;
}

export interface PreInterestInput {
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  note?: string;
  consent: boolean;
}

export const preInterestStatusText: Record<PreInterestStatus, string> = {
  WAITING: 'รอติดต่อ',
  CONTACTED: 'ติดต่อแล้ว',
  CLOSED: 'ปิดเรื่อง',
};

export const fetchSessionPreInterestApi = (sessionId: string) =>
  api<{ eligible: boolean; record: PreInterest | null }>(`/sessions/${encodeURIComponent(sessionId)}/pre-interest`);

export const createPreInterestApi = (sessionId: string, input: PreInterestInput) =>
  api<PreInterest>(`/sessions/${encodeURIComponent(sessionId)}/pre-interest`, 'POST', input);

export const listPreInterestsApi = (status?: PreInterestStatus) =>
  api<PreInterest[]>(`/pre-interests${status ? `?status=${status}` : ''}`);

export const setPreInterestStatusApi = (id: string, status: PreInterestStatus) =>
  api<PreInterest>(`/pre-interests/${encodeURIComponent(id)}/status`, 'PATCH', { status });
