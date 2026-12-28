import { apiRequest } from './api';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  MedicalCertificate,
  VerifyCertificateResponse,
} from '../types/models';

export async function fetchCheckupRequests(): Promise<CheckupRequest[]> {
  const res = await apiRequest<CheckupRequest[] | { requests: CheckupRequest[] }>(
    '/api/requests',
    { method: 'GET', authenticated: true }
  );
  return Array.isArray(res) ? res : res.requests ?? [];
}

export async function createCheckupRequest(
  payload: CreateCheckupPayload
): Promise<CheckupRequest> {
  const res = await apiRequest<CheckupRequest | { request: CheckupRequest }>(
    '/api/requests',
    {
      method: 'POST',
      body: payload,
      authenticated: true,
    }
  );
  return 'request' in res ? res.request : res;
}

export async function fetchCertificates(): Promise<MedicalCertificate[]> {
  const res = await apiRequest<MedicalCertificate[] | { certificates: MedicalCertificate[] }>(
    '/api/certificates',
    { method: 'GET', authenticated: true }
  );
  return Array.isArray(res) ? res : res.certificates ?? [];
}

export async function fetchCertificateById(certId: string): Promise<MedicalCertificate> {
  const res = await apiRequest<MedicalCertificate | { certificate: MedicalCertificate }>(
    `/api/certificates/${encodeURIComponent(certId)}`,
    { method: 'GET', authenticated: true }
  );
  return 'certificate' in res ? res.certificate : res;
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  const res = await apiRequest<Announcement[] | { announcements: Announcement[] }>(
    '/api/announcements',
    { method: 'GET', authenticated: false }
  );
  return Array.isArray(res) ? res : res.announcements ?? [];
}

export async function verifyCertificatePublic(
  code: string
): Promise<VerifyCertificateResponse> {
  return apiRequest<VerifyCertificateResponse>(
    `/api/verify-certificate/${encodeURIComponent(code.trim().toUpperCase())}`,
    { method: 'GET', authenticated: false }
  );
}
