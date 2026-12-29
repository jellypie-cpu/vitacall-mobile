export type UserRole = 'requester' | 'personnel' | 'doctor' | 'admin';
export type NurseAvailability = 'available' | 'dispatched' | 'day_off';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUri?: string;
  signatureUri?: string;
  availabilityStatus?: NurseAvailability;
  status?: string;
  verificationStatus?: 'unverified' | 'pending' | 'verified' | 'rejected';
  corFileName?: string;
  corFileUri?: string;
  corSubmittedAt?: string;
  corRejectionReason?: string;
  studentId?: string;
  courseAndYear?: string;
  boardingHouse?: string;
  address?: string;
  landmark?: string;
  phone?: string;
  licenseNumber?: string;
  title?: string;
}

export type UrgencyLevel = 'mild' | 'moderate' | 'high';

export type RequestStatus =
  | 'pending'
  | 'assigned'
  | 'en_route'
  | 'in_progress'
  | 'awaiting_doctor_validation'
  | 'returned_to_nurse'
  | 'completed'
  | 'cancelled';

export interface TimelineEntry {
  status: string;
  timestamp: string;
  by?: string;
  notes?: string;
}

export interface NurseFindings {
  bloodPressure?: string;
  temperature?: string;
  pulseRate?: string;
  observations: string;
  notes?: string;
  recordedBy: string;
  recordedAt: string;
}

export interface LocalNotification {
  id: string;
  targetRole?: UserRole;
  targetUserId?: string;
  title: string;
  message: string;
  requestId?: string;
  actionType?: 'request' | 'cor_review' | 'cor_status';
  createdAt: string;
  read: boolean;
}

export interface CheckupRequest {
  id: string;
  userId: string;
  studentName: string;
  studentId: string;
  courseAndYear?: string;
  boardingHouse?: string;
  address?: string;
  landmark?: string;
  phone?: string;
  urgency: UrgencyLevel | string;
  symptoms: string[];
  symptomDetails?: string;
  temperature?: string | number;
  canWalk?: boolean;
  hasCompanion?: boolean;
  preferredTime?: string;
  status: RequestStatus | string;
  assignedTo?: string | null;
  assignedNurseId?: string | null;
  nurseFindings?: NurseFindings;
  certificateId?: string | null;
  timeline?: TimelineEntry[];
  createdAt: string;
  completedAt?: string | null;
}

export interface MedicalCertificate {
  id: string;
  userId?: string;
  verificationCode: string;
  requestId?: string;
  studentName: string;
  studentId?: string;
  courseAndYear?: string;
  boardingHouse?: string;
  issuedAt?: string;
  validUntil?: string;
  excusedDates?: string;
  diagnosis?: string;
  prescribedMedication?: string;
  recommendations?: string;
  issuerName?: string;
  issuerLicense?: string;
  approverName?: string;
  approverLicense?: string;
  approverSignatureUri?: string;
  status: 'draft' | 'valid' | 'issued' | 'revoked' | string;
  isDraft?: boolean;
  isSigned?: boolean;
  integrityVerified?: boolean;
  integrityHash?: string;
  institution?: string;
  clinicName?: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: 'info' | 'warning' | 'urgent' | 'maintenance' | string;
  isPinned?: boolean;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  user: User;
  mustChangePassword?: boolean;
}

export interface VerifyCertificateResponse {
  verified: boolean;
  certificate?: MedicalCertificate;
  verifiedAt?: string;
  message?: string;
  tampered?: boolean;
}

export interface CreateCheckupPayload {
  urgency: UrgencyLevel;
  symptoms: string[];
  symptomDetails: string;
  temperature: string;
  canWalk: boolean;
  hasCompanion: boolean;
  preferredTime: string;
  boardingHouse: string;
  address: string;
  landmark: string;
  phone: string;
}

export interface RegisterPayload {
  name: string;
  studentId: string;
  email: string;
  password: string;
  courseAndYear: string;
  phone: string;
  boardingHouse: string;
  address: string;
  landmark: string;
  privacyConsent: boolean;
}
