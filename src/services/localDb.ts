import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Announcement,
  CheckupRequest,
  LocalNotification,
  MedicalCertificate,
  User,
} from '../types/models';
import { computeCertificateSeal, generateSalt, hashPassword } from '../utils/crypto';

const KEYS = {
  USERS: 'vitacall_local_users_v1',
  SESSION_UID: 'vitacall_local_session_uid_v1',
  REQUESTS: 'vitacall_local_requests_v1',
  CERTIFICATES: 'vitacall_local_certificates_v1',
  ANNOUNCEMENTS: 'vitacall_local_announcements_v1',
  NOTIFICATIONS: 'vitacall_local_notifications_v1',
} as const;

export interface StoredLocalUser extends User {
  passwordHash: string;
  passwordSalt: string;
  /** Legacy plain-text field; migrated to salted hash and removed on read */
  password?: string;
}

interface DemoUserSeed extends User {
  seedPassword: string;
}

const DEMO_USER_SEEDS: DemoUserSeed[] = [
  {
    id: 'USR-DEMO-1',
    name: 'Juan Dela Cruz',
    email: 'student@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'requester',
    verificationStatus: 'verified',
    corFileName: 'COR-2026-30123.pdf',
    studentId: '2024-30123',
    courseAndYear: 'BSIT - 3rd Year',
    boardingHouse: 'Villa Rosa Boarding House (Rm 4)',
    address: 'Purok 2, Poblacion, Villanueva, Misamis Oriental',
    landmark: 'Blue gate near chapel',
    phone: '+63 917 123 4567',
  },
  {
    id: 'USR-DEMO-2',
    name: 'Maria Santos',
    email: 'maria.santos@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'requester',
    verificationStatus: 'verified',
    corFileName: 'COR-2026-30456.pdf',
    studentId: '2024-30456',
    courseAndYear: 'BSIT - 3rd Year',
    boardingHouse: 'Sunrise Dormitory (Rm 2B)',
    address: 'Purok 4, Looc, Villanueva, Misamis Oriental',
    landmark: 'Beside USTP main gate',
    phone: '+63 918 765 4321',
  },
  {
    id: 'USR-DEMO-NURSE',
    name: 'Nurse Sarah Alcantara, RN',
    email: 'nurse@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'personnel',
    availabilityStatus: 'available',
    title: 'Campus Health Nurse',
    licenseNumber: 'PRC-RN-084219',
    boardingHouse: 'USTP Villanueva Health Center',
    phone: '+63 917 222 3344',
  },
  {
    id: 'USR-DEMO-NURSE-2',
    name: 'Nurse Mark Villanueva, RN',
    email: 'nurse2@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'personnel',
    availabilityStatus: 'available',
    title: 'Campus Health Nurse',
    licenseNumber: 'PRC-RN-091540',
    boardingHouse: 'USTP Villanueva Health Center',
    phone: '+63 917 333 4455',
  },
  {
    id: 'USR-DEMO-DOCTOR',
    name: 'Dr. Roberto Santos, MD',
    email: 'doctor@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'doctor',
    title: 'Campus Physician',
    licenseNumber: 'PRC-MD-041982',
    boardingHouse: 'USTP Villanueva Health Center',
    phone: '+63 917 555 6677',
  },
  {
    id: 'USR-DEMO-ADMIN',
    name: 'Mr. Franz Cruz',
    email: 'admin@ustp.edu.ph',
    seedPassword: 'Demo1234!',
    role: 'admin',
    title: 'Health Center Administrator',
    boardingHouse: 'USTP Villanueva Administration',
    phone: '+63 917 888 9900',
  },
];

async function buildHashedUser(seed: DemoUserSeed): Promise<StoredLocalUser> {
  const { seedPassword, ...userFields } = seed;
  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword(seedPassword, passwordSalt);
  return { ...userFields, passwordSalt, passwordHash };
}

const DEFAULT_REQUESTS: CheckupRequest[] = [
  {
    id: 'REQ-DEMO-1',
    userId: 'USR-DEMO-1',
    studentName: 'Juan Dela Cruz',
    studentId: '2024-30123',
    courseAndYear: 'BSIT - 3rd Year',
    boardingHouse: 'Villa Rosa Boarding House (Rm 4)',
    address: 'Purok 2, Poblacion, Villanueva, Misamis Oriental',
    landmark: 'Blue gate near chapel',
    phone: '+63 917 123 4567',
    urgency: 'moderate',
    symptoms: ['High Fever', 'Chills / Body Aches'],
    symptomDetails: 'Started feeling feverish last night with mild chills.',
    temperature: '38.4',
    canWalk: true,
    hasCompanion: true,
    preferredTime: 'As soon as possible',
    status: 'assigned',
    assignedTo: 'Nurse Sarah Alcantara, RN',
    assignedNurseId: 'USR-DEMO-NURSE',
    timeline: [
      {
        status: 'pending',
        timestamp: '2026-12-27T08:15:00.000Z',
        by: 'Juan Dela Cruz',
        notes: 'Off-site checkup request submitted.',
      },
      {
        status: 'assigned',
        timestamp: '2026-12-27T08:40:00.000Z',
        by: 'Dr. Roberto Santos, MD',
        notes: 'Assigned to Nurse Sarah Alcantara, RN for boarding house visit.',
      },
    ],
    createdAt: '2026-12-27T08:15:00.000Z',
  },
];

const DEFAULT_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ANN-1',
    title: 'Seasonal Flu & Dengue Advisory for Boarding Houses',
    message:
      'Boarding students experiencing fever (>37.8°C) are advised to submit an off-site checkup request via VitaCall.',
    priority: 'info',
    isPinned: true,
    createdAt: '2026-12-10T08:00:00.000Z',
  },
];

const DEFAULT_CERTIFICATE_BASE: MedicalCertificate = {
  id: 'CERT-DEMO-1',
  userId: 'USR-DEMO-1',
  verificationCode: 'USTP-VC-98421',
  studentName: 'Juan Dela Cruz',
  studentId: '2024-30123',
  courseAndYear: 'BSIT - 3rd Year',
  boardingHouse: 'Villa Rosa Boarding House (Rm 4)',
  issuedAt: '2026-12-16T09:00:00.000Z',
  validUntil: '2026-12-22T09:00:00.000Z',
  excusedDates: 'Dec 15 – Dec 17, 2026 (3 Days)',
  diagnosis: 'Acute Viral Gastroenteritis',
  prescribedMedication: 'Oral Rehydration Salts (ORS), Bed Rest',
  recommendations: 'Hydrate well and rest for 3 days.',
  issuerName: 'Nurse Sarah Alcantara, RN',
  approverName: 'Dr. Roberto Santos, MD',
  approverLicense: 'PRC-MD-041982',
  status: 'valid',
  isDraft: false,
  isSigned: true,
  integrityVerified: true,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function getLocalUsers(): Promise<StoredLocalUser[]> {
  const existing = await readJson<StoredLocalUser[] | null>(KEYS.USERS, null);
  if (existing === null) {
    const seeded = await Promise.all(DEMO_USER_SEEDS.map(buildHashedUser));
    await writeJson(KEYS.USERS, seeded);
    return seeded;
  }

  let changed = false;
  const migrated: StoredLocalUser[] = [];

  for (const user of existing) {
    let nextUser = user;
    if (
      (nextUser.id === 'USR-DEMO-1' || nextUser.id === 'USR-DEMO-2') &&
      !nextUser.verificationStatus
    ) {
      nextUser = { ...nextUser, verificationStatus: 'verified' };
      changed = true;
    }
    if (nextUser.password && (!nextUser.passwordHash || !nextUser.passwordSalt)) {
      const salt = generateSalt();
      const passwordHash = await hashPassword(nextUser.password, salt);
      const { password: _legacy, ...rest } = nextUser;
      migrated.push({ ...rest, passwordSalt: salt, passwordHash });
      changed = true;
    } else if ('password' in nextUser && nextUser.password !== undefined) {
      const { password: _legacy, ...rest } = nextUser;
      migrated.push(rest);
      changed = true;
    } else {
      migrated.push(nextUser);
    }
  }

  for (const seed of DEMO_USER_SEEDS) {
    if (!migrated.some((u) => u.email.toLowerCase() === seed.email.toLowerCase())) {
      migrated.push(await buildHashedUser(seed));
      changed = true;
    }
  }

  if (changed) {
    await writeJson(KEYS.USERS, migrated);
  }
  return migrated;
}

export async function saveLocalUsers(users: StoredLocalUser[]): Promise<void> {
  const sanitized = users.map(({ password: _legacy, ...rest }) => rest);
  await writeJson(KEYS.USERS, sanitized);
}

export async function getLocalSessionUid(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.SESSION_UID);
}

export async function setLocalSessionUid(uid: string | null): Promise<void> {
  if (uid === null) {
    await AsyncStorage.removeItem(KEYS.SESSION_UID);
  } else {
    await AsyncStorage.setItem(KEYS.SESSION_UID, uid);
  }
}

export async function getLocalRequests(): Promise<CheckupRequest[]> {
  const existing = await readJson<CheckupRequest[] | null>(KEYS.REQUESTS, null);
  if (existing === null) {
    await writeJson(KEYS.REQUESTS, DEFAULT_REQUESTS);
    return DEFAULT_REQUESTS;
  }
  let changed = false;
  const migrated = existing.map((r) => {
    if (r.id === 'REQ-DEMO-1' && !r.assignedNurseId && r.status === 'assigned') {
      changed = true;
      return {
        ...r,
        assignedTo: r.assignedTo || 'Nurse Sarah Alcantara, RN',
        assignedNurseId: 'USR-DEMO-NURSE',
      };
    }
    return r;
  });
  if (changed) {
    await writeJson(KEYS.REQUESTS, migrated);
  }
  return migrated;
}

export async function saveLocalRequests(requests: CheckupRequest[]): Promise<void> {
  await writeJson(KEYS.REQUESTS, requests);
}

export async function getLocalCertificates(): Promise<MedicalCertificate[]> {
  const existing = await readJson<MedicalCertificate[] | null>(KEYS.CERTIFICATES, null);
  if (existing === null) {
    const sealedDemo: MedicalCertificate = {
      ...DEFAULT_CERTIFICATE_BASE,
      integrityHash: await computeCertificateSeal(DEFAULT_CERTIFICATE_BASE),
    };
    await writeJson(KEYS.CERTIFICATES, [sealedDemo]);
    return [sealedDemo];
  }
  let changed = false;
  const migrated: MedicalCertificate[] = [];
  for (const c of existing) {
    if (c.id === 'CERT-DEMO-1' && (!c.userId || !c.integrityHash)) {
      const updatedBase: MedicalCertificate = {
        ...DEFAULT_CERTIFICATE_BASE,
        ...c,
        userId: c.userId || 'USR-DEMO-1',
        studentName: c.studentName === 'Demo Boarding Student' ? 'Juan Dela Cruz' : c.studentName,
      };
      const sealed: MedicalCertificate = {
        ...updatedBase,
        integrityHash: c.integrityHash || (await computeCertificateSeal(updatedBase)),
      };
      migrated.push(sealed);
      changed = true;
    } else {
      migrated.push(c);
    }
  }
  if (changed) {
    await writeJson(KEYS.CERTIFICATES, migrated);
  }
  return migrated;
}

export async function saveLocalCertificates(certs: MedicalCertificate[]): Promise<void> {
  await writeJson(KEYS.CERTIFICATES, certs);
}

export async function getLocalAnnouncements(): Promise<Announcement[]> {
  const existing = await readJson<Announcement[] | null>(KEYS.ANNOUNCEMENTS, null);
  if (existing === null) {
    await writeJson(KEYS.ANNOUNCEMENTS, DEFAULT_ANNOUNCEMENTS);
    return DEFAULT_ANNOUNCEMENTS;
  }
  return existing;
}

export async function saveLocalAnnouncements(items: Announcement[]): Promise<void> {
  await writeJson(KEYS.ANNOUNCEMENTS, items);
}

export async function getLocalNotifications(): Promise<LocalNotification[]> {
  return readJson<LocalNotification[]>(KEYS.NOTIFICATIONS, []);
}

export async function saveLocalNotifications(items: LocalNotification[]): Promise<void> {
  await writeJson(KEYS.NOTIFICATIONS, items);
}
