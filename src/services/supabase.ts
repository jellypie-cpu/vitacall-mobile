import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { NurseAvailability, User, UserRole } from '../types/models';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const supabaseKey = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

const isTestEnv =
  typeof process !== 'undefined' &&
  (process.env.NODE_ENV === 'test' || Boolean(process.env.JEST_WORKER_ID));

export const isSupabaseConfigured: boolean =
  !isTestEnv &&
  Boolean(supabaseUrl) &&
  Boolean(supabaseKey) &&
  !supabaseUrl.includes('YOUR_PROJECT_REF') &&
  !supabaseKey.includes('your_key_here');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/**
 * Non-persisting client used only when an Admin creates a new user account,
 * so the Admin's own active session is never overwritten.
 */
export function createEphemeralSupabaseClient(): SupabaseClient {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase is not configured.');
  }
  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase client is not initialized. Check your .env file.');
  }
  return supabase;
}

export interface ProfileRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar_url?: string | null;
  signature_url?: string | null;
  availability_status?: NurseAvailability | null;
  verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected' | null;
  cor_file_name?: string | null;
  cor_file_path?: string | null;
  cor_submitted_at?: string | null;
  cor_rejection_reason?: string | null;
  student_id?: string | null;
  course_and_year?: string | null;
  boarding_house?: string | null;
  address?: string | null;
  landmark?: string | null;
  phone?: string | null;
  license_number?: string | null;
  title?: string | null;
}

export function mapProfileRowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatarUri: row.avatar_url ?? undefined,
    signatureUri: row.signature_url ?? undefined,
    availabilityStatus: row.availability_status ?? undefined,
    verificationStatus: row.verification_status ?? undefined,
    corFileName: row.cor_file_name ?? undefined,
    corFileUri: row.cor_file_path ?? undefined,
    corSubmittedAt: row.cor_submitted_at ?? undefined,
    corRejectionReason: row.cor_rejection_reason ?? undefined,
    studentId: row.student_id ?? undefined,
    courseAndYear: row.course_and_year ?? undefined,
    boardingHouse: row.boarding_house ?? undefined,
    address: row.address ?? undefined,
    landmark: row.landmark ?? undefined,
    phone: row.phone ?? undefined,
    licenseNumber: row.license_number ?? undefined,
    title: row.title ?? undefined,
  };
}

/**
 * Upload a local file URI (Expo ImagePicker / DocumentPicker on native or web)
 * into a Supabase Storage bucket.
 */
export async function uploadUriToBucket(
  bucket: 'avatars' | 'cor-documents',
  objectPath: string,
  fileUri: string,
  contentType: string
): Promise<string> {
  const client = requireSupabase();
  const response = await fetch(fileUri);
  const arrayBuffer = await response.arrayBuffer();

  const { error } = await client.storage.from(bucket).upload(objectPath, arrayBuffer, {
    contentType,
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || `Failed to upload file to ${bucket}.`);
  }

  if (bucket === 'avatars') {
    const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
    return `${data.publicUrl}?t=${Date.now()}`;
  }

  return objectPath;
}
