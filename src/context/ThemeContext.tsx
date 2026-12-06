import AsyncStorage from "@react-native-async-storage/async-storage"
import { useColorScheme } from "nativewind"
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"

export type ThemeMode = "system" | "light" | "dark"

const THEME_STORAGE_KEY = "@preptrack_theme_mode_v1"

interface ThemeContextType {
  themeMode: ThemeMode
  isDark: boolean
  setThemeMode: (mode: ThemeMode) => Promise<void>
}

const ThemeContext = createContext<ThemeContextType>({
  themeMode: "system",
  isDark: false,
  setThemeMode: async () => { },
})

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const { colorScheme, setColorScheme } = useColorScheme()
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system")

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") {
          setThemeModeState(saved)
          setColorScheme(saved)
        } else {
          setColorScheme("system")
        }
      })
      .catch(() => {
        setColorScheme("system")
      })
  }, [setColorScheme])

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      setThemeModeState(mode)
      setColorScheme(mode)
      try {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, mode)
      } catch {
        // Ignore storage write errors
      }
    },
    [setColorScheme]
  )

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        isDark: colorScheme === "dark",
        setThemeMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)