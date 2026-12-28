# Architectural Decisions & Trade-Offs (DECISIONS.md)

## 1. Backend: Standalone Firebase Auth + Cloud Firestore
- **Decision:** Connect the React Native app directly to Firebase Authentication and Cloud Firestore using environment-variable configuration (`EXPO_PUBLIC_FIREBASE_*`) and user-scoped `firestore.rules`.
- **Trade-off:** Eliminates the need to host or maintain a custom server, avoids server cold starts, and keeps user data isolated per authenticated UID via Firestore security rules.

## 2. State Management: Zustand
- **Decision:** Selected **Zustand** (`authStore`, `requestStore`).
- **Why:** Minimal boilerplate compared to Redux Toolkit, fine-grained selector subscriptions (avoiding Context API full-tree re-renders), and clean TypeScript support.

## 3. Device APIs: `expo-camera` & `expo-location`
- **Decision:** Implemented on-demand QR code scanning for certificate verification and optional GPS detection for boarding house checkup requests.
- **Why:** Permissions are requested only when tapped, and denial falls back cleanly to manual input plus a button to open device settings (`Linking.openSettings()`).

## 4. Performance Optimization (Before vs. After)
- **Optimizations Applied:**
  1. **Memoized list items (`React.memo`)** on `RequestCard`, `CertificateCard`, and `StatusBadge`, plus `useCallback` for `FlatList` `renderItem` and `keyExtractor`, and `FlatList` tuning (`initialNumToRender={6}`, `maxToRenderPerBatch={6}`, `windowSize={5}`, `removeClippedSubviews`).
  2. **60-second in-memory query caching** in `useRequestStore.fetchDashboardData()` with manual pull-to-refresh override (`forceRefresh = true`).
- **Before vs. After Evidence:**
  - *Before caching:* Every tab switch back to Dashboard triggered 3 parallel Firestore queries (~300–800 ms depending on network).
  - *After caching:* Switching tabs within 60 seconds serves cached state in **0 ms** (displayed live via the `Cache hits` counter in the Dashboard header), while pull-to-refresh fetches fresh Firestore data on demand.
