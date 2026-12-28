# VitaCall Mobile (IT 313 – Mobile Programming)

A **React Native (Expo + TypeScript)** mobile client for **VitaCall**, the USTP Villanueva Boarding Student Health Request and Monitoring System. It connects directly to the live **VitaCall Node.js + Express + Cloud Firestore REST API** using Bearer JWT authentication stored in `expo-secure-store`.

---

## Tech Stack
- **Framework:** React Native + Expo SDK 58 + TypeScript (`strict: true`)
- **Navigation:** React Navigation v7 (Typed Native Stack + Bottom Tabs)
- **State Management:** Zustand (`authStore`, `requestStore` with 60s query caching)
- **Backend / API:** Existing VitaCall Express REST API + Google Cloud Firestore (AES-256-GCM encrypted at rest)
- **Device APIs:** `expo-camera` (QR certificate scanner), `expo-location` (boarding house GPS auto-detect), `expo-secure-store` (encrypted token storage)
- **Testing & Build:** Jest + React Native Testing Library, EAS Build (Android APK)

---

## Architecture Overview
```text
[Screens (UI)] ──▶ [Zustand Stores (Shared State + 60s Cache)] ──▶ [Services (REST API + SecureStore)] ──▶ [VitaCall Express API + Cloud Firestore]
      │
      └──▶ [Device APIs: expo-camera (QR Scan) & expo-location (GPS)]
```

---

## Setup & Run Locally
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Verify TypeScript and automated tests:
   ```bash
   npm run typecheck
   npm test
   ```
4. Start Expo or build an installable APK with EAS:
   ```bash
   npx expo start
   npx eas build -p android --profile preview
   ```

---

## Demo Account (for Grading / Video Recording)
- **Backend URL:** `https://vitacall-ustp-villanueva.onrender.com`
- **Student Demo:** Use a registered boarding student demo account from your deployed VitaCall portal (do not display real passwords in the video).
- **Public Verification Sample Code:** `USTP-VC-98421` (or any signed certificate QR code from your live portal).

---

## Functionality Log (Update Timestamps After Recording)
| Functionality | Shown at (mm:ss) | Presented by |
|---|---|---|
| Team & App Introduction | 00:00 | Member 1 |
| Clean Start (APK icon, splash, signed-out state) | 01:00 | Member 1 |
| Student Sign Up & Form Validation | 01:30 | Member 1 |
| Sign In & Dashboard (Loading, Empty, Shared State) | 03:00 | Member 2 |
| Request Off-Site Checkup + GPS Permission (Allowed & Denied) | 05:00 | Member 2 |
| Persistence Check (Close & Reopen App) + Airplane Mode Error & Retry | 07:30 | Member 2 |
| Certificates List & Certificate Detail (Typed Route Params) | 09:30 | Member 3 |
| QR Certificate Scanner (`expo-camera` Permission Allowed & Denied) | 11:00 | Member 3 |
| Automated Tests (`npm test`), Type Check (`npm run typecheck`), Performance Optimization | 13:30 | Member 1 |
| EAS Build Page & GitHub Repository / Contributors | 16:00 | Member 1 |
| Known Limitations & Future Features | 18:00 | All Members |
