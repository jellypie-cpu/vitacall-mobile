# Architectural Decisions & Trade-Offs (DECISIONS.md)

## 1. Reusing the VitaCall Express + Cloud Firestore REST API
- **Decision:** Keep all clinical business logic, RBAC enforcement, AES-256-GCM encryption, HMAC-SHA256 certificate hashing, and Cloud Firestore access on the existing Node.js/Express server, and consume it via `Authorization: Bearer <jwt>`.
- **Trade-off:** Requires network connectivity to reach the Render-hosted API (cold start on free tier), but guarantees zero secret keys or database credentials in the mobile APK and maintains 100% parity with the web portal.

## 2. State Management: Zustand vs. Redux Toolkit / Context API
- **Decision:** Selected **Zustand** (`authStore`, `requestStore`).
- **Why:** Minimal boilerplate compared to Redux Toolkit, fine-grained selector subscriptions (avoiding Context API full-tree re-renders), and clean TypeScript support.

## 3. Secure Token Storage: `expo-secure-store` vs. `AsyncStorage`
- **Decision:** Store the session JWT in `expo-secure-store` (Android Keystore / iOS Keychain).
- **Why:** VitaCall handles sensitive student health data protected under RA 10173; plain `AsyncStorage` is unencrypted.

## 4. Device APIs: `expo-camera` & `expo-location`
- **Decision:** Implemented on-demand QR code scanning for public certificate verification and optional GPS detection for boarding house checkup requests.
- **Why:** Both features solve real boarding-student and faculty tasks; permissions are requested only when tapped, and denial falls back cleanly to manual input plus a link to device settings.

## 5. Performance Optimization (Before vs. After)
- **Optimizations Applied:**
  1. **Memoized list items (`React.memo`)** on `RequestCard`, `CertificateCard`, and `StatusBadge`, plus `useCallback` for `FlatList` `renderItem` and `keyExtractor`, and `FlatList` tuning (`initialNumToRender={6}`, `maxToRenderPerBatch={6}`, `windowSize={5}`, `removeClippedSubviews`).
  2. **60-second in-memory query caching** in `useRequestStore.fetchDashboardData()` with manual pull-to-refresh override (`forceRefresh = true`).
- **Before vs. After Evidence:**
  - *Before caching:* Every tab switch back to Dashboard triggered 3 parallel REST calls (~350–900 ms depending on network).
  - *After caching:* Switching tabs within 60 seconds serves cached state in **0 ms** (displayed live via the `Cache hits` counter in the Dashboard header), while pull-to-refresh fetches fresh server data on demand.
