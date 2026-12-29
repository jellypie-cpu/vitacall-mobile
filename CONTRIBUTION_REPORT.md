# Team Contribution Report

## Member Summary
| Member Name | Role | GitHub Username | Assigned Modules / Features | Pull Requests / Commits |
|---|---|---|---|---|
| `[Your Name]` | Team Leader | `@[your-github]` | Supabase setup (`schema.sql`, RLS, Storage, `supabase.ts`), Admin workflows (`AdminCorScreen` with PDF viewer & rejection modal, `AdminUsersScreen`, `AdminReportsScreen`), Doctor workflows (triage, nurse dropdown, `SignaturePad` draw/upload, validation & SHA-256 sign-off), responsive theme, EAS Android APK build & custom splash screen | `[Link to PRs / commits]` |
| Nina | Member | `@[nina-github]` | Student onboarding (`LoginScreen`, `RegisterScreen` validation, COR PDF upload via `expo-document-picker`), Student Dashboard & filters (`DashboardScreen`), Off-site Checkup Request (`RequestCheckupScreen` with `expo-location` GPS permission handling), Student Certificates view & PDF export | `[Link to PRs / commits]` |
| Angel | Member | `@[angel-github]` | Campus Nurse workflow (`RequestDetailScreen` En Route → `Dispatched` shared-state sync → In Progress → clinical vitals & draft submission), `ProfileScreen` (read-only edit icon, photo Save/Cancel, nurse availability), Public QR Certificate Verification (`VerifyQRScreen` with `expo-camera` allowed/denied handling), Jest automated test suites | `[Link to PRs / commits]` |

---

## Task Tracking Record
| Task / Deliverable | Owner | Status |
|---|---|---|
| Project setup, Expo SDK 58, typed React Navigation v7 & Zustand stores | `[Your Name]` | Completed |
| Supabase Postgres schema, RLS policies, Storage buckets & `verify_medical_certificate` RPC | `[Your Name]` | Completed |
| Student registration, form validation & COR `.pdf` upload | Nina | Completed |
| Admin COR Validation (`View PDF`, Approve / Reject with reason), User Management & Reports | `[Your Name]` | Completed |
| Student Off-Site Checkup Request form + `expo-location` GPS (allowed & denied) | Nina | Completed |
| Doctor Digital Signature (`SignaturePad` draw + upload), Nurse availability dropdown & Sign-Off | `[Your Name]` | Completed |
| Nurse Dispatch (`En Route` / `Dispatched` sync, `In Progress`, vitals & draft certificate) | Angel | Completed |
| Profile screen (Edit icon, Save/Cancel photo) & Public QR Verification (`expo-camera`) | Angel | Completed |
| Automated Jest test suite (10 suites, 27 tests) & `tsc --noEmit` (0 errors, 0 `any`) | Angel & `[Your Name]` | Completed |
| EAS Android APK build (`preview`) with custom app icon & splash screen | `[Your Name]` | Completed |
| Documentation (`README.md`, `DECISIONS.md`, `CONTRIBUTION_REPORT.md`) & Final Demo Video | All Members | Ready for Video Timestamps |

> **Note:** Replace the `[bracketed]` placeholders with your exact names, GitHub handles, and PR links before final submission so they match **GitHub Insights → Contributors** and Forms B & C.
