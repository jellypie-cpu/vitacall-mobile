# Architectural Decisions & Trade-Offs (DECISIONS.md)

## 1. Backend & Persistence: Supabase (Auth, Postgres + RLS, Storage)
- **Decision:** Use **Supabase** (`@supabase/supabase-js` v2) for authentication, relational data (`profiles`, `checkup_requests`, `medical_certificates`, `announcements`, `notifications`), and file storage (`cor-documents` private PDF bucket and `avatars` image bucket), configured via `EXPO_PUBLIC_*` environment variables ([src/services/supabase.ts](src/services/supabase.ts), [supabase/schema.sql](supabase/schema.sql)).
- **Why:** Provides real multi-device cloud synchronization, server-enforced Row-Level Security (RLS), and managed auth/storage without maintaining a custom Express/Node server.
- **Test Isolation Trade-off:** In Jest (`NODE_ENV === 'test'`), services automatically fall back to local `AsyncStorage` ([src/services/localDb.ts](src/services/localDb.ts)) so all 10 unit/integration test suites run fast, offline, and deterministically without mutating the live Supabase database.

## 2. Security & Role-Based Access Control (RLS)
- **Decision:** Every table in `public` has Row-Level Security enabled with explicit `GRANT` privileges for `authenticated` and an internal `private.current_user_role()` helper function in a non-exposed schema (never trusting user-editable `user_metadata` claims).
- **Privacy Enforcement:**
  - Students (`requester`) can only create requests after COR verification (`verification_status = 'verified'`) and can only view their own **signed, non-draft** certificates.
  - Nurses (`personnel`) can only view/update requests assigned to them (`assigned_nurse_id = auth.uid()`).
  - COR PDFs live in a **private** bucket (`cor-documents`) and are opened by Admins using short-lived 5-minute signed URLs (`createSignedUrl`).
  - Public QR verification runs through `public.verify_medical_certificate(p_code)` which strips private `diagnosis` and `prescribed_medication` fields and rejects drafts or revoked certificates.
- **Secrets Hygiene:** Only the public Supabase URL and Publishable Key are used in `.env` (gitignored) and EAS Environment Variables; no `service_role` or secret keys are ever shipped in the mobile client.

## 3. Doctor Digital Signature (Interactive SVG Pad + Image Upload)
- **Decision:** Built a custom cross-platform drawing pad ([src/components/SignaturePad.tsx](src/components/SignaturePad.tsx)) using `PanResponder` + `react-native-svg` (`<Path>`), paired with a unified renderer ([src/components/SignatureImage.tsx](src/components/SignatureImage.tsx)) supporting both SVG vector data URIs (`<SvgXml>`) and uploaded PNG/JPG images, with required **Save Signature / Cancel** confirmation.
- **Why:** Zero extra native dependencies (works identically on Android, iOS, and Web), stays crisp at any zoom level on in-app certificates and exported PDFs, and pauses parent `ScrollView` scrolling while actively drawing.

## 4. Certificate Integrity Seal, QR Code & PDF Export
- **Decision:** Signed medical certificates are sealed with a SHA-256 digest via `expo-crypto` ([src/utils/crypto.ts](src/utils/crypto.ts)) computed over canonical certificate fields (`verificationCode`, `studentName`, `diagnosis`, `excusedDates`, `validUntil`, `approverName`, `issuedAt`).
- **QR & PDF:** Signed certificates render a scannable QR code (`react-native-qrcode-svg` + `react-native-svg`) compatible with the in-app `expo-camera` scanner, and export a formatted PDF (including the physician's digital signature) via `expo-print` and `expo-sharing`.

## 5. State Management: Zustand vs. Redux Toolkit / Context API
- **Decision:** Selected **Zustand** (`authStore`, `requestStore`, `toastStore`, `confirmStore`).
- **Why:** Minimal boilerplate compared to Redux Toolkit, fine-grained selector subscriptions to avoid unnecessary full-tree re-renders, and clean TypeScript typing with zero `any` types.

## 6. Device APIs: Camera, Location, Image Picker & Document Picker
- **Decision:** Implemented on-demand permissions for QR scanning (`expo-camera`), boarding house GPS (`expo-location`), profile photo & signature upload (`expo-image-picker`), and COR PDF upload (`expo-document-picker`).
- **Why:** Permissions are requested only at the moment of user action, and permission denial falls back gracefully to manual entry or an informative alert.

## 7. Performance Optimizations Applied
- **Memoized list items (`React.memo`)** on `RequestCard`, `CertificateCard`, and `StatusBadge`, plus `useCallback` for `FlatList` `renderItem` and `keyExtractor`, and `FlatList` tuning (`initialNumToRender={6}`, `maxToRenderPerBatch={6}`, `windowSize={5}`, `removeClippedSubviews`).
- **60-second in-memory query cache** in `useRequestStore.fetchDashboardData()` with manual pull-to-refresh override (`forceRefresh = true`) to avoid redundant Supabase network fetches when switching tabs.
- **Before / After Measurement (Record on Target Device):**
  - *Before (Cold Supabase network fetch):* `[record ms on device]`
  - *After (60s in-memory cache hit):* `[record ms on device]`
