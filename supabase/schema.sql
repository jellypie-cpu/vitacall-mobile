-- ============================================================================
-- VitaCall Mobile — Supabase Postgres Schema, RLS Policies & Storage Buckets
-- Run this entire script once in:
--   Supabase Dashboard -> SQL Editor -> New query -> Run
-- ============================================================================

-- 1. Non-exposed schema for internal RLS helper functions
create schema if not exists private;

-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 User Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'requester'
    check (role in ('requester', 'personnel', 'doctor', 'admin')),
  avatar_url text,
  signature_url text,
  availability_status text default 'available'
    check (availability_status in ('available', 'dispatched', 'day_off')),
  verification_status text default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  cor_file_name text,
  cor_file_path text,
  cor_submitted_at timestamptz,
  cor_rejection_reason text,
  student_id text,
  course_and_year text,
  boarding_house text,
  address text,
  landmark text,
  phone text,
  license_number text,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_verification_status on public.profiles(verification_status);

-- 2.2 Checkup Requests
create table if not exists public.checkup_requests (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  student_name text not null,
  student_id text not null,
  course_and_year text,
  boarding_house text,
  address text,
  landmark text,
  phone text,
  urgency text not null default 'mild'
    check (urgency in ('mild', 'moderate', 'high')),
  symptoms text[] not null default '{}',
  symptom_details text,
  temperature text,
  can_walk boolean default true,
  has_companion boolean default false,
  preferred_time text,
  status text not null default 'pending'
    check (status in (
      'pending',
      'assigned',
      'en_route',
      'in_progress',
      'awaiting_doctor_validation',
      'returned_to_nurse',
      'completed',
      'cancelled'
    )),
  assigned_to text,
  assigned_nurse_id uuid references public.profiles(id) on delete set null,
  nurse_findings jsonb,
  certificate_id text,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_checkup_requests_user_id on public.checkup_requests(user_id);
create index if not exists idx_checkup_requests_assigned_nurse_id on public.checkup_requests(assigned_nurse_id);
create index if not exists idx_checkup_requests_status on public.checkup_requests(status);
create index if not exists idx_checkup_requests_created_at on public.checkup_requests(created_at desc);

-- 2.3 Medical Certificates
create table if not exists public.medical_certificates (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  verification_code text not null unique,
  request_id text references public.checkup_requests(id) on delete set null,
  student_name text not null,
  student_id text,
  course_and_year text,
  boarding_house text,
  issued_at timestamptz,
  valid_until timestamptz,
  excused_dates text,
  diagnosis text,
  prescribed_medication text,
  recommendations text,
  issuer_name text,
  issuer_license text,
  approver_name text,
  approver_license text,
  approver_signature_url text,
  status text not null default 'draft'
    check (status in ('draft', 'valid', 'issued', 'revoked')),
  is_draft boolean not null default true,
  is_signed boolean not null default false,
  integrity_hash text,
  institution text default 'USTP Villanueva Campus',
  clinic_name text default 'USTP Villanueva Health Center',
  created_at timestamptz not null default now()
);

create index if not exists idx_medical_certificates_user_id on public.medical_certificates(user_id);
create index if not exists idx_medical_certificates_request_id on public.medical_certificates(request_id);
create index if not exists idx_medical_certificates_verification_code on public.medical_certificates(verification_code);

-- 2.4 Clinic Announcements
create table if not exists public.announcements (
  id text primary key,
  title text not null,
  message text not null,
  priority text not null default 'info'
    check (priority in ('info', 'warning', 'urgent', 'maintenance')),
  is_pinned boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_announcements_created_at on public.announcements(created_at desc);

-- 2.5 Actionable Notifications
create table if not exists public.notifications (
  id text primary key,
  target_role text check (target_role in ('requester', 'personnel', 'doctor', 'admin')),
  target_user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  request_id text,
  action_type text check (action_type in ('request', 'cor_review', 'cor_status')),
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_target_user_id on public.notifications(target_user_id);
create index if not exists idx_notifications_target_role on public.notifications(target_role);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

-- 3. INTERNAL HELPER FUNCTION (NOT EXPOSED VIA DATA API)
-- ----------------------------------------------------------------------------
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Auto-create profile row when a new user signs up via Supabase Auth
-- Always defaults role to 'requester' and verification_status to 'unverified'
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    name,
    email,
    role,
    verification_status,
    student_id,
    course_and_year,
    boarding_house,
    address,
    landmark,
    phone
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.email,
    'requester',
    'unverified',
    new.raw_user_meta_data ->> 'student_id',
    new.raw_user_meta_data ->> 'course_and_year',
    new.raw_user_meta_data ->> 'boarding_house',
    new.raw_user_meta_data ->> 'address',
    new.raw_user_meta_data ->> 'landmark',
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 4. GRANT API ROLE PRIVILEGES & ENABLE ROW-LEVEL SECURITY ON ALL TABLES
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.current_user_role() to authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.checkup_requests to authenticated;
grant select, insert, update on public.medical_certificates to authenticated;
grant select, insert, update on public.announcements to authenticated;
grant select, insert, update on public.notifications to authenticated;

alter table public.profiles enable row level security;
alter table public.checkup_requests enable row level security;
alter table public.medical_certificates enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;

-- 4.1 Profiles Policies
create policy "Users can view own profile; clinicians and admins can view profiles"
  on public.profiles for select
  to authenticated
  using (
    (select auth.uid()) = id
    or private.current_user_role() in ('doctor', 'admin')
    or (private.current_user_role() = 'personnel' and role in ('requester', 'doctor', 'personnel'))
  );

create policy "Users can update own non-privileged profile fields"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = private.current_user_role()
  );

create policy "Admins and doctors can update staff/student status"
  on public.profiles for update
  to authenticated
  using (private.current_user_role() in ('admin', 'doctor'))
  with check (private.current_user_role() in ('admin', 'doctor'));

-- 4.2 Checkup Requests Policies
create policy "Students view own requests; nurses view assigned; doctors/admins view all"
  on public.checkup_requests for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (private.current_user_role() = 'personnel' and assigned_nurse_id = (select auth.uid()))
    or private.current_user_role() in ('doctor', 'admin')
  );

create policy "Verified students can create own checkup requests"
  on public.checkup_requests for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'requester'
        and p.verification_status = 'verified'
    )
  );

create policy "Authorized roles can update checkup requests"
  on public.checkup_requests for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (private.current_user_role() = 'personnel' and assigned_nurse_id = (select auth.uid()))
    or private.current_user_role() in ('doctor', 'admin')
  )
  with check (
    (select auth.uid()) = user_id
    or (private.current_user_role() = 'personnel' and assigned_nurse_id = (select auth.uid()))
    or private.current_user_role() in ('doctor', 'admin')
  );

-- 4.3 Medical Certificates Policies
-- Drafts are hidden from students! Students only see their own signed/issued certificates.
create policy "Students view own signed certificates; clinicians and admins view all"
  on public.medical_certificates for select
  to authenticated
  using (
    (
      (select auth.uid()) = user_id
      and is_draft = false
      and is_signed = true
    )
    or private.current_user_role() in ('personnel', 'doctor', 'admin')
  );

create policy "Clinicians can create draft certificates"
  on public.medical_certificates for insert
  to authenticated
  with check (private.current_user_role() in ('personnel', 'doctor', 'admin'));

create policy "Clinicians can update certificates"
  on public.medical_certificates for update
  to authenticated
  using (private.current_user_role() in ('personnel', 'doctor', 'admin'))
  with check (private.current_user_role() in ('personnel', 'doctor', 'admin'));

-- 4.4 Announcements Policies
create policy "Authenticated users can view announcements"
  on public.announcements for select
  to authenticated
  using (true);

create policy "Admins can create and update announcements"
  on public.announcements for insert
  to authenticated
  with check (private.current_user_role() = 'admin');

create policy "Admins can update announcements"
  on public.announcements for update
  to authenticated
  using (private.current_user_role() = 'admin')
  with check (private.current_user_role() = 'admin');

-- 4.5 Notifications Policies
create policy "Users view notifications targeted to them or their role"
  on public.notifications for select
  to authenticated
  using (
    target_user_id = (select auth.uid())
    or target_role = private.current_user_role()
  );

create policy "Authenticated users can insert workflow notifications"
  on public.notifications for insert
  to authenticated
  with check (true);

create policy "Users can mark their own notifications as read"
  on public.notifications for update
  to authenticated
  using (
    target_user_id = (select auth.uid())
    or target_role = private.current_user_role()
  )
  with check (
    target_user_id = (select auth.uid())
    or target_role = private.current_user_role()
  );

-- 5. PRIVACY-SAFE PUBLIC QR CERTIFICATE VERIFICATION RPC
-- Strips diagnosis & prescribed_medication; only returns signed, non-draft certs.
-- ----------------------------------------------------------------------------
create or replace function public.verify_medical_certificate(p_code text)
returns table (
  id text,
  verification_code text,
  student_name text,
  student_id text,
  course_and_year text,
  issued_at timestamptz,
  valid_until timestamptz,
  excused_dates text,
  approver_name text,
  approver_license text,
  approver_signature_url text,
  status text,
  is_signed boolean,
  integrity_hash text,
  institution text,
  clinic_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    mc.id,
    mc.verification_code,
    mc.student_name,
    mc.student_id,
    mc.course_and_year,
    mc.issued_at,
    mc.valid_until,
    mc.excused_dates,
    mc.approver_name,
    mc.approver_license,
    mc.status,
    mc.is_signed,
    mc.integrity_hash,
    mc.institution,
    mc.clinic_name
  from public.medical_certificates mc
  where upper(mc.verification_code) = upper(trim(p_code))
    and mc.is_draft = false
    and mc.is_signed = true
  limit 1;
$$;

grant execute on function public.verify_medical_certificate(text) to anon, authenticated;

-- 6. STORAGE BUCKETS & POLICIES (COR PDFs + Profile Avatars)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values
  ('cor-documents', 'cor-documents', false, array['application/pdf'], 10485760),
  ('avatars', 'avatars', true, array['image/jpeg', 'image/png', 'image/webp'], 5242880)
on conflict (id) do nothing;

-- COR Documents: students manage their own folder (<user_id>/...); admins can read all
create policy "COR select own or admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'cor-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.current_user_role() = 'admin'
    )
  );

create policy "COR insert own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'cor-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "COR update own folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'cor-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'cor-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Avatars: anyone can view; users can upload/replace in their own folder (<user_id>/...)
create policy "Avatars public read"
  on storage.objects for select
  to public
  using (bucket_id = 'avatars');

create policy "Avatars insert own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Avatars update own folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 7. SEED INITIAL CLINIC ADVISORY
-- ----------------------------------------------------------------------------
insert into public.announcements (id, title, message, priority, is_pinned)
values (
  'ANN-1',
  'Seasonal Flu & Dengue Advisory for Boarding Houses',
  'Boarding students experiencing fever (>37.8°C) are advised to submit an off-site checkup request via VitaCall.',
  'info',
  true
)
on conflict (id) do nothing;
