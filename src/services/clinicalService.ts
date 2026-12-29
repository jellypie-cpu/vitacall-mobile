import {
  getLocalAnnouncements,
  getLocalCertificates,
  getLocalNotifications,
  getLocalRequests,
  getLocalUsers,
  saveLocalAnnouncements,
  saveLocalCertificates,
  saveLocalNotifications,
  saveLocalRequests,
  saveLocalUsers,
} from './localDb';
import {
  isSupabaseConfigured,
  mapProfileRowToUser,
  ProfileRow,
  requireSupabase,
} from './supabase';
import {
  Announcement,
  CheckupRequest,
  CreateCheckupPayload,
  LocalNotification,
  MedicalCertificate,
  NurseFindings,
  TimelineEntry,
  User,
  VerifyCertificateResponse,
} from '../types/models';
import { computeCertificateSeal, verifyCertificateSeal } from '../utils/crypto';

// --- Supabase row mappers ---

interface RequestRow {
  id: string;
  user_id: string;
  student_name: string;
  student_id: string;
  course_and_year?: string | null;
  boarding_house?: string | null;
  address?: string | null;
  landmark?: string | null;
  phone?: string | null;
  urgency: string;
  symptoms: string[];
  symptom_details?: string | null;
  temperature?: string | null;
  can_walk?: boolean | null;
  has_companion?: boolean | null;
  preferred_time?: string | null;
  status: string;
  assigned_to?: string | null;
  assigned_nurse_id?: string | null;
  nurse_findings?: NurseFindings | null;
  certificate_id?: string | null;
  timeline?: TimelineEntry[] | null;
  created_at: string;
  completed_at?: string | null;
}

interface CertRow {
  id: string;
  user_id: string;
  verification_code: string;
  request_id?: string | null;
  student_name: string;
  student_id?: string | null;
  course_and_year?: string | null;
  boarding_house?: string | null;
  issued_at?: string | null;
  valid_until?: string | null;
  excused_dates?: string | null;
  diagnosis?: string | null;
  prescribed_medication?: string | null;
  recommendations?: string | null;
  issuer_name?: string | null;
  issuer_license?: string | null;
  approver_name?: string | null;
  approver_license?: string | null;
  approver_signature_url?: string | null;
  status: string;
  is_draft: boolean;
  is_signed: boolean;
  integrity_hash?: string | null;
  institution?: string | null;
  clinic_name?: string | null;
}

interface AnnouncementRow {
  id: string;
  title: string;
  message: string;
  priority: string;
  is_pinned?: boolean | null;
  created_at: string;
}

interface NotificationRow {
  id: string;
  target_role?: User['role'] | null;
  target_user_id?: string | null;
  title: string;
  message: string;
  request_id?: string | null;
  action_type?: LocalNotification['actionType'] | null;
  created_at: string;
  read: boolean;
}

function mapRequestRow(row: RequestRow): CheckupRequest {
  return {
    id: row.id,
    userId: row.user_id,
    studentName: row.student_name,
    studentId: row.student_id,
    courseAndYear: row.course_and_year ?? undefined,
    boardingHouse: row.boarding_house ?? undefined,
    address: row.address ?? undefined,
    landmark: row.landmark ?? undefined,
    phone: row.phone ?? undefined,
    urgency: row.urgency,
    symptoms: row.symptoms ?? [],
    symptomDetails: row.symptom_details ?? undefined,
    temperature: row.temperature ?? undefined,
    canWalk: row.can_walk ?? undefined,
    hasCompanion: row.has_companion ?? undefined,
    preferredTime: row.preferred_time ?? undefined,
    status: row.status,
    assignedTo: row.assigned_to ?? null,
    assignedNurseId: row.assigned_nurse_id ?? null,
    nurseFindings: row.nurse_findings ?? undefined,
    certificateId: row.certificate_id ?? null,
    timeline: row.timeline ?? [],
    createdAt: row.created_at,
    completedAt: row.completed_at ?? null,
  };
}

function mapCertRow(row: CertRow): MedicalCertificate {
  return {
    id: row.id,
    userId: row.user_id,
    verificationCode: row.verification_code,
    requestId: row.request_id ?? undefined,
    studentName: row.student_name,
    studentId: row.student_id ?? undefined,
    courseAndYear: row.course_and_year ?? undefined,
    boardingHouse: row.boarding_house ?? undefined,
    issuedAt: row.issued_at ?? undefined,
    validUntil: row.valid_until ?? undefined,
    excusedDates: row.excused_dates ?? undefined,
    diagnosis: row.diagnosis ?? undefined,
    prescribedMedication: row.prescribed_medication ?? undefined,
    recommendations: row.recommendations ?? undefined,
    issuerName: row.issuer_name ?? undefined,
    issuerLicense: row.issuer_license ?? undefined,
    approverName: row.approver_name ?? undefined,
    approverLicense: row.approver_license ?? undefined,
    approverSignatureUri: row.approver_signature_url ?? undefined,
    status: row.status,
    isDraft: row.is_draft,
    isSigned: row.is_signed,
    integrityVerified: Boolean(row.is_signed && row.integrity_hash),
    integrityHash: row.integrity_hash ?? undefined,
    institution: row.institution ?? undefined,
    clinicName: row.clinic_name ?? undefined,
  };
}

function mapAnnouncementRow(row: AnnouncementRow): Announcement {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    priority: row.priority,
    isPinned: row.is_pinned ?? false,
    createdAt: row.created_at,
  };
}

function mapNotificationRow(row: NotificationRow): LocalNotification {
  return {
    id: row.id,
    targetRole: row.target_role ?? undefined,
    targetUserId: row.target_user_id ?? undefined,
    title: row.title,
    message: row.message,
    requestId: row.request_id ?? undefined,
    actionType: row.action_type ?? undefined,
    createdAt: row.created_at,
    read: row.read,
  };
}

async function addLocalNotification(
  notification: Omit<LocalNotification, 'id' | 'createdAt' | 'read'>
): Promise<void> {
  const id = `NOTIF-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;
  const createdAt = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    await client.from('notifications').insert({
      id,
      target_role: notification.targetRole ?? null,
      target_user_id: notification.targetUserId ?? null,
      title: notification.title,
      message: notification.message,
      request_id: notification.requestId ?? null,
      action_type: notification.actionType ?? 'request',
      read: false,
      created_at: createdAt,
    });
    return;
  }

  const existing = await getLocalNotifications();
  const created: LocalNotification = {
    ...notification,
    id,
    createdAt,
    read: false,
  };
  await saveLocalNotifications([created, ...existing].slice(0, 50));
}

export async function fetchNotificationsForUser(user: User): Promise<LocalNotification[]> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('notifications')
      .select('*')
      .eq('read', false)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return [];
    return (data ?? []).map((row) => mapNotificationRow(row as NotificationRow));
  }

  const all = await getLocalNotifications();
  return all.filter(
    (n) =>
      !n.read &&
      ((n.targetUserId && n.targetUserId === user.id) ||
        (n.targetRole && n.targetRole === user.role))
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    await client.from('notifications').update({ read: true }).eq('id', notificationId);
    return;
  }

  const all = await getLocalNotifications();
  await saveLocalNotifications(
    all.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
  );
}

export async function fetchNurseAccounts(): Promise<User[]> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('role', 'personnel')
      .order('name', { ascending: true });

    if (error) return [];
    return (data ?? []).map((row) => mapProfileRowToUser(row as ProfileRow));
  }

  const users = await getLocalUsers();
  return users
    .filter((u) => u.role === 'personnel')
    .map(({ passwordHash: _h, passwordSalt: _s, password: _p, ...safe }) => safe);
}

export async function fetchCheckupRequests(
  userId: string,
  role?: string
): Promise<CheckupRequest[]> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    let query = client
      .from('checkup_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (role === 'doctor' || role === 'admin') {
      query = query.neq('status', 'cancelled');
    } else if (role === 'personnel') {
      query = query.eq('assigned_nurse_id', userId).neq('status', 'cancelled');
    } else {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message || 'Unable to load checkup requests.');
    return (data ?? []).map((row) => mapRequestRow(row as RequestRow));
  }

  const all = await getLocalRequests();
  if (role === 'doctor' || role === 'admin') {
    return all.filter((r) => (r.status || '').toLowerCase() !== 'cancelled');
  }
  if (role === 'personnel') {
    return all.filter(
      (r) =>
        (r.status || '').toLowerCase() !== 'cancelled' &&
        r.assignedNurseId === userId
    );
  }
  return all.filter((r) => r.userId === userId);
}

/**
 * Flowchart Step 1: Save request (status: pending) and notify Doctor.
 */
export async function createCheckupRequest(
  user: User,
  payload: CreateCheckupPayload
): Promise<CheckupRequest> {
  const now = new Date().toISOString();
  const id = `REQ-${Date.now().toString().slice(-6)}`;
  const initialTimeline: TimelineEntry[] = [
    {
      status: 'pending',
      timestamp: now,
      by: user.name,
      notes: 'Off-site checkup request submitted. Campus Physician notified.',
    },
  ];

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('checkup_requests')
      .insert({
        id,
        user_id: user.id,
        student_name: user.name,
        student_id: user.studentId ?? 'N/A',
        course_and_year: user.courseAndYear ?? '',
        boarding_house: payload.boardingHouse,
        address: payload.address,
        landmark: payload.landmark,
        phone: payload.phone,
        urgency: payload.urgency,
        symptoms: payload.symptoms,
        symptom_details: payload.symptomDetails,
        temperature: payload.temperature,
        can_walk: payload.canWalk,
        has_companion: payload.hasCompanion,
        preferred_time: payload.preferredTime,
        status: 'pending',
        timeline: initialTimeline,
        created_at: now,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Unable to submit checkup request.');
    }

    await addLocalNotification({
      targetRole: 'doctor',
      title: 'New Pending Checkup Request',
      message: `${user.name} (${payload.urgency.toUpperCase()}) requested a checkup at ${payload.boardingHouse}.`,
      requestId: id,
    });

    return mapRequestRow(data as RequestRow);
  }

  const created: CheckupRequest = {
    id,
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
    timeline: initialTimeline,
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
  const now = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: current, error: fetchErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (fetchErr || !current) throw new Error('Checkup request not found.');
    const timeline: TimelineEntry[] = [
      ...((current as RequestRow).timeline ?? []),
      {
        status: 'cancelled',
        timestamp: now,
        by: user.name,
        notes: reason?.trim() || 'Checkup request cancelled.',
      },
    ];

    const { data, error } = await client
      .from('checkup_requests')
      .update({ status: 'cancelled', timeline })
      .eq('id', requestId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to cancel request.');
    return mapRequestRow(data as RequestRow);
  }

  const all = await getLocalRequests();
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
  nurse: { id: string; name: string }
): Promise<CheckupRequest> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: current, error: fetchErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (fetchErr || !current) throw new Error('Checkup request not found.');
    const timeline: TimelineEntry[] = [
      ...((current as RequestRow).timeline ?? []),
      {
        status: 'assigned',
        timestamp: now,
        by: doctor.name,
        notes: `Assigned to ${nurse.name} for boarding house checkup.`,
      },
    ];

    const { data, error } = await client
      .from('checkup_requests')
      .update({
        status: 'assigned',
        assigned_to: nurse.name,
        assigned_nurse_id: nurse.id,
        timeline,
      })
      .eq('id', requestId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to assign nurse.');

    await client
      .from('profiles')
      .update({ availability_status: 'dispatched', updated_at: now })
      .eq('id', nurse.id);

    await addLocalNotification({
      targetUserId: nurse.id,
      title: 'New Boarding House Dispatch',
      message: `You were assigned checkup ${requestId} by ${doctor.name}.`,
      requestId,
    });

    return mapRequestRow(data as RequestRow);
  }

  const all = await getLocalRequests();
  let updated: CheckupRequest | null = null;

  const next = all.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'assigned',
      assignedTo: nurse.name,
      assignedNurseId: nurse.id,
      timeline: [
        ...(r.timeline ?? []),
        {
          status: 'assigned',
          timestamp: now,
          by: doctor.name,
          notes: `Assigned to ${nurse.name} for boarding house checkup.`,
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);

  const allUsers = await getLocalUsers();
  await saveLocalUsers(
    allUsers.map((u) =>
      u.id === nurse.id ? { ...u, availabilityStatus: 'dispatched' as const } : u
    )
  );

  await addLocalNotification({
    targetUserId: nurse.id,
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
  const now = new Date().toISOString();
  const noteText =
    nextStatus === 'en_route'
      ? `${nurse.name} is en route to the boarding house.`
      : `${nurse.name} arrived at the boarding house and started the on-site checkup.`;

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: current, error: fetchErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (fetchErr || !current) throw new Error('Checkup request not found.');
    const timeline: TimelineEntry[] = [
      ...((current as RequestRow).timeline ?? []),
      {
        status: nextStatus,
        timestamp: now,
        by: nurse.name,
        notes: noteText,
      },
    ];

    const { data, error } = await client
      .from('checkup_requests')
      .update({ status: nextStatus, timeline })
      .eq('id', requestId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to update visit status.');

    if (nextStatus === 'en_route') {
      await client
        .from('profiles')
        .update({ availability_status: 'dispatched', updated_at: now })
        .eq('id', nurse.id);

      await addLocalNotification({
        targetRole: 'doctor',
        title: 'Nurse Dispatched (En Route)',
        message: `${nurse.name} is now en route for checkup ${requestId}.`,
        requestId,
      });
    }

    return mapRequestRow(data as RequestRow);
  }

  const all = await getLocalRequests();
  let updated: CheckupRequest | null = null;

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

  if (nextStatus === 'en_route') {
    const allUsers = await getLocalUsers();
    await saveLocalUsers(
      allUsers.map((u) =>
        u.id === nurse.id ? { ...u, availabilityStatus: 'dispatched' as const } : u
      )
    );
    await addLocalNotification({
      targetRole: 'doctor',
      title: 'Nurse Dispatched (En Route)',
      message: `${nurse.name} is now en route for checkup ${requestId}.`,
      requestId,
    });
  }

  return updated;
}

/**
 * Flowchart Step 4: Nurse records vitals & observations and submits Draft Certificate
 * for Doctor validation (status: awaiting_doctor_validation). Student does NOT see drafts.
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
  const now = new Date().toISOString();
  const vitalsSummary = [
    findings.bloodPressure ? `BP ${findings.bloodPressure}` : '',
    findings.temperature ? `Temp ${findings.temperature}°C` : '',
    findings.pulseRate ? `PR ${findings.pulseRate} bpm` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const nurseFindings: NurseFindings = {
    bloodPressure: findings.bloodPressure.trim(),
    temperature: findings.temperature.trim(),
    pulseRate: findings.pulseRate.trim(),
    observations: findings.observations.trim(),
    notes: findings.notes?.trim() || undefined,
    recordedBy: nurse.name,
    recordedAt: now,
  };

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: reqData, error: reqErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (reqErr || !reqData) throw new Error('Checkup request not found.');
    const target = mapRequestRow(reqData as RequestRow);

    const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
    let verificationCode = `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`;

    if (target.certificateId) {
      const { data: existingCert } = await client
        .from('medical_certificates')
        .select('verification_code')
        .eq('id', certId)
        .maybeSingle();
      if (existingCert?.verification_code) {
        verificationCode = existingCert.verification_code;
      }
    }

    const { data: certRow, error: certErr } = await client
      .from('medical_certificates')
      .upsert({
        id: certId,
        user_id: target.userId,
        verification_code: verificationCode,
        request_id: target.id,
        student_name: target.studentName,
        student_id: target.studentId,
        course_and_year: target.courseAndYear ?? null,
        boarding_house: target.boardingHouse ?? null,
        issuer_name: nurse.name,
        issuer_license: nurse.licenseNumber ?? null,
        status: 'draft',
        is_draft: true,
        is_signed: false,
      })
      .select('*')
      .single();

    if (certErr || !certRow) {
      throw new Error(certErr?.message || 'Failed to save draft certificate.');
    }

    const timeline: TimelineEntry[] = [
      ...(target.timeline ?? []),
      {
        status: 'awaiting_doctor_validation',
        timestamp: now,
        by: nurse.name,
        notes: vitalsSummary
          ? `On-site checkup recorded (${vitalsSummary}). Draft certificate created for Doctor validation.`
          : 'On-site checkup recorded. Draft certificate created for Doctor validation.',
      },
    ];

    const { data: updatedReqRow, error: updErr } = await client
      .from('checkup_requests')
      .update({
        status: 'awaiting_doctor_validation',
        certificate_id: certId,
        nurse_findings: nurseFindings,
        timeline,
      })
      .eq('id', requestId)
      .select('*')
      .single();

    if (updErr || !updatedReqRow) {
      throw new Error(updErr?.message || 'Failed to submit nurse assessment.');
    }

    await client
      .from('profiles')
      .update({ availability_status: 'available', updated_at: now })
      .eq('id', nurse.id)
      .eq('availability_status', 'dispatched');

    await addLocalNotification({
      targetRole: 'doctor',
      title: 'Draft Ready for Validation',
      message: `${nurse.name} submitted checkup findings for ${target.studentName} (${requestId}).`,
      requestId,
    });

    return {
      request: mapRequestRow(updatedReqRow as RequestRow),
      certificate: mapCertRow(certRow as CertRow),
    };
  }

  const allRequests = await getLocalRequests();
  const target = allRequests.find((r) => r.id === requestId);
  if (!target) throw new Error('Checkup request not found.');

  const allCerts = await getLocalCertificates();
  const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
  const existingCert = allCerts.find((c) => c.id === certId);
  const verificationCode =
    existingCert?.verificationCode || `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`;

  const draftCert: MedicalCertificate = {
    id: certId,
    userId: target.userId,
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

  const updatedRequest: CheckupRequest = {
    ...target,
    status: 'awaiting_doctor_validation',
    certificateId: certId,
    nurseFindings,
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

  const allUsers = await getLocalUsers();
  await saveLocalUsers(
    allUsers.map((u) =>
      u.id === nurse.id && u.availabilityStatus === 'dispatched'
        ? { ...u, availabilityStatus: 'available' as const }
        : u
    )
  );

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
  const now = new Date().toISOString();
  const correctionNote = notes.trim() || 'Returned to nurse for additional vitals or notes.';

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: current, error: fetchErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (fetchErr || !current) throw new Error('Checkup request not found.');
    const curRow = current as RequestRow;
    const timeline: TimelineEntry[] = [
      ...(curRow.timeline ?? []),
      {
        status: 'returned_to_nurse',
        timestamp: now,
        by: doctor.name,
        notes: `Correction note: ${correctionNote}`,
      },
    ];

    const { data, error } = await client
      .from('checkup_requests')
      .update({ status: 'returned_to_nurse', timeline })
      .eq('id', requestId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to return draft to nurse.');

    await addLocalNotification({
      ...(curRow.assigned_nurse_id
        ? { targetUserId: curRow.assigned_nurse_id }
        : { targetRole: 'personnel' }),
      title: 'Draft Returned by Physician',
      message: `${doctor.name} returned ${requestId}: ${correctionNote}`,
      requestId,
    });

    return mapRequestRow(data as RequestRow);
  }

  const all = await getLocalRequests();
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
          notes: `Correction note: ${correctionNote}`,
        },
      ],
    };
    return updated;
  });

  if (!updated) throw new Error('Checkup request not found.');
  await saveLocalRequests(next);

  const assignedNurseId = (updated as CheckupRequest).assignedNurseId;
  await addLocalNotification({
    ...(assignedNurseId ? { targetUserId: assignedNurseId } : { targetRole: 'personnel' }),
    title: 'Draft Returned by Physician',
    message: `${doctor.name} returned ${requestId}: ${correctionNote}`,
    requestId,
  });

  return updated;
}

/**
 * Flowchart Step 5 (Yes branch) & Step 6:
 * Doctor enters diagnosis, medication, recommendations, excused dates, and validity date,
 * seals certificate (SHA-256), sets Completed, and notifies student.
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
  const now = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data: reqData, error: reqErr } = await client
      .from('checkup_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (reqErr || !reqData) throw new Error('Checkup request not found.');
    const target = mapRequestRow(reqData as RequestRow);

    const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
    let existingCert: CertRow | null = null;
    if (target.certificateId) {
      const { data } = await client
        .from('medical_certificates')
        .select('*')
        .eq('id', certId)
        .maybeSingle();
      existingCert = (data as CertRow | null) ?? null;
    }

    const verificationCode =
      existingCert?.verification_code || `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`;

    const signedCertBase: MedicalCertificate = {
      id: certId,
      userId: target.userId,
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
      issuerName: existingCert?.issuer_name || target.nurseFindings?.recordedBy || 'Campus Nurse',
      approverName: doctor.name,
      approverLicense: doctor.licenseNumber,
      approverSignatureUri: doctor.signatureUri,
      status: 'valid',
      isDraft: false,
      isSigned: true,
      integrityVerified: true,
    };

    const integrityHash = await computeCertificateSeal(signedCertBase);

    const { data: savedCert, error: certErr } = await client
      .from('medical_certificates')
      .upsert({
        id: certId,
        user_id: target.userId,
        verification_code: verificationCode,
        request_id: target.id,
        student_name: target.studentName,
        student_id: target.studentId,
        course_and_year: target.courseAndYear ?? null,
        boarding_house: target.boardingHouse ?? null,
        issued_at: now,
        valid_until: validation.validUntil?.trim() || null,
        excused_dates: validation.excusedDates.trim(),
        diagnosis: validation.diagnosis.trim(),
        prescribed_medication: validation.prescribedMedication.trim(),
        recommendations: validation.recommendations?.trim() || null,
        issuer_name: signedCertBase.issuerName ?? 'Campus Nurse',
        approver_name: doctor.name,
        approver_license: doctor.licenseNumber ?? null,
        approver_signature_url: doctor.signatureUri ?? null,
        status: 'valid',
        is_draft: false,
        is_signed: true,
        integrity_hash: integrityHash,
      })
      .select('*')
      .single();

    if (certErr || !savedCert) {
      throw new Error(certErr?.message || 'Failed to seal medical certificate.');
    }

    const timeline: TimelineEntry[] = [
      ...(target.timeline ?? []),
      {
        status: 'completed',
        timestamp: now,
        by: doctor.name,
        notes: `Signed & sealed certificate ${verificationCode} (SHA-256). Student notified.`,
      },
    ];

    const { data: updatedReq, error: updErr } = await client
      .from('checkup_requests')
      .update({
        status: 'completed',
        certificate_id: certId,
        completed_at: now,
        timeline,
      })
      .eq('id', requestId)
      .select('*')
      .single();

    if (updErr || !updatedReq) {
      throw new Error(updErr?.message || 'Failed to complete checkup request.');
    }

    await addLocalNotification({
      targetUserId: target.userId,
      title: 'Medical Certificate Ready',
      message: `Dr. ${doctor.name.replace(/^Dr\.\s*/i, '')} signed your medical certificate (${verificationCode}).`,
      requestId,
    });

    return {
      request: mapRequestRow(updatedReq as RequestRow),
      certificate: mapCertRow(savedCert as CertRow),
    };
  }

  const allRequests = await getLocalRequests();
  const target = allRequests.find((r) => r.id === requestId);
  if (!target) throw new Error('Checkup request not found.');

  const allCerts = await getLocalCertificates();
  const certId = target.certificateId || `CERT-${Date.now().toString().slice(-6)}`;
  const existingCert = allCerts.find((c) => c.id === certId);
  const verificationCode =
    existingCert?.verificationCode || `USTP-VC-${Math.floor(10000 + Math.random() * 90000)}`;

  const signedCertBase: MedicalCertificate = {
    id: certId,
    userId: target.userId,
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
  };

  const signedCert: MedicalCertificate = {
    ...signedCertBase,
    integrityHash: await computeCertificateSeal(signedCertBase),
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

  await addLocalNotification({
    targetUserId: target.userId,
    title: 'Medical Certificate Ready',
    message: `Dr. ${doctor.name.replace(/^Dr\.\s*/i, '')} signed your medical certificate (${signedCert.verificationCode}).`,
    requestId,
  });

  return { request: updatedRequest, certificate: signedCert };
}

export async function fetchCertificates(
  userId: string,
  role?: string
): Promise<MedicalCertificate[]> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    let query = client
      .from('medical_certificates')
      .select('*')
      .order('created_at', { ascending: false });

    if (role === 'requester') {
      query = query.eq('user_id', userId).eq('is_draft', false).eq('is_signed', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message || 'Unable to load certificates.');
    return (data ?? []).map((row) => mapCertRow(row as CertRow));
  }

  const all = await getLocalCertificates();
  if (role === 'requester') {
    return all.filter(
      (c) =>
        c.userId === userId &&
        !c.isDraft &&
        (c.status || '').toLowerCase() !== 'draft'
    );
  }
  return all;
}

export async function fetchCertificateById(
  certId: string,
  viewer?: Pick<User, 'id' | 'role'> | null
): Promise<MedicalCertificate> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('medical_certificates')
      .select('*')
      .eq('id', certId)
      .single();

    if (error || !data) throw new Error('Certificate not found.');
    const found = mapCertRow(data as CertRow);
    if (viewer?.role === 'requester') {
      const isDraft = Boolean(found.isDraft || (found.status || '').toLowerCase() === 'draft');
      if (isDraft || found.userId !== viewer.id) {
        throw new Error('Access denied: you can only view your own signed medical certificates.');
      }
    }
    return found;
  }

  const all = await getLocalCertificates();
  const found = all.find((c) => c.id === certId);
  if (!found) throw new Error('Certificate not found.');
  if (viewer?.role === 'requester') {
    const isDraft = Boolean(found.isDraft || (found.status || '').toLowerCase() === 'draft');
    if (isDraft || found.userId !== viewer.id) {
      throw new Error('Access denied: you can only view your own signed medical certificates.');
    }
  }
  return found;
}

export async function revokeCertificate(certId: string): Promise<MedicalCertificate> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('medical_certificates')
      .update({ status: 'revoked' })
      .eq('id', certId)
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Certificate not found.');
    const mapped = mapCertRow(data as CertRow);
    return { ...mapped, integrityVerified: false };
  }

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
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return [];
    return (data ?? []).map((row) => mapAnnouncementRow(row as AnnouncementRow));
  }
  return getLocalAnnouncements();
}

export async function createAnnouncement(
  title: string,
  message: string,
  priority: Announcement['priority'] = 'info'
): Promise<Announcement> {
  const id = `ANN-${Date.now().toString().slice(-6)}`;
  const now = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('announcements')
      .insert({
        id,
        title: title.trim(),
        message: message.trim(),
        priority,
        is_pinned: true,
        created_at: now,
      })
      .select('*')
      .single();

    if (error || !data) throw new Error(error?.message || 'Unable to post announcement.');
    return mapAnnouncementRow(data as AnnouncementRow);
  }

  const existing = await getLocalAnnouncements();
  const created: Announcement = {
    id,
    title: title.trim(),
    message: message.trim(),
    priority,
    isPinned: true,
    createdAt: now,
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

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client.rpc('verify_medical_certificate', {
      p_code: cleanCode,
    });

    if (error) {
      return {
        verified: false,
        message: error.message || 'Unable to verify certificate right now.',
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return {
        verified: false,
        message: 'Certificate code not found or still awaiting Campus Physician sign-off.',
      };
    }
    if ((row.status || '').toLowerCase() === 'revoked') {
      return { verified: false, message: 'This medical certificate has been revoked.' };
    }

    return {
      verified: true,
      certificate: {
        id: row.id,
        verificationCode: row.verification_code,
        studentName: row.student_name,
        excusedDates: row.excused_dates ?? undefined,
        validUntil: row.valid_until ?? undefined,
        approverName: row.approver_name ?? undefined,
        approverLicense: row.approver_license ?? undefined,
        status: row.status,
        isSigned: row.is_signed,
        integrityVerified: Boolean(row.integrity_hash),
        institution: row.institution ?? undefined,
        clinicName: row.clinic_name ?? undefined,
      },
      verifiedAt: new Date().toISOString(),
    };
  }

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
  const sealValid = await verifyCertificateSeal(cert);
  if (!sealValid) {
    return {
      verified: false,
      tampered: true,
      message:
        'Certificate SHA-256 integrity verification failed. This certificate may have been altered.',
    };
  }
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
      integrityVerified: true,
    },
    verifiedAt: new Date().toISOString(),
  };
}
