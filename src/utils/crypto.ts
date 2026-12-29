import * as Crypto from 'expo-crypto';
import { MedicalCertificate } from '../types/models';

export async function sha256Hex(input: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, input);
}

export function generateSalt(): string {
  return Crypto.randomUUID();
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const computed = await hashPassword(password, salt);
  return computed === expectedHash;
}

export function buildCertificateSealPayload(
  cert: Pick<
    MedicalCertificate,
    | 'verificationCode'
    | 'studentName'
    | 'diagnosis'
    | 'excusedDates'
    | 'validUntil'
    | 'approverName'
    | 'issuedAt'
  >
): string {
  return [
    (cert.verificationCode || '').trim().toUpperCase(),
    (cert.studentName || '').trim(),
    (cert.diagnosis || '').trim(),
    (cert.excusedDates || '').trim(),
    (cert.validUntil || '').trim(),
    (cert.approverName || '').trim(),
    (cert.issuedAt || '').trim(),
  ].join('|');
}

export async function computeCertificateSeal(
  cert: Pick<
    MedicalCertificate,
    | 'verificationCode'
    | 'studentName'
    | 'diagnosis'
    | 'excusedDates'
    | 'validUntil'
    | 'approverName'
    | 'issuedAt'
  >
): Promise<string> {
  return sha256Hex(buildCertificateSealPayload(cert));
}

export async function verifyCertificateSeal(cert: MedicalCertificate): Promise<boolean> {
  if (!cert.integrityHash) return false;
  const expected = await computeCertificateSeal(cert);
  return expected.toLowerCase() === cert.integrityHash.toLowerCase();
}
