import {
  createUserByAdmin,
  fetchAllUsers,
  loginUser,
  registerStudent,
  reviewStudentVerification,
  submitCorVerification,
} from '../authService';
import { buildReportCsv, generateAnalyticsReport } from '../../utils/reportExport';
import { getLocalUsers } from '../localDb';
import {
  assignRequestToNurse,
  fetchCertificateById,
  fetchCertificates,
  fetchCheckupRequests,
  fetchNurseAccounts,
  createCheckupRequest,
  recordNurseCheckup,
  validateAndSignRequest,
  verifyCertificatePublic,
} from '../clinicalService';
import { buildCertificateQrPayload } from '../../utils/certificatePdf';
import { extractVerificationCode } from '../../utils/validators';
import { computeCertificateSeal } from '../../utils/crypto';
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

const studentA: User = {
  id: 'USR-DEMO-1',
  name: 'Juan Dela Cruz',
  email: 'student@ustp.edu.ph',
  role: 'requester',
  studentId: '2024-30123',
};

const studentB: User = {
  id: 'USR-DEMO-2',
  name: 'Maria Santos',
  email: 'maria.santos@ustp.edu.ph',
  role: 'requester',
  studentId: '2024-30456',
};

const doctor: User = {
  id: 'USR-DEMO-DOCTOR',
  name: 'Dr. Roberto Santos, MD',
  email: 'doctor@ustp.edu.ph',
  role: 'doctor',
  licenseNumber: 'PRC-MD-041982',
};

const nurse1: User = {
  id: 'USR-DEMO-NURSE',
  name: 'Nurse Sarah Alcantara, RN',
  email: 'nurse@ustp.edu.ph',
  role: 'personnel',
  licenseNumber: 'PRC-RN-084219',
};

const nurse2: User = {
  id: 'USR-DEMO-NURSE-2',
  name: 'Nurse Mark Villanueva, RN',
  email: 'nurse2@ustp.edu.ph',
  role: 'personnel',
  licenseNumber: 'PRC-RN-091540',
};

describe('Security, Privacy, Nurse Assignment & Crypto Seal Tests', () => {
  beforeEach(() => {
    Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
  });

  test('Item 1: Students only see and open their own signed certificates; old/other certs are blocked', async () => {
    // Seed a legacy certificate without userId and a signed cert for studentA
    const req = await createCheckupRequest(studentA, {
      urgency: 'mild',
      symptoms: ['High Fever'],
      symptomDetails: 'Mild fever',
      temperature: '38.0',
      canWalk: true,
      hasCompanion: true,
      preferredTime: 'Now',
      boardingHouse: 'Villa Rosa',
      address: 'Villanueva',
      landmark: 'Gate',
      phone: '09171234567',
    });
    await recordNurseCheckup(req.id, nurse1, {
      bloodPressure: '110/70',
      temperature: '38.0',
      pulseRate: '80',
      observations: 'Stable',
    });
    const { certificate: certA } = await validateAndSignRequest(req.id, doctor, {
      diagnosis: 'Viral Fever',
      prescribedMedication: 'Paracetamol',
      excusedDates: 'Dec 28-29',
    });

    // Inject an old certificate with no userId
    const certsRaw = JSON.parse(memoryStore.vitacall_local_certificates_v1 || '[]');
    certsRaw.push({
      id: 'CERT-LEGACY',
      verificationCode: 'USTP-VC-LEGACY',
      studentName: 'Unknown Legacy',
      status: 'valid',
      isSigned: true,
    });
    memoryStore.vitacall_local_certificates_v1 = JSON.stringify(certsRaw);

    const listA = await fetchCertificates(studentA.id, 'requester');
    const listB = await fetchCertificates(studentB.id, 'requester');

    expect(listA.some((c) => c.id === certA.id)).toBe(true);
    expect(listA.some((c) => c.id === 'CERT-LEGACY')).toBe(false);
    expect(listB.some((c) => c.id === certA.id)).toBe(false);
    expect(listB.some((c) => c.id === 'CERT-DEMO-1')).toBe(false);

    // Detail access control
    const owned = await fetchCertificateById(certA.id, studentA);
    expect(owned.id).toBe(certA.id);

    await expect(fetchCertificateById(certA.id, studentB)).rejects.toThrow(/Access denied/i);
    await expect(fetchCertificateById('CERT-LEGACY', studentB)).rejects.toThrow(/Access denied/i);
  });

  test('Item 2: Doctor picks from nurse accounts and each nurse sees only their own assigned requests', async () => {
    const nurses = await fetchNurseAccounts();
    expect(nurses.length).toBeGreaterThanOrEqual(2);
    expect(nurses.every((n) => !('passwordHash' in n) && !('password' in n))).toBe(true);

    const req = await createCheckupRequest(studentB, {
      urgency: 'high',
      symptoms: ['Severe Dizziness'],
      symptomDetails: 'Dizzy since morning',
      temperature: '37.8',
      canWalk: false,
      hasCompanion: false,
      preferredTime: 'ASAP',
      boardingHouse: 'Sunrise Dorm',
      address: 'Looc, Villanueva',
      landmark: 'Main gate',
      phone: '09187654321',
    });

    await assignRequestToNurse(req.id, doctor, { id: nurse2.id, name: nurse2.name });

    const nurse1Queue = await fetchCheckupRequests(nurse1.id, 'personnel');
    const nurse2Queue = await fetchCheckupRequests(nurse2.id, 'personnel');

    expect(nurse2Queue.some((r) => r.id === req.id)).toBe(true);
    expect(nurse1Queue.some((r) => r.id === req.id)).toBe(false);
  });

  test('Item 3 & 4: Real SHA-256 certificate seal detects tampering and QR payload round-trips with scanner', async () => {
    const req = await createCheckupRequest(studentA, {
      urgency: 'moderate',
      symptoms: ['High Fever'],
      symptomDetails: 'Fever',
      temperature: '38.4',
      canWalk: true,
      hasCompanion: true,
      preferredTime: 'Now',
      boardingHouse: 'Villa Rosa',
      address: 'Villanueva',
      landmark: 'Gate',
      phone: '09171234567',
    });
    const { certificate } = await validateAndSignRequest(req.id, doctor, {
      diagnosis: 'Acute Pharyngitis',
      prescribedMedication: 'Lozenges',
      excusedDates: 'Dec 28 - Dec 29, 2026',
      validUntil: 'Jan 03, 2027',
    });

    const expectedSha = await computeCertificateSeal(certificate);
    expect(certificate.integrityHash).toBe(expectedSha);
    expect(certificate.integrityHash).toMatch(/^[a-f0-9]{64}$/);

    // QR payload round-trips through existing scanner parser
    const qrPayload = buildCertificateQrPayload(certificate.verificationCode);
    expect(extractVerificationCode(qrPayload)).toBe(certificate.verificationCode);

    // Valid before tampering
    const validCheck = await verifyCertificatePublic(certificate.verificationCode);
    expect(validCheck.verified).toBe(true);
    expect(validCheck.certificate?.diagnosis).toBeUndefined();
    expect(validCheck.certificate?.prescribedMedication).toBeUndefined();

    // Tamper with diagnosis in storage -> SHA-256 verification must fail
    const stored = JSON.parse(memoryStore.vitacall_local_certificates_v1 || '[]');
    const tampered = stored.map((c: { id: string; diagnosis?: string }) =>
      c.id === certificate.id ? { ...c, diagnosis: 'Altered Diagnosis' } : c
    );
    memoryStore.vitacall_local_certificates_v1 = JSON.stringify(tampered);

    const tamperedCheck = await verifyCertificatePublic(certificate.verificationCode);
    expect(tamperedCheck.verified).toBe(false);
    expect(tamperedCheck.tampered).toBe(true);
  });

  test('Item 5: Passwords are stored as salted SHA-256 hashes and legacy plain-text accounts migrate cleanly', async () => {
    // Register a new user and verify plain-text password is NOT stored
    const registered = await registerStudent({
      name: 'New Student',
      studentId: '2025-10001',
      email: 'new.student@ustp.edu.ph',
      password: 'MySecretPassword9!',
      courseAndYear: 'BSIT - 2nd Year',
      phone: '09170001111',
      boardingHouse: 'Palm Dorm',
      address: 'Poblacion, Villanueva',
      landmark: 'Near plaza',
      privacyConsent: true,
    });
    expect(registered.email).toBe('new.student@ustp.edu.ph');
    expect(memoryStore.vitacall_local_users_v1).not.toContain('MySecretPassword9!');

    // Login works with right password, fails with wrong password
    await expect(loginUser('new.student@ustp.edu.ph', 'WrongPassword')).rejects.toThrow(
      /Invalid email or password/i
    );
    const signedIn = await loginUser('new.student@ustp.edu.ph', 'MySecretPassword9!');
    expect(signedIn.id).toBe(registered.id);

    // Simulate legacy plain-text account saved from an older version
    memoryStore.vitacall_local_users_v1 = JSON.stringify([
      {
        id: 'USR-LEGACY-1',
        name: 'Legacy Student',
        email: 'legacy@ustp.edu.ph',
        password: 'OldPlainPassword123',
        role: 'requester',
      },
    ]);

    // Reading users migrates it to salted hash & removes plain-text password
    const migratedUsers = await getLocalUsers();
    const legacyRecord = migratedUsers.find((u) => u.email === 'legacy@ustp.edu.ph');
    expect(legacyRecord?.passwordHash).toMatch(/^[a-f0-9]{64}$/);
    expect(legacyRecord?.passwordSalt).toBeTruthy();
    expect(legacyRecord?.password).toBeUndefined();
    expect(memoryStore.vitacall_local_users_v1).not.toContain('OldPlainPassword123');

    // Legacy user can still log in with their original password
    const loggedLegacy = await loginUser('legacy@ustp.edu.ph', 'OldPlainPassword123');
    expect(loggedLegacy.id).toBe('USR-LEGACY-1');
  });

  test('Admin can add Student, Nurse, Doctor, and Admin accounts with salted SHA-256 passwords', async () => {
    const newNurse = await createUserByAdmin({
      name: 'Nurse Ana Reyes, RN',
      email: 'ana.reyes@ustp.edu.ph',
      password: 'NursePass123!',
      role: 'personnel',
      licenseNumber: 'PRC-RN-555123',
      title: 'Campus Health Nurse',
    });
    expect(newNurse.role).toBe('personnel');
    expect(memoryStore.vitacall_local_users_v1).not.toContain('NursePass123!');

    const newDoctor = await createUserByAdmin({
      name: 'Dr. Elena Lim, MD',
      email: 'elena.lim@ustp.edu.ph',
      password: 'DoctorPass123!',
      role: 'doctor',
      licenseNumber: 'PRC-MD-999111',
    });
    expect(newDoctor.role).toBe('doctor');

    // Newly added nurse appears in Doctor's nurse picker and can sign in
    const nurses = await fetchNurseAccounts();
    expect(nurses.some((n) => n.email === 'ana.reyes@ustp.edu.ph')).toBe(true);

    const signedInNurse = await loginUser('ana.reyes@ustp.edu.ph', 'NursePass123!');
    expect(signedInNurse.id).toBe(newNurse.id);

    const allUsers = await fetchAllUsers();
    expect(allUsers.some((u) => u.email === 'elena.lim@ustp.edu.ph')).toBe(true);
  });

  test('New student starts unverified, submits COR, and Admin validates before checkup access', async () => {
    const freshStudent = await registerStudent({
      name: 'Fresh Student',
      studentId: '2026-90001',
      email: 'fresh@ustp.edu.ph',
      password: 'FreshPassword1!',
      courseAndYear: 'BSIT - 1st Year',
      phone: '09170009999',
      boardingHouse: 'Pine Dorm',
      address: 'Villanueva',
      landmark: 'Gate',
      privacyConsent: true,
    });
    expect(freshStudent.verificationStatus).toBe('unverified');

    await expect(
      submitCorVerification(freshStudent.id, { fileName: 'photo.jpg', fileUri: 'file:///photo.jpg' })
    ).rejects.toThrow(/Only PDF files/i);

    const pendingStudent = await submitCorVerification(freshStudent.id, {
      fileName: 'COR-2026-90001.pdf',
      fileUri: 'file:///cache/COR-2026-90001.pdf',
    });
    expect(pendingStudent.verificationStatus).toBe('pending');
    expect(pendingStudent.corFileName).toBe('COR-2026-90001.pdf');

    const verifiedStudent = await reviewStudentVerification(freshStudent.id, 'verified');
    expect(verifiedStudent.verificationStatus).toBe('verified');
  });

  test('Analytics report generator computes accurate metrics and CSV output', () => {
    const report = generateAnalyticsReport({
      period: 'custom',
      customStart: '2026-12-01',
      customEnd: '2026-12-31',
      allRequests: [
        {
          id: 'REQ-1',
          userId: studentA.id,
          studentName: studentA.name,
          studentId: '2024-30123',
          urgency: 'high',
          symptoms: ['High Fever', 'Severe Cough'],
          status: 'completed',
          createdAt: '2026-12-20T09:00:00.000Z',
        },
      ],
      allCertificates: [
        {
          id: 'CERT-1',
          verificationCode: 'USTP-VC-11111',
          studentName: studentA.name,
          status: 'valid',
          issuedAt: '2026-12-20T11:00:00.000Z',
        },
      ],
      allUsers: [studentA, doctor],
    });

    expect(report.totalRequests).toBe(1);
    expect(report.completedCount).toBe(1);
    expect(report.urgencyBreakdown.high).toBe(1);
    expect(report.certificatesIssued).toBe(1);
    expect(buildReportCsv(report)).toContain('REQ-1');
  });
});
