import { useLoader } from "@/hooks/useLoader"
import { logout as signOutUser } from "@/services/auth.service"
import { auth } from "@/services/firebase"
import { onAuthStateChanged, User } from "firebase/auth"
import {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useState,
} from "react"

export interface AppUser extends User {
  fullName?: string
}

interface AuthContextType {
  user: AppUser | null
  displayName: string
  initializing: boolean
  loading: boolean
  refreshProfile: () => void
  logout: () => Promise<void>
}

const resolveDisplayName = (usr: User | null): string => {
  if (!usr) return "Student"
  if (usr.displayName?.trim()) return usr.displayName.trim()
  if (usr.email) {
    const localPart = usr.email.split("@")[0] || "Student"
    return localPart.charAt(0).toUpperCase() + localPart.slice(1)
  }
  return "Student"
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  displayName: "Student",
  initializing: true,
  loading: true,
  refreshProfile: () => { },
  logout: async () => { },
})

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { showLoader, hideLoader } = useLoader()
  const [user, setUser] = useState<AppUser | null>(null)
  const [displayName, setDisplayName] = useState<string>("Student")
  const [initializing, setInitializing] = useState<boolean>(true)

  useEffect(() => {
    let isMounted = true

    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      if (!isMounted) return

      if (usr) {
        setUser(usr)
        setDisplayName(resolveDisplayName(usr))
      } else {
        setUser(null)
        setDisplayName("Student")
      }
      setInitializing(false)
    })

    return () => {
      isMounted = false
      unsubscribe()
    }
  }, [])

  const refreshProfile = useCallback(() => {
    const current = auth.currentUser
    if (current) {
      setUser(current)
      setDisplayName(resolveDisplayName(current))
    }
  }, [])

  const logout = useCallback(async () => {
    showLoader()
    try {
      await signOutUser()
      setUser(null)
      setDisplayName("Student")
    } finally {
      hideLoader()
    }
  }, [showLoader, hideLoader])

  return (
    <AuthContext.Provider
      value={{
        user,
        displayName,
        initializing,
        loading: initializing,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}