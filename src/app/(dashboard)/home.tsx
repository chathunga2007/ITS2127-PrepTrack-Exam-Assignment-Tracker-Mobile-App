import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import { getUserDeadlines } from "@/services/deadline.service"
import {
  checkAndSendAutoDeadlineAlerts,
  sendInstantDeadlineAlert,
} from "@/services/notification.service"
import { DeadlineItem } from "@/types/deadline"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import * as Notifications from "expo-notifications"
import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"

const getLiveCountdown = (dueDateIso: string, currentMs: number) => {
  const diffMs = new Date(dueDateIso).getTime() - currentMs
  if (diffMs <= 0) {
    return {
      label: "Overdue Now",
      isUrgent: true,
    }
  }

  const totalSeconds = Math.floor(diffMs / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return {
    label:
      days > 0
        ? `${days}d ${hours}h ${minutes}m ${seconds}s`
        : `${hours}h ${minutes}m ${seconds}s`,
    isUrgent: days <= 2,
  }
}

const formatDueDate = (isoString: string) => {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return "Invalid Date"
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const HomeScreen = () => {
  const router = useRouter()
  const { user } = useAuth()
  const { showLoader, hideLoader } = useLoader()

  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)

  // Live 1-second tick for countdown display
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Redirect to Tasks tab when a notification is tapped
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      router.push("/(dashboard)/tasks" as any)
    })
    return () => sub.remove()
  }, [router])

  const loadDeadlines = useCallback(
    async (silent = false) => {
      try {
        if (!silent) showLoader()
        const list = await getUserDeadlines()
        setDeadlines(list)
        await checkAndSendAutoDeadlineAlerts(list)
      } catch (err: any) {
        console.error("Failed to load home deadlines:", err)
      } finally {
        if (!silent) hideLoader()
      }
    },
    [showLoader, hideLoader]
  )

  useFocusEffect(
    useCallback(() => {
      loadDeadlines(true)
    }, [loadDeadlines])
  )

  const onRefresh = async () => {
    setRefreshing(true)
    await loadDeadlines(true)
    setRefreshing(false)
  }

  const upcomingDeadlines = useMemo(() => {
    return deadlines
      .filter((d) => !d.isCompleted)
      .sort(
        (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
      )
  }, [deadlines])

  const nearestDeadline = upcomingDeadlines[0] ?? null
  const nearestCountdown = nearestDeadline
    ? getLiveCountdown(nearestDeadline.dueDate, nowMs)
    : null

  const stats = useMemo(() => {
    const total = deadlines.length
    const completed = deadlines.filter((d) => d.isCompleted).length
    const pending = upcomingDeadlines.length
    const exams = upcomingDeadlines.filter((d) => d.type === "exam").length
    return { total, completed, pending, exams }
  }, [deadlines, upcomingDeadlines])

  const goToTasksTab = useCallback(() => {
    router.push("/(dashboard)/tasks" as any)
  }, [router])

  const handleHomeNotify = async () => {
    if (!nearestDeadline) {
      Alert.alert(
        "No Pending Deadlines",
        "All your exams and assignments are completed."
      )
      return
    }

    const sent = await sendInstantDeadlineAlert(nearestDeadline)
    const diffMs = new Date(nearestDeadline.dueDate).getTime() - Date.now()
    const daysLeft = Math.max(0, Math.ceil(diffMs / 86400000))
    const categoryLabel =
      nearestDeadline.type === "exam" ? "Exam" : "Assignment"

    Alert.alert(
      sent ? "Notification Sent" : "Deadline Alert",
      `${categoryLabel} "${nearestDeadline.title}" — ${daysLeft} ${
        daysLeft === 1 ? "day" : "days"
      } left.`,
      [
        { text: "Stay on Home", style: "cancel" },
        { text: "View in Tasks", onPress: goToTasksTab },
      ]
    )
  }

  const greetingName =
    user?.displayName?.trim()?.split(" ")[0] || "Chathunga"

  return (
    <View className="flex-1 bg-slate-50">
      {/* Top Header */}
      <View className="px-6 pt-6 pb-4 bg-white border-b border-slate-200/80 flex-row items-center justify-between">
        <View>
          <Text className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            PrepTrack
          </Text>
          <Text className="text-2xl font-black text-slate-900 mt-0.5">
            Hi, {greetingName}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleHomeNotify}
          className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 items-center justify-center"
        >
          <MaterialIcons name="notifications-active" size={20} color="#4f46e5" />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Home Notification Alert Banner -> Redirects to Tasks Tab */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={goToTasksTab}
          className="bg-amber-50 border border-amber-200 rounded-3xl p-4 mb-5 flex-row items-center justify-between gap-x-3"
        >
          <View className="w-10 h-10 rounded-2xl bg-amber-100 items-center justify-center">
            <MaterialIcons name="notifications" size={22} color="#b45309" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-extrabold uppercase text-amber-800">
              Upcoming Notification
            </Text>
            <Text className="text-xs font-semibold text-amber-900 mt-0.5">
              {nearestDeadline
                ? `${
                    nearestDeadline.type === "exam" ? "Exam" : "Assignment"
                  }: ${nearestDeadline.title} • ${nearestCountdown?.label} left`
                : "No urgent exams or assignments due right now."}
            </Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color="#b45309" />
        </TouchableOpacity>

        {/* Nearest Deadline Live Countdown Hero Card */}
        <View className="bg-indigo-600 rounded-3xl p-5 mb-5 shadow-md shadow-indigo-200">
          <View className="flex-row items-center justify-between mb-3">
            <View className="px-3 py-1 rounded-full bg-white/15">
              <Text className="text-white text-[11px] font-bold uppercase">
                {nearestDeadline
                  ? `Closest ${nearestDeadline.type} • ${nearestDeadline.subject}`
                  : "All Caught Up"}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={goToTasksTab}
              className="flex-row items-center gap-x-1 bg-white/15 px-3 py-1 rounded-full"
            >
              <Text className="text-white text-xs font-bold">View More</Text>
              <MaterialIcons name="arrow-forward" size={14} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {nearestDeadline ? (
            <>
              <Text className="text-white text-xl font-black">
                {nearestDeadline.title}
              </Text>
              <Text className="text-indigo-200 text-xs mt-1">
                Due {formatDueDate(nearestDeadline.dueDate)}
              </Text>

              <View className="mt-4 bg-white/10 border border-white/15 rounded-2xl px-4 py-3 flex-row items-center justify-between">
                <Text className="text-indigo-100 text-xs font-semibold">
                  Live Countdown
                </Text>
                <Text className="text-white text-base font-black tracking-wide">
                  {nearestCountdown?.label}
                </Text>
              </View>
            </>
          ) : (
            <View className="mt-1">
              <Text className="text-indigo-100 text-sm">
                Tap View More to add an exam or assignment in the Tasks tab.
              </Text>
            </View>
          )}
        </View>

        {/* Quick Summary Stats */}
        <View className="flex-row gap-x-3 mb-6">
          <View className="flex-1 bg-indigo-600/90 rounded-3xl p-4">
            <Text className="text-indigo-100 text-xs font-semibold">
              Pending
            </Text>
            <Text className="text-white text-2xl font-black mt-1">
              {stats.pending}
            </Text>
            <Text className="text-indigo-200 text-[11px] mt-1">
              {stats.exams} upcoming exams
            </Text>
          </View>

          <View className="flex-1 bg-white border border-slate-200/80 rounded-3xl p-4">
            <Text className="text-slate-500 text-xs font-semibold">
              Completed
            </Text>
            <Text className="text-slate-900 text-2xl font-black mt-1">
              {stats.completed}
            </Text>
            <Text className="text-emerald-600 text-[11px] font-semibold mt-1">
              of {stats.total} total tasks
            </Text>
          </View>
        </View>

        {/* More Deadlines Preview -> Redirects to Tasks Tab */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-sm font-extrabold text-slate-900">
            More Deadlines
          </Text>
          <TouchableOpacity activeOpacity={0.75} onPress={goToTasksTab}>
            <Text className="text-xs font-bold text-indigo-600">
              View More ({upcomingDeadlines.length}) →
            </Text>
          </TouchableOpacity>
        </View>

        {upcomingDeadlines.length > 1 ? (
          upcomingDeadlines.slice(1, 3).map((item) => {
            const cd = getLiveCountdown(item.dueDate, nowMs)
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={goToTasksTab}
                className="bg-white border border-slate-200/80 rounded-2xl p-4 mb-3 flex-row items-center justify-between"
              >
                <View className="flex-1 pr-3">
                  <Text className="text-[11px] font-bold uppercase text-indigo-600">
                    {item.type} • {item.subject}
                  </Text>
                  <Text className="text-sm font-bold text-slate-900 mt-0.5">
                    {item.title}
                  </Text>
                </View>

                <View className="bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl">
                  <Text className="text-xs font-bold text-indigo-700">
                    {cd.label}
                  </Text>
                </View>
              </TouchableOpacity>
            )
          })
        ) : (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={goToTasksTab}
            className="bg-white border border-slate-200/80 rounded-2xl p-4 flex-row items-center justify-between"
          >
            <Text className="text-xs font-semibold text-slate-600">
              Manage all exams, assignments, and checklists in Tasks.
            </Text>
            <Text className="text-xs font-bold text-indigo-600">Open →</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  )
}

export default HomeScreen