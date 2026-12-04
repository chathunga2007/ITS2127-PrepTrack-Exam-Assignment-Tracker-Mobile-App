import { DeadlineItem } from "@/types/deadline"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Notifications from "expo-notifications"
import { Platform } from "react-native"

const AUTO_NOTIFIED_KEY = "@preptrack_auto_notified_v1"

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
  // Ignore handler errors in unsupported environments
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

export const requestNotificationPermission = async (): Promise<boolean> => {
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
        body: `${item.subject} — ${daysLeft} ${
          daysLeft === 1 ? "day" : "days"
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
    const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
    const categoryLabel = item.type === "exam" ? "Exam" : "Assignment"

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${categoryLabel}: ${item.title}`,
        body:
          daysLeft > 0
            ? `${item.subject} (${categoryLabel}) — ${daysLeft} ${
                daysLeft === 1 ? "day" : "days"
              } left!`
            : `${item.subject} (${categoryLabel}) deadline is due now!`,
        sound: true,
      },
      trigger: null,
    })
    return true
  } catch {
    return false
  }
}

export const checkAndSendAutoDeadlineAlerts = async (
  items: DeadlineItem[]
): Promise<void> => {
  try {
    const granted = await requestNotificationPermission()
    if (!granted) return

    const raw = await AsyncStorage.getItem(AUTO_NOTIFIED_KEY)
    const sentMap: Record<string, string> = raw ? JSON.parse(raw) : {}
    const todayKey = new Date().toISOString().split("T")[0]
    let changed = false

    for (const item of items) {
      if (item.isCompleted) continue

      const diffMs = new Date(item.dueDate).getTime() - Date.now()
      const hoursLeft = diffMs / (1000 * 60 * 60)

      // Auto-notify when due within 24 hours or overdue (once per day per item)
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
      await AsyncStorage.setItem(AUTO_NOTIFIED_KEY, JSON.stringify(sentMap))
    }
  } catch {
    // Ignore auto-notification errors so dashboard stays unaffected
  }
}