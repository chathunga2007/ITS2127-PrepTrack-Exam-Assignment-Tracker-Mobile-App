import { auth } from "@/services/firebase"
import { DeadlineItem, DeadlineType } from "@/types/deadline"
import { formatLocalDateInput } from "@/utils/date"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Notifications from "expo-notifications"
import { Platform } from "react-native"

const AUTO_NOTIFIED_KEY = "@preptrack_auto_notified_v2"
const AUTO_ALERTS_ENABLED_KEY = "@preptrack_auto_alerts_enabled_v2"
const NOTIFICATION_HISTORY_KEY = "@preptrack_notification_history_v2"

const getScopedKey = (baseKey: string, userId?: string): string | null => {
  const uid = userId || auth.currentUser?.uid
  if (!uid) return null
  return `${baseKey}_${uid}`
}

export interface AppNotificationItem {
  id: string
  deadlineId: string
  title: string
  message: string
  deadlineType: DeadlineType
  severity: "overdue" | "urgent" | "info"
  createdAt: string
  read: boolean
}

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })
} catch {
}

const ensureAndroidChannel = async (): Promise<string | undefined> => {
  if (Platform.OS !== "android") return undefined

  try {
    await Notifications.setNotificationChannelAsync("deadline-reminders", {
      name: "Deadline Reminders",
      importance: Notifications.AndroidImportance.HIGH,
    })
    return "deadline-reminders"
  } catch {
    return undefined
  }
}

export const isAutoAlertsEnabled = async (
  userId?: string
): Promise<boolean> => {
  const key = getScopedKey(AUTO_ALERTS_ENABLED_KEY, userId)
  if (!key) return true
  try {
    const val = await AsyncStorage.getItem(key)
    return val !== "false"
  } catch {
    return true
  }
}

export const setAutoAlertsEnabled = async (
  enabled: boolean,
  userId?: string
): Promise<void> => {
  const key = getScopedKey(AUTO_ALERTS_ENABLED_KEY, userId)
  if (!key) return
  try {
    await AsyncStorage.setItem(key, String(enabled))
  } catch {
    // Ignore storage failures
  }
}

export const getNotificationHistory = async (
  userId?: string
): Promise<AppNotificationItem[]> => {
  const key = getScopedKey(NOTIFICATION_HISTORY_KEY, userId)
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

const appendNotificationHistory = async (
  entry: Omit<AppNotificationItem, "id" | "createdAt" | "read">,
  userId?: string
): Promise<void> => {
  const key = getScopedKey(NOTIFICATION_HISTORY_KEY, userId)
  if (!key) return
  try {
    const existing = await getNotificationHistory(userId)
    const next: AppNotificationItem = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      read: false,
    }
    const updated = [next, ...existing].slice(0, 30)
    await AsyncStorage.setItem(key, JSON.stringify(updated))
  } catch {
    // Ignore storage failures
  }
}

export const markAllNotificationsRead = async (
  userId?: string
): Promise<AppNotificationItem[]> => {
  const key = getScopedKey(NOTIFICATION_HISTORY_KEY, userId)
  if (!key) return []
  try {
    const list = await getNotificationHistory(userId)
    const updated = list.map((item) => ({ ...item, read: true }))
    await AsyncStorage.setItem(key, JSON.stringify(updated))
    return updated
  } catch {
    return []
  }
}

export const clearNotificationHistory = async (
  userId?: string
): Promise<void> => {
  const key = getScopedKey(NOTIFICATION_HISTORY_KEY, userId)
  if (!key) return
  try {
    await AsyncStorage.removeItem(key)
  } catch {
    // Ignore storage failures
  }
}

export const getNotificationPermissionGranted = async (): Promise<boolean> => {
  if (Platform.OS === "web") return false
  try {
    const { status } = await Notifications.getPermissionsAsync()
    return status === "granted"
  } catch {
    return false
  }
}

export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === "web") return false
  await ensureAndroidChannel()

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync()
    if (existingStatus === "granted") return true

    const { status } = await Notifications.requestPermissionsAsync()
    return status === "granted"
  } catch {
    return false
  }
}

export const scheduleDeadlineReminder = async (
  item: DeadlineItem,
  daysBefore = 1
): Promise<string | null> => {
  try {
    const enabled = await isAutoAlertsEnabled()
    if (!enabled) return null

    const granted = await requestNotificationPermission()
    if (!granted) return null

    const channelId = await ensureAndroidChannel()
    const dueTime = new Date(item.dueDate).getTime()
    const reminderTime = dueTime - daysBefore * 24 * 60 * 60 * 1000
    const now = Date.now()

    const triggerDate = new Date(
      reminderTime > now + 10_000
        ? reminderTime
        : Math.max(now + 10_000, dueTime - 60_000)
    )

    const diffMs = Math.max(0, dueTime - triggerDate.getTime())
    const daysLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
    const categoryLabel = item.type === "exam" ? "Exam" : "Assignment"

    return await Notifications.scheduleNotificationAsync({
      content: {
        title: `${categoryLabel} Reminder: ${item.title}`,
        body: `${item.subject} — ${daysLeft} ${daysLeft === 1 ? "day" : "days"
          } left until deadline!`,
        sound: true,
        data: { deadlineId: item.id, type: item.type },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        ...(channelId ? { channelId } : {}),
      },
    })
  } catch {
    return null
  }
}

export const sendInstantDeadlineAlert = async (
  item: DeadlineItem
): Promise<boolean> => {
  try {
    const granted = await requestNotificationPermission()
    if (!granted) return false

    await ensureAndroidChannel()
    const diffMs = new Date(item.dueDate).getTime() - Date.now()
    const hoursLeft = Math.floor(diffMs / (1000 * 60 * 60))
    const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
    const categoryLabel = item.type === "exam" ? "Exam" : "Assignment"

    let bodyText = `${item.subject} (${categoryLabel}) deadline is overdue!`
    let severity: AppNotificationItem["severity"] = "overdue"

    if (diffMs > 0 && hoursLeft < 24) {
      bodyText = `${item.subject} (${categoryLabel}) — due in less than ${Math.max(
        1,
        hoursLeft
      )} hour(s)!`
      severity = "urgent"
    } else if (daysLeft > 0) {
      bodyText = `${item.subject} (${categoryLabel}) — ${daysLeft} ${daysLeft === 1 ? "day" : "days"
        } left!`
      severity = hoursLeft <= 48 ? "urgent" : "info"
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${categoryLabel}: ${item.title}`,
        body: bodyText,
        sound: true,
        data: { deadlineId: item.id, type: item.type },
      },
      trigger: null,
    })

    await appendNotificationHistory(
      {
        deadlineId: item.id,
        title: `${categoryLabel}: ${item.title}`,
        message: bodyText,
        deadlineType: item.type,
        severity,
      },
      item.userId
    )

    return true
  } catch {
    return false
  }
}

export const checkAndSendAutoDeadlineAlerts = async (
  items: DeadlineItem[]
): Promise<void> => {
  try {
    const userId = items[0]?.userId || auth.currentUser?.uid
    const autoKey = getScopedKey(AUTO_NOTIFIED_KEY, userId)
    if (!autoKey) return

    const enabled = await isAutoAlertsEnabled(userId)
    if (!enabled) return

    const granted = await requestNotificationPermission()
    if (!granted) return

    const raw = await AsyncStorage.getItem(autoKey)
    const sentMap: Record<string, string> = raw ? JSON.parse(raw) : {}
    const todayKey = formatLocalDateInput(new Date())
    let changed = false

    for (const item of items) {
      if (item.isCompleted) continue

      const diffMs = new Date(item.dueDate).getTime() - Date.now()
      const hoursLeft = diffMs / (1000 * 60 * 60)

      if (hoursLeft <= 24) {
        const dedupeKey = `${item.id}_${todayKey}`
        if (!sentMap[dedupeKey]) {
          const ok = await sendInstantDeadlineAlert(item)
          if (ok) {
            sentMap[dedupeKey] = new Date().toISOString()
            changed = true
          }
        }
      }
    }

    if (changed) {
      await AsyncStorage.setItem(autoKey, JSON.stringify(sentMap))
    }
  } catch {
  }
}