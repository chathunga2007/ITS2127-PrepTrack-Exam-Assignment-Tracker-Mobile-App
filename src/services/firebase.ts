import AsyncStorage from "@react-native-async-storage/async-storage"
import { getApp, getApps, initializeApp } from "firebase/app"
import {
    Auth,
    getAuth,
    // @ts-ignore: getReactNativePersistence is provided in Firebase RN runtime
    getReactNativePersistence,
    initializeAuth,
} from "firebase/auth"
import {
    Firestore,
    getFirestore,
    initializeFirestore,
} from "firebase/firestore"
import { Platform } from "react-native"

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: "preptrack-mobile-app.firebaseapp.com",
  projectId: "preptrack-mobile-app",
  storageBucket: "preptrack-mobile-app.firebasestorage.app",
  messagingSenderId: "98682672808",
  appId: "1:98682672808:web:1c3fe52ec5e4babdd3549d",
  measurementId: "G-1SRTJ1ZTK1",
}

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()

const auth: Auth =
  Platform.OS === "web"
    ? getAuth(app)
    : (() => {
        try {
          return initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
          })
        } catch {
          return getAuth(app)
        }
      })()

let db: Firestore
try {
  db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  })
} catch {
  db = getFirestore(app)
}

export { auth, db }
