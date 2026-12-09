import { useTheme } from "@/context/ThemeContext"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import * as Updates from "expo-updates"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Modal,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native"

const UpdatePromptModal = () => {
  const { isDark } = useTheme()
  const [visible, setVisible] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const checkingRef = useRef(false)
  const dismissedRef = useRef(false)

  const checkForUpdate = useCallback(async () => {
    if (__DEV__ || Platform.OS === "web" || !Updates.isEnabled) return
    if (checkingRef.current || dismissedRef.current || visible) return

    checkingRef.current = true
    try {
      const result = await Updates.checkForUpdateAsync()
      if (result.isAvailable) {
        setErrorMsg("")
        setVisible(true)
      }
    } catch {
    } finally {
      checkingRef.current = false
    }
  }, [visible])

  useEffect(() => {
    checkForUpdate()

    const sub = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          dismissedRef.current = false
          checkForUpdate()
        }
      }
    )

    return () => sub.remove()
  }, [checkForUpdate])

  const handleUpdateNow = async () => {
    try {
      setErrorMsg("")
      setDownloading(true)
      await Updates.fetchUpdateAsync()
      await Updates.reloadAsync()
    } catch {
      setDownloading(false)
      setErrorMsg(
        "Could not download the update. Please check your internet connection and try again."
      )
    }
  }

  const handleLater = () => {
    if (downloading) return
    dismissedRef.current = true
    setVisible(false)
  }

  if (!visible) return null

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={handleLater}
    >
      <View className="flex-1 justify-center bg-slate-950/60 px-6">
        <View className="bg-white dark:bg-slate-900 rounded-[28px] p-6 border border-slate-100 dark:border-slate-800">
          <View className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center mb-4">
            <MaterialIcons
              name="system-update"
              size={26}
              color={isDark ? "#818cf8" : "#4f46e5"}
            />
          </View>

          <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
            New Update Available
          </Text>

          <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-5">
            A new version of PrepTrack is ready with the latest fixes and
            improvements. Update now to apply it without reinstalling.
          </Text>

          {errorMsg ? (
            <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-xl p-3 mt-4 flex-row items-center">
              <MaterialIcons name="error-outline" size={17} color="#e11d48" />
              <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2 flex-1">
                {errorMsg}
              </Text>
            </View>
          ) : null}

          {downloading ? (
            <View className="mt-5 py-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 flex-row items-center justify-center gap-x-2.5">
              <ActivityIndicator
                size="small"
                color={isDark ? "#818cf8" : "#4f46e5"}
              />
              <Text className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                Downloading & applying update...
              </Text>
            </View>
          ) : (
            <View className="flex-row gap-x-3 mt-5">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleLater}
                className="flex-1 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 items-center"
              >
                <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Later
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleUpdateNow}
                className="flex-1 py-3.5 rounded-2xl bg-indigo-600 items-center"
              >
                <Text className="text-xs font-bold text-white">Update Now</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  )
}

export default UpdatePromptModal
