const FIREBASE_ERROR_MAP: Record<string, string> = {
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/user-disabled": "This account has been disabled. Contact support.",
  "auth/user-not-found": "No account found with this email address.",
  "auth/wrong-password": "Incorrect password. Please try again.",
  "auth/invalid-credential": "Invalid email or password. Please check your details.",
  "auth/email-already-in-use":
    "An account with this email already exists. Try signing in instead.",
  "auth/weak-password": "Password is too weak. Use at least 6 characters.",
  "auth/too-many-requests":
    "Too many failed attempts. Please wait a moment and try again.",
  "auth/network-request-failed":
    "Network error. Please check your internet connection.",
  "auth/operation-not-allowed": "This sign-in method is currently unavailable.",
  "auth/requires-recent-login":
    "Please sign out and sign back in to complete this action.",
  "permission-denied":
    "You do not have permission to access or modify this data.",
  unavailable:
    "Service temporarily unavailable. Please check your connection and try again.",
  "not-found": "The requested item could not be found.",
}

export const getFriendlyErrorMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string => {
  if (!error) return fallback

  const errObj = error as { code?: string; message?: string }

  if (errObj.code && FIREBASE_ERROR_MAP[errObj.code]) {
    return FIREBASE_ERROR_MAP[errObj.code]
  }

  const rawMsg = errObj.message || ""

  for (const [code, friendly] of Object.entries(FIREBASE_ERROR_MAP)) {
    if (rawMsg.includes(code)) {
      return friendly
    }
  }

  if (rawMsg && !rawMsg.startsWith("Firebase:")) {
    return rawMsg
  }

  return fallback
}