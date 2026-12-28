# VitaCall Mobile (IT 313 – Mobile Programming)

A standalone **React Native (Expo + TypeScript)** mobile application for boarding students to request off-site health checkups, track checkup status, view medical certificates, and verify certificate QR codes. Built exclusively for **IT 313 – Mobile Programming** using **Firebase Auth** and **Cloud Firestore**.

---

## Tech Stack
- **Framework:** React Native + Expo SDK 52 + TypeScript (`strict: true`)
- **Navigation:** React Navigation v7 (Typed Native Stack + Bottom Tabs)
- **State Management:** Zustand (`authStore`, `requestStore` with 60s query cache)
- **Backend:** Firebase Authentication + Cloud Firestore (with user-scoped `firestore.rules`)
- **Device APIs:** `expo-camera` (QR certificate scanner), `expo-location` (boarding house GPS detection)
- **Testing & Build:** Jest + React Native Testing Library, EAS Build (Android APK)

---

## Architecture Overview
```text
[Screens (UI)] ──▶ [Zustand Stores (Shared State + 60s Cache)] ──▶ [Firebase Services] ──▶ [Firebase Auth & Cloud Firestore]
      │
      └──▶ [Device APIs: expo-camera (QR Scan) & expo-location (GPS)]
```

---

## Setup & Run Locally
1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com), enable **Email/Password Authentication** and **Cloud Firestore**, and publish the rules in `firestore.rules`.
2. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:
   ```bash
   cp .env.example .env
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Verify TypeScript and automated tests:
   ```bash
   npm run typecheck
   npm test
   ```
5. Start Expo or build an installable APK with EAS:
   ```bash
   npx expo start
   npx eas build -p android --profile preview
   ```

---

## Demo Account (for Grading / Video Recording)
- Create a demo student account directly via the **Register** screen or Firebase Console (do not display real passwords or API keys in the video).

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
