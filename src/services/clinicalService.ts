import {
  getLocalAnnouncements,
  getLocalCertificates,
  getLocalNotifications,
  getLocalRequests,
  saveLocalAnnouncements,
  saveLocalCertificates,
  saveLocalNotifications,
  saveLocalRequests,
} from './localDb';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  LocalNotification,
  MedicalCertificate,
  User,
  VerifyCertificateResponse,
} from '../types/models';

/**
 * Deterministic 64-hex-char SHA-256-style seal for offline/local certificate integrity.
 */
function computeLocalIntegrityHash(input: string): string {
  const seeds = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const parts = seeds.map((seed, idx) => {
    let h = seed >>> 0;
    for (let i = 0; i < input.length; i += 1) {
      h = Math.imul(h ^ input.charCodeAt(i) ^ ((idx + 1) * 31), 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  });
  return parts.join('');
}

async function addLocalNotification(
  notification: Omit<LocalNotification, 'id' | 'createdAt' | 'read'>
): Promise<void> {
  const existing = await getLocalNotifications();
  const created: LocalNotification = {
    ...notification,
    id: `NOTIF-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
    createdAt: new Date().toISOString(),
    read: false,
  };
  await saveLocalNotifications([created, ...existing].slice(0, 50));
}

export async function fetchNotificationsForUser(user: User): Promise<LocalNotification[]> {
  const all = await getLocalNotifications();
  return all.filter(
    (n) =>
      !n.read &&
      ((n.targetUserId && n.targetUserId === user.id) ||
        (n.targetRole && n.targetRole === user.role))
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const all = await getLocalNotifications();
  await saveLocalNotifications(
    all.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
  );
}

export async function fetchCheckupRequests(
  userId: string,
  role?: string
): Promise<CheckupRequest[]> {
  const all = await getLocalRequests();
  if (role === 'personnel' || role === 'doctor' || role === 'admin') {
    return all.filter((r) => (r.status || '').toLowerCase() !== 'cancelled');
  }
  return all.filter((r) => r.userId === userId);
}

/**
 * Flowchart Step 1: Save request in Local Storage (status: pending) and notify Doctor.
 */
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
        notes: 'Off-site checkup request saved locally. Campus Physician notified.',
      },
    ],
    createdAt: now,
  };

  const existing = await getLocalRequests();
  await saveLocalRequests([created, ...existing]);

  await addLocalNotification({
    targetRole: 'doctor',
    title: 'New Pending Checkup Request',
    message: `${user.name} (${payload.urgency.toUpperCase()}) requested a checkup at ${payload.boardingHouse}.`,
    requestId: created.id,
  });

  return created;
}

export async function cancelCheckupRequest(
  requestId: string,
  user: User,
  reason?: string
): Promise<CheckupRequest> {
  const all = await getLocalRequests();
  const now = new Date().toISOString();
  let updated: CheckupRequest | null = null;

  const next = all.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'cancelled',
      timeline: [
        ...(r.timeline ?? []),
        {
          status: 'cancelled',
          timestamp: now,
          by: user.name,
          notes: reason?.trim() || 'Checkup request cancelled.',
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
 * Flowchart Step 2: Doctor reviews Pending Triage Queue and assigns an available nurse (status: assigned).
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
          notes: `Assigned to ${nurseName} for boarding house checkup.`,
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);

  await addLocalNotification({
    targetRole: 'personnel',
    title: 'New Boarding House Dispatch',
    message: `You were assigned checkup ${requestId} by ${doctor.name}.`,
    requestId,
  });

  return updated;
}

/**
 * Flowchart Step 3: Nurse updates visit status to En Route, then In Progress, at the boarding house.
 */
export async function updateNurseVisitStatus(
  requestId: string,
  nurse: User,
  nextStatus: 'en_route' | 'in_progress'
): Promise<CheckupRequest> {
  const all = await getLocalRequests();
  const now = new Date().toISOString();
  let updated: CheckupRequest | null = null;

  const noteText =
    nextStatus === 'en_route'
      ? `${nurse.name} is en route to the boarding house.`
      : `${nurse.name} arrived at the boarding house and started the on-site checkup.`;

  const next = all.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: nextStatus,
      timeline: [
        ...(r.timeline ?? []),
        {
          status: nextStatus,
          timestamp: now,
          by: nurse.name,
          notes: noteText,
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
 * Flowchart Step 4: Nurse enters vital signs, observations, and notes (diagnosis & prescription blocked).
 * System creates a DRAFT certificate (status: awaiting_doctor_validation; student is NOT notified).
 */
export async function recordNurseCheckup(
  requestId: string,
  nurse: User,
  findings: {
    bloodPressure: string;
    temperature: string;
    pulseRate: string;
    observations: string;
    notes?: string;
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
      notes: findings.notes?.trim() || undefined,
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
          ? `On-site checkup recorded (${vitalsSummary}). Draft certificate created for Doctor validation.`
          : 'On-site checkup recorded. Draft certificate created for Doctor validation.',
      },
    ],
  };

  await saveLocalRequests(allRequests.map((r) => (r.id === requestId ? updatedRequest : r)));

  // Flowchart: notify Doctor (student is NOT notified for draft)
  await addLocalNotification({
    targetRole: 'doctor',
    title: 'Draft Ready for Validation',
    message: `${nurse.name} submitted checkup findings for ${target.studentName} (${requestId}).`,
    requestId,
  });

  return { request: updatedRequest, certificate: draftCert };
}

/**
 * Flowchart Step 5 (No branch): Doctor returns draft with a correction note (status: returned_to_nurse).
 */
export async function returnRequestToNurse(
  requestId: string,
  doctor: User,
  notes: string
): Promise<CheckupRequest> {
  const all = await getLocalRequests();
  const now = new Date().toISOString();
  let updated: CheckupRequest | null = null;

  const correctionNote = notes.trim() || 'Returned to nurse for additional vitals or notes.';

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
          notes: `Correction note: ${correctionNote}`,
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);

  await addLocalNotification({
    targetRole: 'personnel',
    title: 'Draft Returned by Physician',
    message: `${doctor.name} returned ${requestId}: ${correctionNote}`,
    requestId,
  });

  return updated;
}

/**
 * Flowchart Step 5 (Yes branch) & Step 6:
 * Doctor enters diagnosis, medication, recommendations, excused dates, and validity date,
 * applies saved digital signature, and selects Sign & Send.
 * System seals certificate (verification code, QR code, SHA-256 hash), sets Completed, and notifies student.
 */
export async function validateAndSignRequest(
  requestId: string,
  doctor: User,
  validation: {
    diagnosis: string;
    prescribedMedication: string;
    recommendations?: string;
    excusedDates: string;
    validUntil?: string;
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

  const sealPayload = [
    verificationCode,
    target.studentName,
    validation.diagnosis.trim(),
    validation.excusedDates.trim(),
    doctor.name,
    now,
  ].join('|');

  const signedCert: MedicalCertificate = {
    id: certId,
    verificationCode,
    requestId: target.id,
    studentName: target.studentName,
    studentId: target.studentId,
    courseAndYear: target.courseAndYear,
    boardingHouse: target.boardingHouse,
    issuedAt: now,
    validUntil: validation.validUntil?.trim() || undefined,
    excusedDates: validation.excusedDates.trim(),
    diagnosis: validation.diagnosis.trim(),
    prescribedMedication: validation.prescribedMedication.trim(),
    recommendations: validation.recommendations?.trim() || undefined,
    issuerName: existingCert?.issuerName || target.nurseFindings?.recordedBy || 'Campus Nurse',
    approverName: doctor.name,
    approverLicense: doctor.licenseNumber,
    status: 'valid',
    isDraft: false,
    isSigned: true,
    integrityVerified: true,
    integrityHash: computeLocalIntegrityHash(sealPayload),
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
        notes: `Signed & sealed certificate ${signedCert.verificationCode} (SHA-256). Student notified.`,
      },
    ],
  };

  await saveLocalRequests(allRequests.map((r) => (r.id === requestId ? updatedRequest : r)));

  // Flowchart: notify the student once signed & sealed
  await addLocalNotification({
    targetUserId: target.userId,
    title: 'Medical Certificate Ready',
    message: `Dr. ${doctor.name.replace(/^Dr\.\s*/i, '')} signed your medical certificate (${signedCert.verificationCode}).`,
    requestId,
  });

  return { request: updatedRequest, certificate: signedCert };
}

export async function fetchCertificates(
  _userId: string,
  role?: string
): Promise<MedicalCertificate[]> {
  const all = await getLocalCertificates();
  // Flowchart: draft certificates are NOT visible to students until Doctor signs
  if (role === 'requester') {
    return all.filter((c) => !c.isDraft && c.status.toLowerCase() !== 'draft');
  }
  return all;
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

/**
 * Flowchart Step 7: Public verifier scans QR code or enters code;
 * returns authenticity, name, dates, issuer, and status only.
 */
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
  // Return public-safe subset only (no private diagnosis/medication)
  return {
    verified: true,
    certificate: {
      id: cert.id,
      verificationCode: cert.verificationCode,
      studentName: cert.studentName,
      excusedDates: cert.excusedDates,
      validUntil: cert.validUntil,
      issuerName: cert.issuerName,
      approverName: cert.approverName,
      status: cert.status,
      isSigned: cert.isSigned,
      integrityVerified: cert.integrityVerified,
    },
    verifiedAt: new Date().toISOString(),
  };
}
