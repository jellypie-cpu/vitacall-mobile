import {
  assignRequestToNurse,
  cancelCheckupRequest,
  createCheckupRequest,
  fetchCertificates,
  fetchCheckupRequests,
  fetchNotificationsForUser,
  recordNurseCheckup,
  returnRequestToNurse,
  revokeCertificate,
  updateNurseVisitStatus,
  validateAndSignRequest,
  verifyCertificatePublic,
} from '../clinicalService';
import { User } from '../../types/models';

const memoryStore: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => memoryStore[key] ?? null),
  setItem: jest.fn(async (key: string, val: string) => {
    memoryStore[key] = val;
  }),
  removeItem: jest.fn(async (key: string) => {
    delete memoryStore[key];
  }),
}));

const student: User = {
  id: 'USR-DEMO-1',
  name: 'Juan Dela Cruz',
  email: 'student@ustp.edu.ph',
  role: 'requester',
  studentId: '2024-30123',
};

const doctor: User = {
  id: 'USR-DEMO-DOCTOR',
  name: 'Dr. Roberto Santos, MD',
  email: 'doctor@ustp.edu.ph',
  role: 'doctor',
  licenseNumber: 'PRC-MD-041982',
};

const nurse: User = {
  id: 'USR-DEMO-NURSE',
  name: 'Nurse Sarah Alcantara, RN',
  email: 'nurse@ustp.edu.ph',
  role: 'personnel',
  licenseNumber: 'PRC-RN-084219',
};

describe('VitaCall Flowchart End-to-End Local Flow', () => {
  beforeEach(() => {
    Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
  });

  test('Full flowchart: Pending -> Assigned -> En Route -> In Progress -> Draft -> Returned -> Resubmitted -> Signed & Sealed -> Public Verify -> Revoke', async () => {
    // 1. Student submits request -> status Pending & notifies Doctor
    const req = await createCheckupRequest(student, {
      urgency: 'moderate',
      symptoms: ['High Fever'],
      symptomDetails: 'Fever since last night',
      temperature: '38.5',
      canWalk: false,
      hasCompanion: true,
      preferredTime: 'As soon as possible',
      boardingHouse: 'Villa Rosa Rm 4',
      address: 'Poblacion, Villanueva',
      landmark: 'Blue gate',
      phone: '+63 917 123 4567',
    });
    expect(req.status).toBe('pending');
    const docNotifs = await fetchNotificationsForUser(doctor);
    expect(docNotifs.some((n) => n.requestId === req.id)).toBe(true);

    // 2. Doctor assigns nurse -> status Assigned
    const assigned = await assignRequestToNurse(req.id, doctor, {
      id: nurse.id,
      name: nurse.name,
    });
    expect(assigned.status).toBe('assigned');
    expect(assigned.assignedNurseId).toBe(nurse.id);

    // 3. Nurse updates visit to En Route, then In Progress
    const enRoute = await updateNurseVisitStatus(req.id, nurse, 'en_route');
    expect(enRoute.status).toBe('en_route');
    const inProgress = await updateNurseVisitStatus(req.id, nurse, 'in_progress');
    expect(inProgress.status).toBe('in_progress');

    // 4. Nurse enters vitals/observations -> DRAFT created, student NOT notified & cannot see draft
    const { request: awaitingDoc, certificate: draftCert } = await recordNurseCheckup(
      req.id,
      nurse,
      {
        bloodPressure: '110/70',
        temperature: '38.3',
        pulseRate: '88',
        observations: 'Mild febrile episode.',
        notes: 'Advised oral fluids.',
      }
    );
    expect(awaitingDoc.status).toBe('awaiting_doctor_validation');
    expect(draftCert.isDraft).toBe(true);

    const studentNotifsDuringDraft = await fetchNotificationsForUser(student);
    expect(studentNotifsDuringDraft).toHaveLength(0);

    const studentCertsDuringDraft = await fetchCertificates(student.id, student.role);
    expect(studentCertsDuringDraft.some((c) => c.id === draftCert.id)).toBe(false);

    // 5a. Decision = No: Doctor returns draft with correction note (Connector B)
    const returned = await returnRequestToNurse(req.id, doctor, 'Please re-check pulse rate.');
    expect(returned.status).toBe('returned_to_nurse');

    // Nurse resubmits updated vitals
    await recordNurseCheckup(req.id, nurse, {
      bloodPressure: '110/70',
      temperature: '38.1',
      pulseRate: '84',
      observations: 'Rechecked vitals stable.',
    });

    // 5b. Decision = Yes: Doctor enters diagnosis, medication, recommendations, excused dates, validity date & signs
    const { request: completed, certificate: signedCert } = await validateAndSignRequest(
      req.id,
      doctor,
      {
        diagnosis: 'Acute Viral Upper Respiratory Infection',
        prescribedMedication: 'Paracetamol 500mg q6h PRN',
        recommendations: 'Rest and hydration',
        excusedDates: 'Dec 28 – Dec 30, 2026',
        validUntil: 'Jan 04, 2027',
      }
    );
    expect(completed.status).toBe('completed');
    expect(signedCert.status).toBe('valid');
    expect(signedCert.isSigned).toBe(true);
    expect(signedCert.integrityHash).toMatch(/^[a-f0-9]{64}$/);
    expect(signedCert.validUntil).toBe('Jan 04, 2027');

    // Student IS now notified and sees the signed certificate
    const studentNotifsAfterSign = await fetchNotificationsForUser(student);
    expect(studentNotifsAfterSign.some((n) => n.requestId === req.id)).toBe(true);

    const studentCertsAfterSign = await fetchCertificates(student.id, student.role);
    expect(studentCertsAfterSign.some((c) => c.id === signedCert.id)).toBe(true);

    // 6. Public verifier sees name, dates, issuer, status ONLY (diagnosis/medication hidden)
    const publicRes = await verifyCertificatePublic(signedCert.verificationCode);
    expect(publicRes.verified).toBe(true);
    expect(publicRes.certificate?.studentName).toBe(student.name);
    expect(publicRes.certificate?.diagnosis).toBeUndefined();
    expect(publicRes.certificate?.prescribedMedication).toBeUndefined();

    // 7. Revoking invalidates public verification
    await revokeCertificate(signedCert.id);
    const revokedRes = await verifyCertificatePublic(signedCert.verificationCode);
    expect(revokedRes.verified).toBe(false);
  });

  test('Student can cancel a pending checkup request and record timeline entry', async () => {
    const req = await createCheckupRequest(student, {
      urgency: 'mild',
      symptoms: ['Sore Throat'],
      symptomDetails: 'Mild scratchy throat',
      temperature: '37.2',
      canWalk: true,
      hasCompanion: false,
      preferredTime: 'As soon as possible',
      boardingHouse: 'Villa Rosa Rm 4',
      address: 'Poblacion, Villanueva',
      landmark: 'Blue gate',
      phone: '+63 917 123 4567',
    });

    const cancelled = await cancelCheckupRequest(req.id, student, 'Feeling better now');
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.timeline?.[cancelled.timeline.length - 1]?.status).toBe('cancelled');
    expect(cancelled.timeline?.[cancelled.timeline.length - 1]?.notes).toBe('Feeling better now');

    // Cancelled request stays visible to the student, but is hidden from Nurse, Doctor, and Admin
    const studentList = await fetchCheckupRequests(student.id, 'requester');
    expect(studentList.some((r) => r.id === req.id)).toBe(true);

    const nurseList = await fetchCheckupRequests(nurse.id, 'personnel');
    const doctorList = await fetchCheckupRequests(doctor.id, 'doctor');
    const adminList = await fetchCheckupRequests('USR-DEMO-ADMIN', 'admin');
    expect(nurseList.some((r) => r.id === req.id)).toBe(false);
    expect(doctorList.some((r) => r.id === req.id)).toBe(false);
    expect(adminList.some((r) => r.id === req.id)).toBe(false);
  });
});
