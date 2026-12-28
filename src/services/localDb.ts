import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Announcement,
  CheckupRequest,
  LocalNotification,
  MedicalCertificate,
  User,
} from '../types/models';

const KEYS = {
  USERS: 'vitacall_local_users_v1',
  SESSION_UID: 'vitacall_local_session_uid_v1',
  REQUESTS: 'vitacall_local_requests_v1',
  CERTIFICATES: 'vitacall_local_certificates_v1',
  ANNOUNCEMENTS: 'vitacall_local_announcements_v1',
  NOTIFICATIONS: 'vitacall_local_notifications_v1',
} as const;

export interface StoredLocalUser extends User {
  password: string;
}

const DEFAULT_USERS: StoredLocalUser[] = [
  {
    id: 'USR-DEMO-1',
    name: 'Juan Dela Cruz',
    email: 'student@ustp.edu.ph',
    password: 'Demo1234!',
    role: 'requester',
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
    password: 'Demo1234!',
    role: 'requester',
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
    password: 'Demo1234!',
    role: 'personnel',
    title: 'Campus Health Nurse',
    licenseNumber: 'PRC-RN-084219',
    boardingHouse: 'USTP Villanueva Health Center',
    phone: '+63 917 222 3344',
  },
  {
    id: 'USR-DEMO-DOCTOR',
    name: 'Dr. Roberto Santos, MD',
    email: 'doctor@ustp.edu.ph',
    password: 'Demo1234!',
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
    password: 'Demo1234!',
    role: 'admin',
    title: 'Health Center Administrator',
    boardingHouse: 'USTP Villanueva Administration',
    phone: '+63 917 888 9900',
  },
];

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
        by: 'Nurse Sarah Alcantara, RN',
        notes: 'Assigned for boarding house visit.',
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

const DEFAULT_CERTIFICATES: MedicalCertificate[] = [
  {
    id: 'CERT-DEMO-1',
    verificationCode: 'USTP-VC-98421',
    studentName: 'Demo Boarding Student',
    studentId: '2024-30123',
    courseAndYear: 'BSIT - 3rd Year',
    boardingHouse: 'Villa Rosa Boarding House (Rm 4)',
    issuedAt: '2026-12-16T09:00:00.000Z',
    validUntil: '2026-12-22T09:00:00.000Z',
    excusedDates: 'Dec 15 – Dec 17, 2026 (3 Days)',
    diagnosis: 'Acute Viral Gastroenteritis',
    prescribedMedication: 'Oral Rehydration Salts (ORS), Bed Rest',
    issuerName: 'Nurse Sarah Alcantara, RN',
    approverName: 'Dr. Roberto Santos, MD',
    status: 'valid',
    isSigned: true,
  },
];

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
    await writeJson(KEYS.USERS, DEFAULT_USERS);
    return DEFAULT_USERS;
  }
  const missingSeeds = DEFAULT_USERS.filter(
    (seed) => !existing.some((u) => u.email.toLowerCase() === seed.email.toLowerCase())
  );
  if (missingSeeds.length > 0) {
    const merged = [...existing, ...missingSeeds];
    await writeJson(KEYS.USERS, merged);
    return merged;
  }
  return existing;
}

export async function saveLocalUsers(users: StoredLocalUser[]): Promise<void> {
  await writeJson(KEYS.USERS, users);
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
  return existing;
}

export async function saveLocalRequests(requests: CheckupRequest[]): Promise<void> {
  await writeJson(KEYS.REQUESTS, requests);
}

export async function getLocalCertificates(): Promise<MedicalCertificate[]> {
  const existing = await readJson<MedicalCertificate[] | null>(KEYS.CERTIFICATES, null);
  if (existing === null) {
    await writeJson(KEYS.CERTIFICATES, DEFAULT_CERTIFICATES);
    return DEFAULT_CERTIFICATES;
  }
  return existing;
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
