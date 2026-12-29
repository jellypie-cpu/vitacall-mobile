import {
  getLocalNotifications,
  getLocalSessionUid,
  getLocalUsers,
  saveLocalNotifications,
  saveLocalUsers,
  setLocalSessionUid,
  StoredLocalUser,
} from './localDb';
import {
  createEphemeralSupabaseClient,
  isSupabaseConfigured,
  mapProfileRowToUser,
  ProfileRow,
  requireSupabase,
  uploadUriToBucket,
} from './supabase';
import { generateSalt, hashPassword, verifyPassword } from '../utils/crypto';
import { RegisterPayload, User, UserRole } from '../types/models';

export interface AdminCreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  studentId?: string;
  courseAndYear?: string;
  boardingHouse?: string;
  address?: string;
  phone?: string;
  licenseNumber?: string;
  title?: string;
}

function stripCredentials(u: StoredLocalUser): User {
  const { passwordHash: _h, passwordSalt: _s, password: _p, ...safe } = u;
  return safe;
}

async function fetchProfileOrThrow(userId: string): Promise<User> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'User profile not found in Supabase.');
  }
  return mapProfileRowToUser(data as ProfileRow);
}

export async function loginUser(email: string, password: string): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(
        error?.message || 'Invalid email or password. Register a new account if you are a new user.'
      );
    }
    return fetchProfileOrThrow(data.user.id);
  }

  const users = await getLocalUsers();
  const found = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!found) {
    throw new Error('Invalid email or password. Register a new account if you are a new user.');
  }
  const ok = await verifyPassword(password, found.passwordSalt, found.passwordHash);
  if (!ok) {
    throw new Error('Invalid email or password. Register a new account if you are a new user.');
  }
  await setLocalSessionUid(found.id);
  return stripCredentials(found);
}

export async function registerStudent(payload: RegisterPayload): Promise<User> {
  const cleanEmail = payload.email.trim().toLowerCase();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          name: payload.name.trim(),
          student_id: payload.studentId.trim(),
          course_and_year: payload.courseAndYear.trim() || 'BSIT',
          phone: payload.phone.trim(),
          boarding_house: payload.boardingHouse.trim(),
          address: payload.address.trim(),
          landmark: payload.landmark.trim(),
        },
      },
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Registration failed.');
    }
    if (!data.session) {
      throw new Error(
        'Account created! Please check your email to confirm your account, or disable Email Confirmation in Supabase Auth settings for instant login.'
      );
    }
    return fetchProfileOrThrow(data.user.id);
  }

  const users = await getLocalUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists on this device.');
  }

  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword(payload.password, passwordSalt);

  const newUser: StoredLocalUser = {
    id: `USR-${Date.now()}`,
    name: payload.name.trim(),
    email: cleanEmail,
    passwordSalt,
    passwordHash,
    role: 'requester',
    verificationStatus: 'unverified',
    studentId: payload.studentId.trim(),
    courseAndYear: payload.courseAndYear.trim() || 'BSIT',
    phone: payload.phone.trim(),
    boardingHouse: payload.boardingHouse.trim(),
    address: payload.address.trim(),
    landmark: payload.landmark.trim(),
  };

  await saveLocalUsers([newUser, ...users]);
  await setLocalSessionUid(newUser.id);
  return stripCredentials(newUser);
}

export async function submitCorVerification(
  uid: string,
  corFile: { fileName: string; fileUri: string }
): Promise<User> {
  const cleanName = corFile.fileName.trim();
  const cleanUri = corFile.fileUri.trim();
  if (!cleanName || !cleanUri) {
    throw new Error('Please upload your Certificate of Registration (COR) PDF file.');
  }
  if (!cleanName.toLowerCase().endsWith('.pdf')) {
    throw new Error('Only PDF files (.pdf) are accepted for Certificate of Registration.');
  }

  const now = new Date().toISOString();

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const safeFileName = cleanName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${uid}/${Date.now()}-${safeFileName}`;

    await uploadUriToBucket('cor-documents', storagePath, cleanUri, 'application/pdf');

    const { data, error } = await client
      .from('profiles')
      .update({
        cor_file_name: cleanName,
        cor_file_path: storagePath,
        cor_submitted_at: now,
        cor_rejection_reason: null,
        verification_status: 'pending',
        updated_at: now,
      })
      .eq('id', uid)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to save COR submission.');
    }

    const updatedUser = mapProfileRowToUser(data as ProfileRow);
    await client.from('notifications').insert({
      id: `NOTIF-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      target_role: 'admin',
      title: 'COR PDF Submitted',
      message: `${updatedUser.name} uploaded ${cleanName} for verification.`,
      action_type: 'cor_review',
      read: false,
      created_at: now,
    });

    return updatedUser;
  }

  const users = await getLocalUsers();
  let updated: StoredLocalUser | null = null;
  const next = users.map((u) => {
    if (u.id !== uid) return u;
    updated = {
      ...u,
      corFileName: cleanName,
      corFileUri: cleanUri,
      corSubmittedAt: now,
      verificationStatus: 'pending',
    };
    return updated;
  });
  if (!updated) throw new Error('User account not found.');
  await saveLocalUsers(next);

  const existingNotifs = await getLocalNotifications();
  const studentName = (updated as StoredLocalUser).name;
  await saveLocalNotifications(
    [
      {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        targetRole: 'admin' as const,
        title: 'COR PDF Submitted',
        message: `${studentName} uploaded ${cleanName} for verification.`,
        actionType: 'cor_review' as const,
        createdAt: now,
        read: false,
      },
      ...existingNotifs,
    ].slice(0, 50)
  );

  return stripCredentials(updated);
}

export async function getCorDocumentSignedUrl(corFileUri: string): Promise<string> {
  if (!corFileUri) {
    throw new Error('No COR PDF file path found for this student.');
  }
  if (corFileUri.startsWith('http://') || corFileUri.startsWith('https://')) {
    return corFileUri;
  }
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client.storage
      .from('cor-documents')
      .createSignedUrl(corFileUri, 300);
    if (error || !data?.signedUrl) {
      throw new Error(error?.message || 'Unable to generate secure link for this COR PDF.');
    }
    return data.signedUrl;
  }
  return corFileUri;
}

export async function reviewStudentVerification(
  studentUid: string,
  decision: 'verified' | 'rejected',
  reason?: string
): Promise<User> {
  const cleanReason = reason?.trim();
  if (decision === 'rejected' && !cleanReason) {
    throw new Error('Please provide a reason for rejecting this COR.');
  }

  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const now = new Date().toISOString();
    const { data, error } = await client
      .from('profiles')
      .update({
        verification_status: decision,
        cor_rejection_reason: decision === 'rejected' ? cleanReason : null,
        updated_at: now,
      })
      .eq('id', studentUid)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Student account not found.');
    }

    await client.from('notifications').insert({
      id: `NOTIF-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      target_user_id: studentUid,
      title:
        decision === 'verified'
          ? 'COR Verified — Ready to Request'
          : 'COR Verification Rejected',
      message:
        decision === 'verified'
          ? 'Your Certificate of Registration has been approved by the Clinic Director. You can now submit checkup requests.'
          : `Rejected: ${cleanReason}`,
      action_type: 'cor_status',
      read: false,
      created_at: now,
    });

    return mapProfileRowToUser(data as ProfileRow);
  }

  const users = await getLocalUsers();
  let updated: StoredLocalUser | null = null;
  const next = users.map((u) => {
    if (u.id !== studentUid) return u;
    updated = {
      ...u,
      verificationStatus: decision,
      corRejectionReason: decision === 'rejected' ? cleanReason : undefined,
    };
    return updated;
  });
  if (!updated) throw new Error('Student account not found.');
  await saveLocalUsers(next);

  const existingNotifs = await getLocalNotifications();
  await saveLocalNotifications(
    [
      {
        id: `NOTIF-${Date.now().toString().slice(-6)}`,
        targetUserId: studentUid,
        title:
          decision === 'verified'
            ? 'COR Verified — Ready to Request'
            : 'COR Verification Rejected',
        message:
          decision === 'verified'
            ? 'Your Certificate of Registration has been approved by the Clinic Director. You can now submit checkup requests.'
            : `Rejected: ${cleanReason}`,
        actionType: 'cor_status' as const,
        createdAt: new Date().toISOString(),
        read: false,
      },
      ...existingNotifs,
    ].slice(0, 50)
  );

  return stripCredentials(updated);
}

export async function getStoredLocalUser(): Promise<User | null> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return null;
    try {
      return await fetchProfileOrThrow(data.user.id);
    } catch {
      return null;
    }
  }

  const uid = await getLocalSessionUid();
  if (!uid) return null;
  const users = await getLocalUsers();
  const found = users.find((u) => u.id === uid);
  return found ? stripCredentials(found) : null;
}

export async function updateUserProfile(uid: string, updates: Partial<User>): Promise<User> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    let finalAvatarUrl = updates.avatarUri;
    let finalSignatureUrl = updates.signatureUri;

    if (
      finalAvatarUrl &&
      !finalAvatarUrl.startsWith('http://') &&
      !finalAvatarUrl.startsWith('https://')
    ) {
      finalAvatarUrl = await uploadUriToBucket(
        'avatars',
        `${uid}/avatar.jpg`,
        finalAvatarUrl,
        'image/jpeg'
      );
    }

    if (
      finalSignatureUrl &&
      !finalSignatureUrl.startsWith('http://') &&
      !finalSignatureUrl.startsWith('https://') &&
      !finalSignatureUrl.startsWith('data:image/svg+xml')
    ) {
      finalSignatureUrl = await uploadUriToBucket(
        'avatars',
        `${uid}/signature.png`,
        finalSignatureUrl,
        'image/png'
      );
    }

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.name !== undefined) patch.name = updates.name;
    if (finalAvatarUrl !== undefined) patch.avatar_url = finalAvatarUrl;
    if (finalSignatureUrl !== undefined) patch.signature_url = finalSignatureUrl;
    if (updates.availabilityStatus !== undefined) {
      patch.availability_status = updates.availabilityStatus;
    }
    if (updates.phone !== undefined) patch.phone = updates.phone;
    if (updates.courseAndYear !== undefined) patch.course_and_year = updates.courseAndYear;
    if (updates.boardingHouse !== undefined) patch.boarding_house = updates.boardingHouse;
    if (updates.address !== undefined) patch.address = updates.address;
    if (updates.landmark !== undefined) patch.landmark = updates.landmark;
    if (updates.licenseNumber !== undefined) patch.license_number = updates.licenseNumber;
    if (updates.title !== undefined) patch.title = updates.title;

    const { data, error } = await client
      .from('profiles')
      .update(patch)
      .eq('id', uid)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Failed to update profile.');
    }
    return mapProfileRowToUser(data as ProfileRow);
  }

  const users = await getLocalUsers();
  const updatedList = users.map((u) => (u.id === uid ? { ...u, ...updates } : u));
  await saveLocalUsers(updatedList);
  const updated = updatedList.find((u) => u.id === uid);
  if (!updated) throw new Error('User profile not found.');
  return stripCredentials(updated);
}

export async function logoutUser(): Promise<void> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    await client.auth.signOut();
    return;
  }
  await setLocalSessionUid(null);
}

export async function fetchAllUsers(): Promise<User[]> {
  if (isSupabaseConfigured) {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message || 'Unable to load users.');
    }
    return (data ?? []).map((row) => mapProfileRowToUser(row as ProfileRow));
  }

  const users = await getLocalUsers();
  return users.map(stripCredentials);
}

export async function createUserByAdmin(payload: AdminCreateUserPayload): Promise<User> {
  const cleanEmail = payload.email.trim().toLowerCase();

  if (isSupabaseConfigured) {
    const adminClient = requireSupabase();
    const tempClient = createEphemeralSupabaseClient();

    const { data: signUpData, error: signUpError } = await tempClient.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          name: payload.name.trim(),
          student_id: payload.studentId?.trim() || null,
          course_and_year: payload.courseAndYear?.trim() || null,
          boarding_house: payload.boardingHouse?.trim() || null,
          address: payload.address?.trim() || null,
          phone: payload.phone?.trim() || null,
        },
      },
    });

    if (signUpError || !signUpData.user) {
      throw new Error(signUpError?.message || 'Failed to create user account.');
    }

    const { data: updatedProfile, error: updateError } = await adminClient
      .from('profiles')
      .update({
        name: payload.name.trim(),
        role: payload.role,
        verification_status: payload.role === 'requester' ? 'verified' : null,
        availability_status: payload.role === 'personnel' ? 'available' : null,
        student_id: payload.studentId?.trim() || null,
        course_and_year: payload.courseAndYear?.trim() || null,
        boarding_house: payload.boardingHouse?.trim() || null,
        address: payload.address?.trim() || null,
        phone: payload.phone?.trim() || null,
        license_number: payload.licenseNumber?.trim() || null,
        title: payload.title?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', signUpData.user.id)
      .select('*')
      .single();

    if (updateError || !updatedProfile) {
      throw new Error(updateError?.message || 'User created, but role update failed.');
    }

    return mapProfileRowToUser(updatedProfile as ProfileRow);
  }

  const users = await getLocalUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword(payload.password, passwordSalt);

  const prefix =
    payload.role === 'personnel'
      ? 'USR-NURSE'
      : payload.role === 'doctor'
      ? 'USR-DOC'
      : payload.role === 'admin'
      ? 'USR-ADM'
      : 'USR-STU';

  const newUser: StoredLocalUser = {
    id: `${prefix}-${Date.now().toString().slice(-6)}`,
    name: payload.name.trim(),
    email: cleanEmail,
    passwordSalt,
    passwordHash,
    role: payload.role,
    verificationStatus: payload.role === 'requester' ? 'verified' : undefined,
    studentId: payload.studentId?.trim() || undefined,
    courseAndYear: payload.courseAndYear?.trim() || undefined,
    boardingHouse: payload.boardingHouse?.trim() || undefined,
    address: payload.address?.trim() || undefined,
    phone: payload.phone?.trim() || undefined,
    licenseNumber: payload.licenseNumber?.trim() || undefined,
    title: payload.title?.trim() || undefined,
  };

  await saveLocalUsers([newUser, ...users]);
  return stripCredentials(newUser);
}
