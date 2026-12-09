import { formatLocalDateInput } from "@/utils/date"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Notifications from "expo-notifications"
import { Platform } from "react-native"

const FOCUS_STORAGE_PREFIX = "@preptrack_focus_sessions_v1"

export interface FocusSession {
  id: string
  label: string
  subject?: string
  minutes: number
  completedAt: string
}

const getStorageKey = (userId?: string): string | null => {
  if (!userId) return null
  return `${FOCUS_STORAGE_PREFIX}_${userId}`
}

export const getFocusSessions = async (
  userId?: string
): Promise<FocusSession[]> => {
  const key = getStorageKey(userId)
  if (!key) return []
  try {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const addFocusSession = async (
  userId: string | undefined,
  session: Omit<FocusSession, "id" | "completedAt">
): Promise<FocusSession[]> => {
  const key = getStorageKey(userId)
  if (!key) return []
  try {
    const existing = await getFocusSessions(userId)
    const entry: FocusSession = {
      ...session,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      completedAt: new Date().toISOString(),
    }
    const updated = [entry, ...existing].slice(0, 30)
    await AsyncStorage.setItem(key, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

export const clearFocusSessions = async (userId?: string): Promise<void> => {
  const key = getStorageKey(userId)
  if (!key) return
  try {
    await AsyncStorage.removeItem(key)
  } catch {
  }
}

export const getTodayFocusStats = (sessions: FocusSession[]) => {
  const todayKey = formatLocalDateInput(new Date())
  const todayList = sessions.filter(
    (s) => formatLocalDateInput(new Date(s.completedAt)) === todayKey
  )
  const todayMinutes = todayList.reduce((sum, s) => sum + s.minutes, 0)
  return {
    todayMinutes,
    todaySessions: todayList.length,
  }
}

export const scheduleFocusCompleteNotification = async (
  secondsFromNow: number,
  isBreak: boolean,
  label: string
): Promise<string | null> => {
  if (Platform.OS === "web" || secondsFromNow <= 0) return null
  try {
    const { status } = await Notifications.getPermissionsAsync()
    if (status !== "granted") return null

    return await Notifications.scheduleNotificationAsync({
      content: {
        title: isBreak ? "Break Complete" : "Focus Session Complete!",
        body: isBreak
          ? "Ready to get back to studying?"
          : `Great job studying "${label}"! Take a quick break.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + secondsFromNow * 1000),
      },
    })
  } catch {
    return null
  }
}

export const cancelFocusNotification = async (
  notificationId: string | null
): Promise<void> => {
  if (!notificationId || Platform.OS === "web") return
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId)
  } catch {
  }
}