<div align="center">
  <img src="./assets/app-logo.png" alt="PrepTrack Logo" width="96" height="96" />
  <h1>PrepTrack</h1>
  <p><strong>Exam & Assignment Countdown and Study Checklist Mobile App</strong></p>
  <p>Built with React Native, Expo, TypeScript, NativeWind, and Firebase for <strong>ITS 2127 — Advanced Mobile Developer</strong>.</p>

  <p>
    <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo" alt="Expo SDK 58" />
    <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=flat-square&logo=react" alt="React Native" />
    <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=flat-square&logo=firebase" alt="Firebase" />
    <img src="https://img.shields.io/badge/Tailwind-NativeWind-06B6D4?style=flat-square&logo=tailwindcss" alt="NativeWind" />
  </p>
</div>

---

## Overview

PrepTrack helps university and college students stay on top of upcoming exams and assignments. It provides live real-time countdown timers, interactive study checklists with progress tracking, local deadline reminders, and a clean light/dark theme interface backed by Firebase.

---

## Key Features

### Authentication & Security

- Email and password registration and login with form validation
- Forgot password flow with email reset link delivery
- Native Google Sign-In support for Android builds (`@react-native-google-signin/google-signin`)
- Auth-guarded routes and user-scoped Cloud Firestore security rules (`firestore.rules`)

### Home Dashboard

- Time-of-day greeting (`Good Morning / Afternoon / Evening / Night`)
- Status alert banner for overdue and upcoming deadlines (within 48 hours)
- Live segmented countdown (`DAYS / HRS / MIN / SEC`) for the nearest deadline
- Quick actions (`+ New Exam`, `+ Assignment`, `All Items`) and overall checklist progress
- In-app notifications drawer listing active alerts and recent reminders

### Deadlines & Study Checklists

- Full Create, Read, Update, and Delete (CRUD) synced in real time via Firestore `onSnapshot`
- Virtualized `FlatList` rendering with search and filter tabs (`All`, `Exams`, `Assignments`, `Urgent`, `Completed`)
- Priority levels (`High`, `Medium`, `Low`), optional notes/venue, and interactive calendar date picker
- Expandable study checklists per deadline with completion progress bars

### Focus Study Timer
- Pomodoro & Deep Study presets (`25m Focus`, `50m Deep`, `5m Break`)
- Link study sessions directly to any pending exam or assignment
- Daily focus minutes counter and recent session history with completion alerts

### Profile & Personalization

- Profile photo upload from Gallery or Camera (`expo-image-picker`)
- Editable display name and completion rate statistics
- Appearance selector (`Auto`, `Light`, `Dark`) synced with system theme
- Reminder notification toggle, password reset trigger, and bulk clear for completed deadlines

---

## Tech Stack

| Layer             | Technology                                                |
| ----------------- | --------------------------------------------------------- |
| Mobile Framework  | React Native, Expo SDK 58, Expo Router (Stack & Tabs)     |
| Language          | TypeScript                                                |
| Styling & Icons   | NativeWind (Tailwind CSS), Material Icons                 |
| Authentication    | Firebase Auth (Email/Password & Google Sign-In)           |
| Database          | Cloud Firestore (real-time user-scoped collections)       |
| Device APIs       | `expo-notifications`, `expo-image-picker`, `AsyncStorage` |
| Build & Packaging | EAS Build (`com.chathunga.preptrack`, Android `.apk`)     |

---

## Project Structure

```text
├── app.json                       # Expo config, app icon, splash & plugins
├── eas.json                       # EAS Build profiles (development, preview, production)
├── firestore.rules                # User-scoped Cloud Firestore security rules
├── .env.example                   # Environment variable template
└── src/
    ├── app/
    │   ├── _layout.tsx            # Root Stack & context providers
    │   ├── index.tsx              # Auth-aware entry redirect
    │   ├── (auth)/
    │   │   ├── _layout.tsx        # Auth Stack navigator
    │   │   ├── login.tsx          # Sign in, Forgot Password & Google Sign-In
    │   │   └── register.tsx       # Account creation with full name
    │   └── (dashboard)/
    │       ├── _layout.tsx        # Protected bottom Tab navigator
    │       ├── home.tsx           # Dashboard, live countdown & notifications
    │       ├── deadlines.tsx      # Deadlines FlatList CRUD & checklists
    │       ├── focus.tsx          # Pomodoro study timer & session log
    │       └── profile.tsx        # Avatar picker, stats, theme & settings
    ├── components/
    │   └── CalendarPickerModal.tsx
    ├── context/
    │   ├── AuthContext.tsx
    │   ├── LoaderContext.tsx
    │   └── ThemeContext.tsx
    ├── hooks/
    │   ├── useLoader.ts
    │   └── userAuth.ts
    ├── services/
    │   ├── auth.service.ts
    │   ├── deadline.service.ts
    │   ├── firebase.ts
    │   ├── focus.service.ts
    │   └── notification.service.ts
    ├── types/
    │   └── deadline.ts
    └── utils/
        ├── date.ts
        └── error.ts
```

---

## Getting Started

### 1. Install Dependencies

```bash
git clone https://github.com/chathunga2007/ITS2127-PrepTrack-Exam-Assignment-Tracker-Mobile-App.git
cd ITS2127-PrepTrack-Exam-Assignment-Tracker-Mobile-App
npm install
```

### 2. Configure Environment Variables

Create a `.env` file based on `.env.example`:

```env
EXPO_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key_here
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_google_web_client_id_here.apps.googleusercontent.com
```

### 3. Firebase Setup

1. In the Firebase Console, enable **Email/Password** and **Google** under **Authentication → Sign-in method**.
2. Create a **Cloud Firestore** database and publish the rules from `firestore.rules`.
3. For Google Sign-In in Android APK builds, add the Android app (`com.chathunga.preptrack`) and your EAS SHA-1 fingerprint (`npx eas-cli@latest credentials`) under **Project Settings → Your Apps**.

### 4. Run Locally

```bash
npx expo start
```

---

## Building the Android APK

1. Add `EXPO_PUBLIC_FIREBASE_API_KEY` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to your EAS project environment variables.
2. Run the preview build:

```bash
npx eas-cli@latest build --platform android --profile preview
```

---

## Project & Author Details

| Field                 | Details                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Application Name**  | PrepTrack — Exam & Assignment Countdown and Study Checklist Mobile App                                                                        |
| **Module / Course**   | ITS 2127 — Advanced Mobile Developer (Semester 03 Final Coursework)                                                                           |
| **Institute**         | Institute of Software Engineering (IJSE)                                                                                                      |
| **Android Package**   | `com.chathunga.preptrack`                                                                                                                     |
| **EAS Project ID**    | `f7e35f5a-c994-481f-b7f1-d96c68234067`                                                                                                        |
| **Release Version**   | `v1.0.0` (Android APK)                                                                                                                        |
| **Developer**         | Chathunga Bimsara (`@chathunga2007`)                                                                                                          |
| **GitHub Repository** | [ITS2127-PrepTrack-Exam-Assignment-Tracker-Mobile-App](https://github.com/chathunga2007/ITS2127-PrepTrack-Exam-Assignment-Tracker-Mobile-App) |

---

## Author

**Chathunga Bimsara**

- **Student ID:** `252762010`
- **Batch / Semester:** HDSE — Semester 03
- **GitHub:** [@chathunga2007](https://github.com/chathunga2007)
- **Email:** [wggachathungabimsara2007@gmail.com](mailto:wggachathungabimsara2007@gmail.com)

---

## License

This project is licensed under the terms of the [LICENSE](./LICENSE) file.
