import type * as GoogleSignInModule from "@react-native-google-signin/google-signin"
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from "firebase/auth"
import { Platform, TurboModuleRegistry } from "react-native"
import { auth } from "./firebase"

type GoogleSignInLib = typeof GoogleSignInModule

const getGoogleSignInModule = (): GoogleSignInLib | null => {
  if (Platform.OS === "web") return null
  if (!TurboModuleRegistry.get("RNGoogleSignin")) {
    return null
  }
  try {
    return require("@react-native-google-signin/google-signin") as GoogleSignInLib
  } catch {
    return null
  }
}

export const register = async (
  email: string,
  password: string,
  fullName?: string
): Promise<User> => {
  const userCred = await createUserWithEmailAndPassword(auth, email, password)
  const cleanName = fullName?.trim()
  if (cleanName) {
    await updateProfile(userCred.user, { displayName: cleanName })
  }
  return userCred.user
}

export const login = async (
  email: string,
  password: string
): Promise<User> => {
  const userCred = await signInWithEmailAndPassword(auth, email, password)
  return userCred.user
}

export const loginWithGoogleIdToken = async (
  idToken: string
): Promise<User> => {
  const credential = GoogleAuthProvider.credential(idToken)
  const userCred = await signInWithCredential(auth, credential)
  return userCred.user
}

export const signInWithGoogle = async (): Promise<User | null> => {
  const googleLib = getGoogleSignInModule()
  if (!googleLib) {
    throw new Error(
      "Google Sign-In requires the Android APK or development build (not supported in Expo Go or Web)."
    )
  }

  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim()
  if (!webClientId) {
    throw new Error(
      "Google Sign-In is not configured yet. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to your .env and EAS environment variables."
    )
  }

  const {
    GoogleSignin,
    isSuccessResponse,
    isCancelledResponse,
    isErrorWithCode,
    statusCodes,
  } = googleLib

  GoogleSignin.configure({
    webClientId,
  })

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
    const response = await GoogleSignin.signIn()

    if (isCancelledResponse(response)) {
      return null
    }

    if (!isSuccessResponse(response)) {
      return null
    }

    const idToken = response.data.idToken
    if (!idToken) {
      throw new Error(
        "Google did not return an ID token. Check your Web Client ID in Firebase Console."
      )
    }

    return await loginWithGoogleIdToken(idToken)
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        return null
      }
      if (error.code === statusCodes.IN_PROGRESS) {
        throw new Error("Google sign-in is already in progress.")
      }
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error(
          "Google Play Services is unavailable or outdated on this device."
        )
      }
    }
    throw error
  }
}

export const updateUserDisplayName = async (fullName: string): Promise<void> => {
  const cleanName = fullName.trim()
  if (!cleanName) {
    throw new Error("Please enter a display name.")
  }
  if (!auth.currentUser) {
    throw new Error("You must be signed in to update your profile.")
  }
  await updateProfile(auth.currentUser, { displayName: cleanName })
}

export const sendForgotPasswordEmail = async (email: string): Promise<void> => {
  const cleanEmail = email.trim()
  if (!cleanEmail) {
    throw new Error("Please enter your email address.")
  }
  await sendPasswordResetEmail(auth, cleanEmail)
}

export const logout = async (): Promise<void> => {
  const googleLib = getGoogleSignInModule()
  if (googleLib) {
    try {
      await googleLib.GoogleSignin.signOut()
    } catch {
    }
  }
  await signOut(auth)
}