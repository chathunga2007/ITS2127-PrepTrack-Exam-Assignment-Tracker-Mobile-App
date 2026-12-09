import { useTheme } from "@/context/ThemeContext"
import { useAuth } from "@/hooks/userAuth"
import {
  getUserDeadlines,
  subscribeToUserDeadlines,
} from "@/services/deadline.service"
import {
  getFocusSessions,
  getTodayFocusStats,
} from "@/services/focus.service"
import {
  AppNotificationItem,
  checkAndSendAutoDeadlineAlerts,
  clearNotificationHistory,
  getNotificationHistory,
  markAllNotificationsRead,
} from "@/services/notification.service"
import { DeadlineItem, DeadlinePriority } from "@/types/deadline"
import {
  formatDisplayDateTime,
  getLiveCountdown,
  getTimeGreeting,
  pad2,
} from "@/utils/date"
import { getFriendlyErrorMessage } from "@/utils/error"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import * as Notifications from "expo-notifications"
import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"

const PRIORITY_STYLES: Record<
  DeadlinePriority,
  { label: string; bg: string; text: string }
> = {
  high: {
    label: "High",
    bg: "bg-rose-100 dark:bg-rose-950/80",
    text: "text-rose-700 dark:text-rose-300",
  },
  medium: {
    label: "Medium",
    bg: "bg-amber-100 dark:bg-amber-950/80",
    text: "text-amber-700 dark:text-amber-300",
  },
  low: {
    label: "Low",
    bg: "bg-emerald-100 dark:bg-emerald-950/80",
    text: "text-emerald-700 dark:text-emerald-300",
  },
}

const HomeScreen = () => {
  const router = useRouter()
  const { isDark } = useTheme()
  const { user, displayName } = useAuth()

  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [notificationsVisible, setNotificationsVisible] = useState(false)
  const [notificationHistory, setNotificationHistory] = useState<
    AppNotificationItem[]
  >([])
  const [focusStats, setFocusStats] = useState({
    todayMinutes: 0,
    todaySessions: 0,
  })
  const autoCheckedRef = useRef(false)

  useFocusEffect(
    useCallback(() => {
      if (!user?.uid) {
        setFocusStats({ todayMinutes: 0, todaySessions: 0 })
        return
      }
      getFocusSessions(user.uid).then((list) => {
        setFocusStats(getTodayFocusStats(list))
      })
    }, [user?.uid])
  )

  const loadNotificationInbox = useCallback(async () => {
    if (!user?.uid) {
      setNotificationHistory([])
      return
    }
    const history = await getNotificationHistory(user.uid)
    setNotificationHistory(history)
  }, [user?.uid])

  // Live 1-second tick for countdown display
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Redirect to Deadlines tab when a notification is tapped
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      router.push("/(dashboard)/deadlines")
    })
    return () => sub.remove()
  }, [router])

  // Real-time Firestore subscription
  useEffect(() => {
    loadNotificationInbox()
  }, [loadNotificationInbox])

  useEffect(() => {
    autoCheckedRef.current = false
    if (!user?.uid) {
      setDeadlines([])
      setNotificationHistory([])
      return
    }

    const unsubscribe = subscribeToUserDeadlines(
      user.uid,
      (items) => {
        setLoadError("")
        setDeadlines(items)
        if (!autoCheckedRef.current) {
          autoCheckedRef.current = true
          checkAndSendAutoDeadlineAlerts(items).then(loadNotificationInbox)
        }
      },
      (err) => {
        setLoadError(
          getFriendlyErrorMessage(err, "Unable to sync your deadlines right now.")
        )
      }
    )

    return () => unsubscribe()
  }, [user?.uid, loadNotificationInbox])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      setLoadError("")
      const list = await getUserDeadlines()
      setDeadlines(list)
      await checkAndSendAutoDeadlineAlerts(list)
      await loadNotificationInbox()
    } catch (err) {
      setLoadError(
        getFriendlyErrorMessage(err, "Failed to refresh deadlines.")
      )
    } finally {
      setRefreshing(false)
    }
  }, [loadNotificationInbox])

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
    const assignments = upcomingDeadlines.filter(
      (d) => d.type === "assignment"
    ).length
    const overdueCount = upcomingDeadlines.filter(
      (d) => new Date(d.dueDate).getTime() <= nowMs
    ).length
    const urgentCount = upcomingDeadlines.filter((d) => {
      const diff = new Date(d.dueDate).getTime() - nowMs
      return diff > 0 && diff <= 48 * 60 * 60 * 1000
    }).length

    let totalSteps = 0
    let doneSteps = 0
    deadlines.forEach((d) => {
      totalSteps += d.checklist.length
      doneSteps += d.checklist.filter((c) => c.completed).length
    })
    const checklistPercent =
      totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0

    return {
      total,
      completed,
      pending,
      exams,
      assignments,
      overdueCount,
      urgentCount,
      totalSteps,
      doneSteps,
      checklistPercent,
    }
  }, [deadlines, upcomingDeadlines, nowMs])

  const goToDeadlines = useCallback(
    (openAdd?: "exam" | "assignment") => {
      if (openAdd) {
        router.push({
          pathname: "/(dashboard)/deadlines",
          params: { openAdd },
        })
      } else {
        router.push("/(dashboard)/deadlines")
      }
    },
    [router]
  )

  const activeAlerts = useMemo(() => {
    return upcomingDeadlines
      .filter((item) => new Date(item.dueDate).getTime() - nowMs <= 48 * 3600000)
      .map((item) => {
        const cd = getLiveCountdown(item.dueDate, nowMs)
        return {
          id: `live-${item.id}`,
          title: `${item.type === "exam" ? "Exam" : "Assignment"}: ${item.title}`,
          message: cd.isOverdue
            ? `${item.subject} • Overdue now`
            : `${item.subject} • ${cd.shortLabel}`,
          isOverdue: cd.isOverdue,
        }
      })
  }, [upcomingDeadlines, nowMs])

  const unreadCount = useMemo(() => {
    const unreadHistory = notificationHistory.filter((n) => !n.read).length
    return unreadHistory > 0 ? unreadHistory : activeAlerts.length
  }, [notificationHistory, activeAlerts.length])

  const handleOpenNotifications = async () => {
    setNotificationsVisible(true)
    const updated = await markAllNotificationsRead()
    setNotificationHistory(updated)
  }

  const handleClearNotificationHistory = async () => {
    await clearNotificationHistory()
    setNotificationHistory([])
  }

  const firstName = displayName.trim().split(" ")[0] || "Student"
  const nearestDoneSteps = nearestDeadline
    ? nearestDeadline.checklist.filter((c) => c.completed).length
    : 0
  const nearestTotalSteps = nearestDeadline
    ? nearestDeadline.checklist.length
    : 0
  const nearestProgress =
    nearestTotalSteps > 0
      ? Math.round((nearestDoneSteps / nearestTotalSteps) * 100)
      : 0

  const accentColor = isDark ? "#818cf8" : "#4f46e5"

  return (
    <View className="flex-1 bg-[#F4F5FA] dark:bg-[#070B19]">
      {/* Top Header */}
      <View className="px-6 pt-5 pb-4 bg-white dark:bg-[#0F1629] border-b border-indigo-100/70 dark:border-slate-800 flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <View className="flex-row items-center gap-x-1.5">
            <View className="w-2 h-2 rounded-full bg-emerald-500" />
            <Text className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
              PrepTrack • {getTimeGreeting(nowMs)}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 mt-0.5"
          >
            Hi, {firstName}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={handleOpenNotifications}
          className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-100 dark:border-indigo-900/70 items-center justify-center relative"
        >
          <MaterialIcons
            name="notifications-none"
            size={22}
            color={accentColor}
          />
          {unreadCount > 0 ? (
            <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 items-center justify-center border-2 border-white dark:border-[#0F1629]">
              <Text className="text-[9px] font-black text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 18, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={accentColor}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Sync Error Banner */}
        {loadError ? (
          <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl p-3.5 mb-4 flex-row items-center">
            <MaterialIcons name="error-outline" size={19} color="#e11d48" />
            <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2.5 flex-1">
              {loadError}
            </Text>
            <TouchableOpacity onPress={onRefresh} className="ml-2">
              <Text className="text-xs font-extrabold text-rose-700 dark:text-rose-300">
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Smart Status Banner */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => goToDeadlines()}
          className={`rounded-[24px] p-4 mb-5 flex-row items-center justify-between gap-x-3 border border-l-4 ${stats.overdueCount > 0
              ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 border-l-rose-500"
              : stats.urgentCount > 0
                ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 border-l-amber-500"
                : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 border-l-emerald-500"
            }`}
        >
          <View
            className={`w-10 h-10 rounded-2xl items-center justify-center ${stats.overdueCount > 0
                ? "bg-rose-100 dark:bg-rose-900/60"
                : stats.urgentCount > 0
                  ? "bg-amber-100 dark:bg-amber-900/60"
                  : "bg-emerald-100 dark:bg-emerald-900/60"
              }`}
          >
            <MaterialIcons
              name={
                stats.overdueCount > 0
                  ? "warning-amber"
                  : stats.urgentCount > 0
                    ? "schedule"
                    : "check-circle-outline"
              }
              size={22}
              color={
                stats.overdueCount > 0
                  ? "#f43f5e"
                  : stats.urgentCount > 0
                    ? "#f59e0b"
                    : "#10b981"
              }
            />
          </View>

          <View className="flex-1">
            <Text
              className={`text-[11px] font-extrabold uppercase ${stats.overdueCount > 0
                  ? "text-rose-800 dark:text-rose-300"
                  : stats.urgentCount > 0
                    ? "text-amber-800 dark:text-amber-300"
                    : "text-emerald-800 dark:text-emerald-300"
                }`}
            >
              {stats.overdueCount > 0
                ? `${stats.overdueCount} Overdue Deadline${stats.overdueCount > 1 ? "s" : ""
                }`
                : stats.urgentCount > 0
                  ? `${stats.urgentCount} Due Within 48 Hours`
                  : "Study Schedule On Track"}
            </Text>
            <Text
              numberOfLines={2}
              className={`text-xs font-semibold mt-0.5 ${stats.overdueCount > 0
                  ? "text-rose-700 dark:text-rose-200"
                  : stats.urgentCount > 0
                    ? "text-amber-900 dark:text-amber-200"
                    : "text-emerald-700 dark:text-emerald-200"
                }`}
            >
              {nearestDeadline
                ? `${nearestDeadline.type === "exam" ? "Exam" : "Assignment"
                }: ${nearestDeadline.title} • ${nearestCountdown?.isOverdue
                  ? "Overdue now"
                  : `${nearestCountdown?.shortLabel}`
                }`
                : "No pending exams or assignments right now."}
            </Text>
          </View>

          <MaterialIcons
            name="chevron-right"
            size={22}
            color={
              stats.overdueCount > 0
                ? "#f43f5e"
                : stats.urgentCount > 0
                  ? "#f59e0b"
                  : "#10b981"
            }
          />
        </TouchableOpacity>

        {/* Nearest Deadline Hero Countdown Card */}
        <View className="bg-indigo-600 dark:bg-indigo-700 rounded-[32px] p-5 mb-5 overflow-hidden relative">
          <View className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-white/10" />
          <View className="absolute -bottom-12 -left-10 w-32 h-32 rounded-full bg-indigo-400/20" />
          <View className="flex-row items-center justify-between mb-3">
            <View className="px-3 py-1.5 rounded-full bg-white/15 border border-white/10 flex-shrink mr-2">
              <Text
                numberOfLines={1}
                className="text-white text-[11px] font-extrabold uppercase tracking-wider"
              >
                {nearestDeadline
                  ? `Next ${nearestDeadline.type} • ${nearestDeadline.subject}`
                  : "All Caught Up"}
              </Text>
            </View>

            {nearestDeadline ? (
              <View className="px-2.5 py-1 rounded-full bg-white/20 border border-white/15">
                <Text className="text-white text-[10px] font-extrabold uppercase tracking-wide">
                  {PRIORITY_STYLES[nearestDeadline.priority].label} Priority
                </Text>
              </View>
            ) : null}
          </View>

          {nearestDeadline && nearestCountdown ? (
            <>
              <Text className="text-white text-xl font-black leading-7 tracking-tight">
                {nearestDeadline.title}
              </Text>
              <Text className="text-indigo-200 text-xs font-medium mt-1">
                Due {formatDisplayDateTime(nearestDeadline.dueDate)}
              </Text>

              {/* Segmented Countdown Boxes */}
              {nearestCountdown.isOverdue ? (
                <View className="mt-4 bg-rose-500/90 border border-rose-300/40 rounded-2xl px-4 py-3 flex-row items-center justify-between">
                  <View className="flex-row items-center gap-x-2">
                    <MaterialIcons name="alarm-off" size={18} color="#ffffff" />
                    <Text className="text-white text-xs font-bold uppercase">
                      Deadline Passed
                    </Text>
                  </View>
                  <Text className="text-white text-sm font-black">Overdue</Text>
                </View>
              ) : (
                <View className="mt-4 flex-row gap-x-2">
                  {[
                    { value: pad2(nearestCountdown.days), unit: "DAYS" },
                    { value: pad2(nearestCountdown.hours), unit: "HRS" },
                    { value: pad2(nearestCountdown.minutes), unit: "MIN" },
                    { value: pad2(nearestCountdown.seconds), unit: "SEC" },
                  ].map((slot) => (
                    <View
                      key={slot.unit}
                      className="flex-1 bg-white/15 border border-white/20 rounded-2xl py-3 items-center"
                    >
                      <Text className="text-white text-xl font-black">
                        {slot.value}
                      </Text>
                      <Text className="text-indigo-200 text-[10px] font-extrabold tracking-widest mt-0.5">
                        {slot.unit}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Nearest Deadline Checklist Progress */}
              {nearestTotalSteps > 0 ? (
                <View className="mt-4 bg-white/15 border border-white/15 rounded-2xl p-3.5">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-indigo-100 text-[11px] font-bold">
                      Study Checklist Progress
                    </Text>
                    <Text className="text-white text-[11px] font-extrabold">
                      {nearestDoneSteps}/{nearestTotalSteps} ({nearestProgress}%)
                    </Text>
                  </View>
                  <View className="h-2 bg-white/20 rounded-full overflow-hidden">
                    <View
                      style={{ width: `${nearestProgress}%` }}
                      className="h-full bg-emerald-400 rounded-full"
                    />
                  </View>
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => goToDeadlines()}
                className="mt-4 bg-white rounded-2xl py-3.5 items-center flex-row justify-center gap-x-1.5"
              >
                <Text className="text-indigo-600 text-xs font-extrabold">
                  Manage Checklist & Details
                </Text>
                <MaterialIcons name="arrow-forward" size={15} color="#4f46e5" />
              </TouchableOpacity>
            </>
          ) : (
            <View className="mt-1">
              <Text className="text-indigo-100 text-sm leading-5 mb-4">
                You have no upcoming exams or assignments. Add your next
                academic milestone to start a live countdown.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => goToDeadlines("exam")}
                className="bg-white rounded-2xl py-3.5 items-center flex-row justify-center gap-x-1.5"
              >
                <MaterialIcons name="add" size={17} color="#4f46e5" />
                <Text className="text-indigo-600 text-xs font-extrabold">
                  Add First Deadline
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Quick Actions */}
        <Text className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2.5 ml-1">
          Quick Actions
        </Text>
        <View className="flex-row gap-x-2.5 mb-5">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => goToDeadlines("exam")}
            className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-3.5 items-center"
          >
            <View className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-950/70 items-center justify-center mb-2">
              <MaterialIcons
                name="school"
                size={20}
                color={isDark ? "#c084fc" : "#7e22ce"}
              />
            </View>
            <Text className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              + New Exam
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => goToDeadlines("assignment")}
            className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-3.5 items-center"
          >
            <View className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/70 items-center justify-center mb-2">
              <MaterialIcons
                name="assignment"
                size={20}
                color={isDark ? "#38bdf8" : "#0369a1"}
              />
            </View>
            <Text className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              + Assignment
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => goToDeadlines()}
            className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-3.5 items-center"
          >
            <View className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center mb-2">
              <MaterialIcons name="checklist" size={20} color={accentColor} />
            </View>
            <Text className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              All Items
            </Text>
          </TouchableOpacity>
        </View>

        {/* Summary Stats */}
        <View className="flex-row gap-x-3 mb-4">
          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-slate-500 dark:text-slate-400 text-xs font-bold">
                Pending
              </Text>
              <View className="w-7 h-7 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                <MaterialIcons name="hourglass-top" size={15} color={accentColor} />
              </View>
            </View>
            <Text className="text-slate-900 dark:text-slate-100 text-3xl font-black mt-1.5">
              {stats.pending}
            </Text>
            <Text className="text-indigo-600 dark:text-indigo-400 text-[11px] font-bold mt-1">
              {stats.exams} exams • {stats.assignments} assignments
            </Text>
          </View>

          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-slate-500 dark:text-slate-400 text-xs font-bold">
                Completed
              </Text>
              <View className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 items-center justify-center">
                <MaterialIcons name="verified" size={15} color="#10b981" />
              </View>
            </View>
            <Text className="text-emerald-600 dark:text-emerald-400 text-3xl font-black mt-1.5">
              {stats.completed}
            </Text>
            <Text className="text-slate-500 dark:text-slate-400 text-[11px] font-bold mt-1">
              of {stats.total} total items
            </Text>
          </View>
        </View>

        {/* Overall Checklist Summary */}
        <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-4 mb-4">
          <View className="flex-row items-center justify-between mb-2.5">
            <View className="flex-row items-center gap-x-2">
              <View className="w-7 h-7 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                <MaterialIcons name="task-alt" size={16} color={accentColor} />
              </View>
              <Text className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                Overall Study Checklist
              </Text>
            </View>
            <Text className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              {stats.totalSteps > 0
                ? `${stats.doneSteps}/${stats.totalSteps} steps (${stats.checklistPercent}%)`
                : "No steps yet"}
            </Text>
          </View>
          <View className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <View
              style={{ width: `${stats.checklistPercent}%` }}
              className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full"
            />
          </View>
        </View>

        {/* Today's Focus Card */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => router.push("/(dashboard)/focus")}
          className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 border-l-4 border-l-indigo-500 rounded-[28px] p-4 mb-6 flex-row items-center justify-between"
        >
          <View className="flex-row items-center gap-x-3 flex-1 pr-2">
            <View className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
              <MaterialIcons name="timer" size={22} color={accentColor} />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                Today&apos;s Study Focus
              </Text>
              <Text className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {focusStats.todayMinutes > 0
                  ? `${focusStats.todayMinutes} mins across ${focusStats.todaySessions} session${
                      focusStats.todaySessions === 1 ? "" : "s"
                    }`
                  : "Start a 25m Pomodoro study session"}
              </Text>
            </View>
          </View>
          <View className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/80">
            <Text className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              Start →
            </Text>
          </View>
        </TouchableOpacity>

        {/* Upcoming Deadlines Preview */}
        <View className="flex-row items-center justify-between mb-3 px-1">
          <Text className="text-sm font-black text-slate-900 dark:text-slate-100">
            Upcoming Queue
          </Text>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => goToDeadlines()}
          >
            <Text className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              View All ({upcomingDeadlines.length}) →
            </Text>
          </TouchableOpacity>
        </View>

        {upcomingDeadlines.length > 1 ? (
          upcomingDeadlines.slice(1, 4).map((item) => {
            const cd = getLiveCountdown(item.dueDate, nowMs)
            const doneCount = item.checklist.filter((c) => c.completed).length
            const priorityStyle = PRIORITY_STYLES[item.priority]

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => goToDeadlines()}
                className={`bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 border-l-4 rounded-[24px] p-4 mb-3 ${
                  cd.isOverdue
                    ? "border-l-rose-500"
                    : cd.isUrgent
                      ? "border-l-amber-500"
                      : "border-l-indigo-500"
                }`}
              >
                <View className="flex-row items-center justify-between gap-x-2">
                  <View className="flex-1 pr-2">
                    <View className="flex-row items-center gap-x-2 mb-1">
                      <Text className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                        {item.type} • {item.subject}
                      </Text>
                      <View
                        className={`px-2 py-0.5 rounded-full ${priorityStyle.bg}`}
                      >
                        <Text
                          className={`text-[10px] font-bold ${priorityStyle.text}`}
                        >
                          {priorityStyle.label}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </Text>
                    {item.checklist.length > 0 ? (
                      <Text className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Checklist: {doneCount}/{item.checklist.length} done
                      </Text>
                    ) : null}
                  </View>

                  <View
                    className={`px-3 py-1.5 rounded-xl border ${cd.isOverdue
                        ? "bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-900"
                        : cd.isUrgent
                          ? "bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-900"
                          : "bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-900"
                      }`}
                  >
                    <Text
                      className={`text-xs font-bold ${cd.isOverdue
                          ? "text-rose-700 dark:text-rose-300"
                          : cd.isUrgent
                            ? "text-amber-700 dark:text-amber-300"
                            : "text-indigo-700 dark:text-indigo-300"
                        }`}
                    >
                      {cd.shortLabel}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            )
          })
        ) : (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => goToDeadlines()}
            className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-4 flex-row items-center justify-between"
          >
            <Text className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex-1 pr-3">
              {upcomingDeadlines.length === 1
                ? "You have 1 upcoming deadline highlighted above. Tap to manage its checklist."
                : "Manage all exams, assignments, and checklists in Deadlines."}
            </Text>
            <View className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/80">
              <Text className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                Open →
              </Text>
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Notifications Center Modal */}
      <Modal
        visible={notificationsVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View className="flex-1 justify-end bg-slate-950/60">
          <View className="bg-white dark:bg-[#0F1629] rounded-t-[32px] max-h-[82%] pb-6 border-t border-indigo-100 dark:border-slate-800">
            <View className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 self-center mt-3" />
            <View className="flex-row items-center justify-between px-6 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <View className="flex-row items-center gap-x-2">
                <MaterialIcons
                  name="notifications"
                  size={20}
                  color={accentColor}
                />
                <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
                  Notifications
                </Text>
              </View>

              <View className="flex-row items-center gap-x-3">
                {notificationHistory.length > 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleClearNotificationHistory}
                  >
                    <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      Clear Log
                    </Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => setNotificationsVisible(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name="close"
                    size={22}
                    color={isDark ? "#94a3b8" : "#64748b"}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              className="px-6"
              contentContainerStyle={{ paddingTop: 16, paddingBottom: 12 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Active Urgent / Overdue Alerts */}
              {activeAlerts.length > 0 ? (
                <View className="mb-4">
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Active Alerts
                  </Text>
                  {activeAlerts.map((alertItem) => (
                    <TouchableOpacity
                      key={alertItem.id}
                      activeOpacity={0.8}
                      onPress={() => {
                        setNotificationsVisible(false)
                        goToDeadlines()
                      }}
                      className={`rounded-2xl p-3.5 mb-2.5 flex-row items-center gap-x-3 border ${alertItem.isOverdue
                          ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900"
                          : "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900"
                        }`}
                    >
                      <View
                        className={`w-9 h-9 rounded-xl items-center justify-center ${alertItem.isOverdue
                            ? "bg-rose-100 dark:bg-rose-900/60"
                            : "bg-amber-100 dark:bg-amber-900/60"
                          }`}
                      >
                        <MaterialIcons
                          name={
                            alertItem.isOverdue ? "warning-amber" : "schedule"
                          }
                          size={19}
                          color={alertItem.isOverdue ? "#f43f5e" : "#f59e0b"}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          {alertItem.title}
                        </Text>
                        <Text
                          className={`text-[11px] font-semibold mt-0.5 ${alertItem.isOverdue
                              ? "text-rose-700 dark:text-rose-300"
                              : "text-amber-800 dark:text-amber-300"
                            }`}
                        >
                          {alertItem.message}
                        </Text>
                      </View>
                      <MaterialIcons
                        name="chevron-right"
                        size={18}
                        color="#94a3b8"
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              {/* Auto-Sent Notification Log */}
              {notificationHistory.length > 0 ? (
                <View>
                  <Text className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                    Recent Notifications
                  </Text>
                  {notificationHistory.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.8}
                      onPress={() => {
                        setNotificationsVisible(false)
                        goToDeadlines()
                      }}
                      className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-2xl p-3.5 mb-2.5 flex-row items-center gap-x-3"
                    >
                      <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                        <MaterialIcons
                          name={
                            item.deadlineType === "exam"
                              ? "school"
                              : "assignment"
                          }
                          size={18}
                          color={accentColor}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </Text>
                        <Text className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.message}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null}

              {/* Empty State */}
              {activeAlerts.length === 0 && notificationHistory.length === 0 ? (
                <View className="py-10 items-center">
                  <View className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center mb-3">
                    <MaterialIcons
                      name="notifications-paused"
                      size={28}
                      color={accentColor}
                    />
                  </View>
                  <Text className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    No Notifications Yet
                  </Text>
                  <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1 max-w-[240px]">
                    Automatic alerts for upcoming and overdue deadlines will
                    appear here.
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  )
}

export default HomeScreen