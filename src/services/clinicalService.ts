import {
  getLocalAnnouncements,
  getLocalCertificates,
  getLocalRequests,
  saveLocalAnnouncements,
  saveLocalCertificates,
  saveLocalRequests,
} from './localDb';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  MedicalCertificate,
  User,
  VerifyCertificateResponse,
} from '../types/models';

export async function fetchCheckupRequests(
  userId: string,
  role?: string
): Promise<CheckupRequest[]> {
  const all = await getLocalRequests();
  if (role === 'personnel' || role === 'doctor' || role === 'admin') {
    return all;
  }
  return all.filter((r) => r.userId === userId);
}

export async function createCheckupRequest(
  user: User,
  payload: CreateCheckupPayload
): Promise<CheckupRequest> {
  const now = new Date().toISOString();
  const created: CheckupRequest = {
    id: `REQ-${Date.now().toString().slice(-6)}`,
    userId: user.id,
    studentName: user.name,
    studentId: user.studentId ?? 'N/A',
    courseAndYear: user.courseAndYear ?? '',
    boardingHouse: payload.boardingHouse,
    address: payload.address,
    landmark: payload.landmark,
    phone: payload.phone,
    urgency: payload.urgency,
    symptoms: payload.symptoms,
    symptomDetails: payload.symptomDetails,
    temperature: payload.temperature,
    canWalk: payload.canWalk,
    hasCompanion: payload.hasCompanion,
    preferredTime: payload.preferredTime,
    status: 'pending',
    timeline: [
      {
        status: 'pending',
        timestamp: now,
        by: user.name,
        notes: 'Off-site checkup request submitted.',
      },
    ],
    createdAt: now,
  };

  const existing = await getLocalRequests();
  await saveLocalRequests([created, ...existing]);
  return created;
}

/**
 * Step 2 of Manuscript Flow: Doctor reviews pending request and assigns it to a Nurse.
 */
export async function assignRequestToNurse(
  requestId: string,
  doctor: User,
  nurseName: string
): Promise<CheckupRequest> {
  const all = await getLocalRequests();
  const now = new Date().toISOString();
  let updated: CheckupRequest | null = null;

  const next = all.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'assigned',
      assignedTo: nurseName,
      timeline: [
        ...(r.timeline ?? []),
        {
          status: 'assigned',
          timestamp: now,
          by: doctor.name,
          notes: `Assigned to ${nurseName} for on-site boarding house checkup.`,
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);
  return updated;
}

/**
 * Step 3 of Manuscript Flow: Nurse visits student, records vital signs & observations,
 * and submits a draft medical certificate for Doctor validation.
 */
export async function recordNurseCheckup(
  requestId: string,
  nurse: User,
  findings: {
    bloodPressure: string;
    temperature: string;
    pulseRate: string;
    observations: string;
  }
): Promise<{ request: CheckupRequest; certificate: MedicalCertificate }> {
  const allRequests = await getLocalRequests();
  const target = allRequests.find((r) => r.id === requestId);
  if (!target) throw new Error('Checkup request not found.');

  const now = new Date().toISOString();
  const allCerts = await getLocalCertificates();
  const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
  const existingCert = allCerts.find((c) => c.id === certId);
  const verificationCode =
    existingCert?.verificationCode || `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`;

  const draftCert: MedicalCertificate = {
    id: certId,
    verificationCode,
    requestId: target.id,
    studentName: target.studentName,
    studentId: target.studentId,
    courseAndYear: target.courseAndYear,
    boardingHouse: target.boardingHouse,
    issuerName: nurse.name,
    issuerLicense: nurse.licenseNumber,
    status: 'draft',
    isDraft: true,
    isSigned: false,
    integrityVerified: false,
    recommendations: findings.observations.trim(),
  };

  const nextCerts = existingCert
    ? allCerts.map((c) => (c.id === certId ? draftCert : c))
    : [draftCert, ...allCerts];
  await saveLocalCertificates(nextCerts);

  const vitalsSummary = [
    findings.bloodPressure ? `BP ${findings.bloodPressure}` : '',
    findings.temperature ? `Temp ${findings.temperature}°C` : '',
    findings.pulseRate ? `PR ${findings.pulseRate} bpm` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const updatedRequest: CheckupRequest = {
    ...target,
    status: 'awaiting_doctor_validation',
    certificateId: certId,
    nurseFindings: {
      bloodPressure: findings.bloodPressure.trim(),
      temperature: findings.temperature.trim(),
      pulseRate: findings.pulseRate.trim(),
      observations: findings.observations.trim(),
      recordedBy: nurse.name,
      recordedAt: now,
    },
    timeline: [
      ...(target.timeline ?? []),
      {
        status: 'awaiting_doctor_validation',
        timestamp: now,
        by: nurse.name,
        notes: vitalsSummary
          ? `On-site checkup recorded (${vitalsSummary}). Draft submitted for Doctor validation.`
          : 'On-site checkup recorded. Draft submitted for Doctor validation.',
      },
    ],
  };

  await saveLocalRequests(allRequests.map((r) => (r.id === requestId ? updatedRequest : r)));
  return { request: updatedRequest, certificate: draftCert };
}

/**
 * Step 4 of Manuscript Flow: Doctor validates nurse findings, enters official diagnosis
 * & medication, and digitally signs the medical certificate.
 */
export async function validateAndSignRequest(
  requestId: string,
  doctor: User,
  validation: {
    diagnosis: string;
    prescribedMedication: string;
    excusedDates: string;
  }
): Promise<{ request: CheckupRequest; certificate: MedicalCertificate }> {
  const allRequests = await getLocalRequests();
  const target = allRequests.find((r) => r.id === requestId);
  if (!target) throw new Error('Checkup request not found.');

  const now = new Date().toISOString();
  const allCerts = await getLocalCertificates();
  const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
  const existingCert = allCerts.find((c) => c.id === certId);

  const signedCert: MedicalCertificate = {
    id: certId,
    verificationCode:
      existingCert?.verificationCode || `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`,
    requestId: target.id,
    studentName: target.studentName,
    studentId: target.studentId,
    courseAndYear: target.courseAndYear,
    boardingHouse: target.boardingHouse,
    issuedAt: now,
    excusedDates: validation.excusedDates.trim(),
    diagnosis: validation.diagnosis.trim(),
    prescribedMedication: validation.prescribedMedication.trim(),
    issuerName: existingCert?.issuerName || target.nurseFindings?.recordedBy || 'Campus Nurse',
    approverName: doctor.name,
    approverLicense: doctor.licenseNumber,
    status: 'valid',
    isDraft: false,
    isSigned: true,
    integrityVerified: true,
  };

  const nextCerts = existingCert
    ? allCerts.map((c) => (c.id === certId ? signedCert : c))
    : [signedCert, ...allCerts];
  await saveLocalCertificates(nextCerts);

  const updatedRequest: CheckupRequest = {
    ...target,
    status: 'completed',
    certificateId: certId,
    completedAt: now,
    timeline: [
      ...(target.timeline ?? []),
      {
        status: 'completed',
        timestamp: now,
        by: doctor.name,
        notes: `Findings validated and medical certificate ${signedCert.verificationCode} digitally signed.`,
      },
    ],
  };

  await saveLocalRequests(allRequests.map((r) => (r.id === requestId ? updatedRequest : r)));
  return { request: updatedRequest, certificate: signedCert };
}

/**
 * Optional Doctor rejection path: returns request to Nurse for additional notes/vitals.
 */
export async function returnRequestToNurse(
  requestId: string,
  doctor: User,
  notes: string
): Promise<CheckupRequest> {
  const all = await getLocalRequests();
  const now = new Date().toISOString();
  let updated: CheckupRequest | null = null;

  const next = all.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'returned_to_nurse',
      timeline: [
        ...(r.timeline ?? []),
        {
          status: 'returned_to_nurse',
          timestamp: now,
          by: doctor.name,
          notes: notes.trim() || 'Returned to nurse for additional assessment.',
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);
  return updated;
}

export async function fetchCertificates(_userId: string): Promise<MedicalCertificate[]> {
  return getLocalCertificates();
}

export async function fetchCertificateById(certId: string): Promise<MedicalCertificate> {
  const all = await getLocalCertificates();
  const found = all.find((c) => c.id === certId);
  if (!found) throw new Error('Certificate not found.');
  return found;
}

export async function revokeCertificate(certId: string): Promise<MedicalCertificate> {
  const all = await getLocalCertificates();
  let updated: MedicalCertificate | null = null;
  const next = all.map((c) => {
    if (c.id !== certId) return c;
    updated = { ...c, status: 'revoked', integrityVerified: false };
    return updated;
  });
  if (!updated) throw new Error('Certificate not found.');
  await saveLocalCertificates(next);
  return updated;
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  return getLocalAnnouncements();
}

export async function createAnnouncement(
  title: string,
  message: string,
  priority: Announcement['priority'] = 'info'
): Promise<Announcement> {
  const existing = await getLocalAnnouncements();
  const created: Announcement = {
    id: `ANN-${Date.now().toString().slice(-6)}`,
    title: title.trim(),
    message: message.trim(),
    priority,
    isPinned: true,
    createdAt: new Date().toISOString(),
  };
  await saveLocalAnnouncements([created, ...existing]);
  return created;
}

export async function verifyCertificatePublic(
  code: string
): Promise<VerifyCertificateResponse> {
  const cleanCode = code.trim().toUpperCase();
  const all = await getLocalCertificates();
  const cert = all.find(
    (c) => c.verificationCode.toUpperCase() === cleanCode || c.id.toUpperCase() === cleanCode
  );
  if (!cert) {
    return {
      verified: false,
      message: 'Certificate code not found. Try sample code USTP-VC-98421.',
    };
  }
  if (cert.isDraft || cert.status.toLowerCase() === 'draft') {
    return {
      verified: false,
      message: 'This certificate is still a draft awaiting Campus Physician sign-off.',
    };
  }
  if (cert.status.toLowerCase() === 'revoked') {
    return { verified: false, message: 'This medical certificate has been revoked.' };
  }
  return { verified: true, certificate: cert, verifiedAt: new Date().toISOString() };
}
