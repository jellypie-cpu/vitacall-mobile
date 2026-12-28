import {
  assignRequestToNurse,
  createCheckupRequest,
  recordNurseCheckup,
  revokeCertificate,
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

describe('VitaCall Manuscript End-to-End Clinical Flow', () => {
  beforeEach(() => {
    Object.keys(memoryStore).forEach((k) => delete memoryStore[k]);
  });

  test('Student -> Doctor Assign -> Nurse Draft -> Doctor Sign -> Public Verify -> Revoke', async () => {
    // 1. Student submits request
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
    expect(req.timeline).toHaveLength(1);

    // 2. Doctor reviews and assigns nurse
    const assigned = await assignRequestToNurse(req.id, doctor, nurse.name);
    expect(assigned.status).toBe('assigned');
    expect(assigned.assignedTo).toBe(nurse.name);
    expect(assigned.timeline).toHaveLength(2);

    // 3. Nurse visits student, records vitals, submits draft
    const { request: awaitingDoc, certificate: draftCert } = await recordNurseCheckup(
      req.id,
      nurse,
      {
        bloodPressure: '110/70',
        temperature: '38.3',
        pulseRate: '88',
        observations: 'Mild febrile episode, hydrated well.',
      }
    );
    expect(awaitingDoc.status).toBe('awaiting_doctor_validation');
    expect(draftCert.status).toBe('draft');
    expect(draftCert.isDraft).toBe(true);

    // Draft certificate must NOT verify publicly yet
    const draftVerify = await verifyCertificatePublic(draftCert.verificationCode);
    expect(draftVerify.verified).toBe(false);

    // 4. Doctor validates and digitally signs certificate
    const { request: completed, certificate: signedCert } = await validateAndSignRequest(
      req.id,
      doctor,
      {
        diagnosis: 'Acute Viral Upper Respiratory Infection',
        prescribedMedication: 'Paracetamol 500mg q6h PRN',
        excusedDates: 'Dec 28 – Dec 30, 2026',
      }
    );
    expect(completed.status).toBe('completed');
    expect(completed.timeline).toHaveLength(4);
    expect(signedCert.status).toBe('valid');
    expect(signedCert.isSigned).toBe(true);
    expect(signedCert.integrityVerified).toBe(true);

    // Signed certificate verifies publicly
    const validVerify = await verifyCertificatePublic(signedCert.verificationCode);
    expect(validVerify.verified).toBe(true);
    expect(validVerify.certificate?.verificationCode).toBe(signedCert.verificationCode);

    // 5. Revoking certificate invalidates public verification
    const revoked = await revokeCertificate(signedCert.id);
    expect(revoked.status).toBe('revoked');

    const revokedVerify = await verifyCertificatePublic(signedCert.verificationCode);
    expect(revokedVerify.verified).toBe(false);
  });
});
