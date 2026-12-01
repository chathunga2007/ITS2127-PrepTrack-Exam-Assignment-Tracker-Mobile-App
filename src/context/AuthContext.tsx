import { useLoader } from "@/hooks/useLoader"
import { logout as signOutUser } from "@/services/auth.service"
import { auth } from "@/services/firebase"
import {
    clearStoredTokens,
    getStoredTokens,
    refreshUserJwtToken,
    saveTokensFromUser,
} from "@/services/token.service"
import { onAuthStateChanged, User } from "firebase/auth"
import { createContext, ReactNode, useEffect, useState } from "react"

export interface AppUser extends User {
  fullName?: string
}

interface AuthContextType {
  user: AppUser | null
  loading: boolean
  accessToken: string | null
  refreshToken: string | null
  refreshTokens: () => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  accessToken: null,
  refreshToken: null,
  refreshTokens: async () => {},
  logout: async () => {},
})

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { showLoader, hideLoader, isLoading } = useLoader()
  const [user, setUser] = useState<AppUser | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [refreshToken, setRefreshToken] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    showLoader()

    const unsubscribe = onAuthStateChanged(auth, async (usr) => {
      if (!isMounted) return

      try {
        if (usr) {
          setUser(usr)
          const tokens = await saveTokensFromUser(usr, false)
          if (isMounted) {
            setAccessToken(tokens.accessToken)
            setRefreshToken(tokens.refreshToken)
          }
        } else {
          const cached = await getStoredTokens()
          if (isMounted) {
            setUser(null)
            setAccessToken(cached.accessToken)
            setRefreshToken(cached.refreshToken)
          }
        }
      } finally {
        if (isMounted) {
          hideLoader()
        }
      }
    })

    return () => {
      isMounted = false
      unsubscribe()
    }
  }, [showLoader, hideLoader])

  const refreshTokens = async () => {
    showLoader()
    try {
      const updated = await refreshUserJwtToken(auth.currentUser)
      setAccessToken(updated.accessToken)
      setRefreshToken(updated.refreshToken)
    } finally {
      hideLoader()
    }
  }

  const logout = async () => {
    showLoader()
    try {
      await signOutUser()
      await clearStoredTokens()
      setUser(null)
      setAccessToken(null)
      setRefreshToken(null)
    } finally {
      hideLoader()
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading: isLoading,
        accessToken,
        refreshToken,
        refreshTokens,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}