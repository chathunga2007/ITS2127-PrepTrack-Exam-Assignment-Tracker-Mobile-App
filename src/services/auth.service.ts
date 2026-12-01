import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
} from "firebase/auth"
import { auth } from "./firebase"
import {
    AuthTokens,
    clearStoredTokens,
    refreshUserJwtToken,
    saveTokensFromUser,
} from "./token.service"

export interface AuthSessionResult {
  user: Awaited<ReturnType<typeof signInWithEmailAndPassword>>["user"]
  tokens: AuthTokens
}

export const register = async (
  email: string,
  password: string
): Promise<AuthSessionResult> => {
  const userCred = await createUserWithEmailAndPassword(auth, email, password)
  const tokens = await saveTokensFromUser(userCred.user, false)
  return {
    user: userCred.user,
    tokens,
  }
}

export const login = async (
  email: string,
  password: string
): Promise<AuthSessionResult> => {
  const userCred = await signInWithEmailAndPassword(auth, email, password)
  const tokens = await saveTokensFromUser(userCred.user, false)
  return {
    user: userCred.user,
    tokens,
  }
}

export const refreshSessionToken = async (): Promise<AuthTokens> => {
  return refreshUserJwtToken(auth.currentUser)
}

export const logout = async (): Promise<void> => {
  await signOut(auth)
  await clearStoredTokens()
}