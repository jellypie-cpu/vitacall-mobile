# VitaCall Mobile (IT 313 – Mobile Programming)

A **React Native (Expo SDK 58 + TypeScript)** mobile application for **VitaCall**, the USTP Villanueva Boarding Student Health Request and Monitoring System. Powered by **Supabase** (Authentication, Postgres with Row-Level Security, and Cloud Storage) with offline-safe `AsyncStorage` session persistence and deterministic offline Jest unit testing.

- **EAS Android APK Build:** https://expo.dev/accounts/jellypie-cpu/projects/vitacall-mobile/builds/a3dae726-de48-43ba-aec8-c6f56a80a2bc
- **Architecture & Trade-Offs:** [DECISIONS.md](DECISIONS.md)
- **Team Contribution Report:** [CONTRIBUTION_REPORT.md](CONTRIBUTION_REPORT.md)
- **Database Schema & RLS:** [supabase/schema.sql](supabase/schema.sql)

---

## Tech Stack
- **Framework:** React Native `0.88.2` + Expo SDK `58` + React `19.3.0` + TypeScript `~6.0.3` (`strict: true`, 0 `any` types)
- **Navigation:** React Navigation v7 (Typed Native Stack + Role-Based Bottom Tabs + Safe Area Insets)
- **State Management:** Zustand (`authStore`, `requestStore` with 60s in-memory query cache, `toastStore`, `confirmStore`)
- **Backend & Security:** Supabase (`@supabase/supabase-js` v2 — Auth, Postgres, Row-Level Security policies, Storage buckets `cor-documents` & `avatars`), `expo-crypto` (SHA-256 certificate integrity seals)
- **Device & Document APIs:** `expo-camera` (QR scanner), `expo-location` (boarding house GPS), `expo-image-picker` (profile photo & signature upload), `expo-document-picker` (COR PDF upload), `react-native-svg` (interactive Doctor Draw Signature pad & vector renderer), `react-native-qrcode-svg` (QR code generation), `expo-print` + `expo-sharing` (PDF & report export)
- **Testing & Build:** Jest + React Native Testing Library (**10 suites, 27 tests passing**), EAS Build (Android APK with custom icon & `expo-splash-screen`)

---

## Architecture Overview
```text
[Screens (UI)] ──▶ [Zustand Stores (Shared State + 60s Cache)] ──▶ [Services (authService, clinicalService, supabase)]
      │                                                                        │
      ├──▶ [Device APIs: Camera (QR), Location (GPS), ImagePicker, DocPicker]  ├──▶ [Supabase: Auth, Postgres + RLS, Storage]
      └──▶ [Documents & Drawing: SVG SignaturePad, QRCode, PDF & CSV Export]   └──▶ [expo-crypto: SHA-256 Certificate Seals]
```

### Core Clinical & Administrative Workflow
1. **Student Registration & COR Validation:** New students register and upload their Certificate of Registration (`.pdf`) to private Supabase Storage (`cor-documents`). The Clinic Director (Admin) previews the PDF via a secure signed URL and either approves or rejects with a required rejection reason.
2. **Off-Site Checkup Request:** Verified boarding students submit a checkup request (symptoms, urgency, temperature, optional GPS location).
3. **Doctor Digital Signature & Triage:** The Campus Physician saves a digital signature in Profile settings (interactive **Draw Signature** pad with Undo/Clear/Save/Cancel or image upload) and dispatches an available Campus Nurse from the live availability dropdown (`Available` / `Dispatched` / `Day Off`).
4. **Nurse On-Site Visit & Draft:** The Nurse marks **En Route** (automatically updating availability to `Dispatched` for both Nurse and Doctor), starts **In Progress**, records vitals/observations, and submits a Draft Certificate (hidden from students).
5. **Doctor Validation & SHA-256 Seal:** The Doctor either returns the draft to the Nurse with a correction note or signs & seals the official Medical Certificate with their saved digital signature, SHA-256 integrity hash, and scannable QR code.
6. **Student PDF Export & Public Verification:** Students download/share their signed Medical Certificate as a PDF. Anyone can verify authenticity via the Login screen's QR scanner or code lookup (privacy-safe RPC strips private diagnosis/medication).
7. **Admin Management & Reports:** Clinic Director views all Registered Accounts (with top-right **Add New Account** for Student, Nurse, Doctor, or Admin), validates COR PDFs, posts campus advisories, and exports daily/weekly/monthly/custom reports (PDF, Excel/CSV, Print).

---

## Screenshots
*(Add screenshots from your installed Android APK before final submission)*
- `docs/screenshots/login.png` — Login & Public QR Verification
- `docs/screenshots/dashboard.png` — Role-Based Dashboard (Bento UI, Notifications & Account Menu)
- `docs/screenshots/request-detail.png` — Clinical Progress, Nurse Dispatch & Doctor Validation
- `docs/screenshots/certificate.png` — Signed Medical Certificate with Physician Signature, QR Code & PDF Export

---

## Setup & Run Locally
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure Supabase:**
   - Copy `.env.example` to `.env` and fill in your Supabase URL and Publishable Key:
     ```env
     EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
     EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
     ```
   - Run [supabase/schema.sql](supabase/schema.sql) once in **Supabase Dashboard → SQL Editor** to create all 5 tables, explicit role grants, RLS policies, storage buckets (`cor-documents`, `avatars`), and the `verify_medical_certificate` RPC.
   - In **Supabase Dashboard → Authentication → Providers → Email**, disable **Confirm email** for instant dev/demo login.
3. **Verify TypeScript and automated tests:**
   ```bash
   npm run typecheck
   npm test
   ```
4. **Start Expo (Android, iOS, or Web):**
   ```bash
   npx expo start --clear
   ```
   - Press `w` for Web, `a` for Android Emulator, or scan the QR code with **Expo Go (SDK 58)**.
5. **Build an installable Android APK with EAS:**
   - Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in **Expo Dashboard → Project → Environment variables** (`preview`).
   - Run:
     ```bash
     eas build -p android --profile preview
     ```

---

## Demo Accounts
*(Accounts created in the live Supabase project for defense/demo — do not commit real passwords or secret keys.)*
- **Clinic Director (`admin`):** `[email: admin@ustp.edu.ph |password: Demo1234!]`
- **Campus Physician (`doctor`):** `[email: doctor@ustp.edu.ph |password: Demo1234!]`
- **Campus Nurse (`personnel`):** `[email: juliet@ustp.edu.ph |password: Demo1234!]`
- **Boarding Student (`requester`):** `[email: jelly@ustp.edu.ph |password: Demo1234!]`


---

