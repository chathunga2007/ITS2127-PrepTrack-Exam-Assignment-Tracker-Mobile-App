import { useTheme } from "@/context/ThemeContext"
import { useAuth } from "@/hooks/userAuth"
import { subscribeToUserDeadlines } from "@/services/deadline.service"
import {
  addFocusSession,
  cancelFocusNotification,
  clearFocusSessions,
  FocusSession,
  getFocusSessions,
  getTodayFocusStats,
  scheduleFocusCompleteNotification,
} from "@/services/focus.service"
import { DeadlineItem } from "@/types/deadline"
import { pad2 } from "@/utils/date"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native"

type FocusPresetKey = "pomodoro" | "deep" | "break" | "custom"

const FOCUS_PRESETS: {
  key: FocusPresetKey
  label: string
  minutes: number
  isBreak: boolean
  tag: string
}[] = [
  {
    key: "pomodoro",
    label: "25m Focus",
    minutes: 25,
    isBreak: false,
    tag: "FOCUS SESSION",
  },
  {
    key: "deep",
    label: "50m Deep",
    minutes: 50,
    isBreak: false,
    tag: "DEEP STUDY",
  },
  {
    key: "break",
    label: "5m Break",
    minutes: 5,
    isBreak: true,
    tag: "SHORT BREAK",
  },
  {
    key: "custom",
    label: "Custom",
    minutes: 30,
    isBreak: false,
    tag: "CUSTOM FOCUS",
  },
]

const formatClock = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${pad2(mins)}:${pad2(secs)}`
}

const FocusScreen = () => {
  const { isDark } = useTheme()
  const { user } = useAuth()

  const [presetKey, setPresetKey] = useState<FocusPresetKey>("pomodoro")
  const [customMinutesInput, setCustomMinutesInput] = useState("30")
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60)
  const [isRunning, setIsRunning] = useState(false)
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
  const [selectedDeadlineId, setSelectedDeadlineId] = useState<string>("general")
  const [sessions, setSessions] = useState<FocusSession[]>([])

  const endTimeMsRef = useRef<number | null>(null)
  const notifIdRef = useRef<string | null>(null)

  const currentPreset = useMemo(
    () => FOCUS_PRESETS.find((p) => p.key === presetKey) ?? FOCUS_PRESETS[0],
    [presetKey]
  )

  const parsedCustomMinutes = useMemo(() => {
    const num = Number.parseInt(customMinutesInput, 10)
    if (Number.isNaN(num)) return 30
    return Math.min(180, Math.max(1, num))
  }, [customMinutesInput])

  const activeMinutes =
    presetKey === "custom" ? parsedCustomMinutes : currentPreset.minutes

  const activeDeadlines = useMemo(
    () => deadlines.filter((d) => !d.isCompleted),
    [deadlines]
  )

  const selectedDeadline = useMemo(
    () => activeDeadlines.find((d) => d.id === selectedDeadlineId) ?? null,
    [activeDeadlines, selectedDeadlineId]
  )

  const targetLabel = selectedDeadline
    ? selectedDeadline.title
    : "General Study"

  useEffect(() => {
    if (!user?.uid) {
      setDeadlines([])
      setSessions([])
      return
    }

    getFocusSessions(user.uid).then(setSessions)
    const unsubscribe = subscribeToUserDeadlines(
      user.uid,
      (items) => setDeadlines(items),
      () => {}
    )
    return () => unsubscribe()
  }, [user?.uid])

  const completeSession = useCallback(async () => {
    endTimeMsRef.current = null
    notifIdRef.current = null
    setIsRunning(false)
    setSecondsLeft(activeMinutes * 60)
    Vibration.vibrate(400)

    if (!currentPreset.isBreak) {
      const updated = await addFocusSession(user?.uid, {
        label: targetLabel,
        subject: selectedDeadline?.subject,
        minutes: activeMinutes,
      })
      setSessions(updated)
      Alert.alert(
        "Focus Complete!",
        `You completed ${activeMinutes} minutes studying "${targetLabel}".`
      )
    } else {
      Alert.alert("Break Finished", "Ready for your next study session?")
    }
  }, [
    activeMinutes,
    currentPreset.isBreak,
    user?.uid,
    targetLabel,
    selectedDeadline?.subject,
  ])

  useEffect(() => {
    if (!isRunning) return

    const timer = setInterval(() => {
      if (!endTimeMsRef.current) return
      const remaining = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      )
      setSecondsLeft(remaining)
      if (remaining === 0) {
        clearInterval(timer)
        completeSession()
      }
    }, 500)

    return () => clearInterval(timer)
  }, [isRunning, completeSession])

  const handleToggleTimer = async () => {
    if (isRunning) {
      endTimeMsRef.current = null
      setIsRunning(false)
      await cancelFocusNotification(notifIdRef.current)
      notifIdRef.current = null
      return
    }

    if (presetKey === "custom") {
      const rawNum = Number.parseInt(customMinutesInput.trim(), 10)
      if (Number.isNaN(rawNum) || rawNum < 1 || rawNum > 180) {
        Alert.alert(
          "Invalid Duration",
          "Please enter a custom study duration between 1 and 180 minutes."
        )
        return
      }
    }

    const remaining = secondsLeft > 0 ? secondsLeft : activeMinutes * 60
    endTimeMsRef.current = Date.now() + remaining * 1000
    setSecondsLeft(remaining)
    setIsRunning(true)

    notifIdRef.current = await scheduleFocusCompleteNotification(
      remaining,
      currentPreset.isBreak,
      targetLabel
    )
  }

  const handleResetTimer = async () => {
    endTimeMsRef.current = null
    setIsRunning(false)
    setSecondsLeft(activeMinutes * 60)
    await cancelFocusNotification(notifIdRef.current)
    notifIdRef.current = null
  }

  const handleSelectPreset = async (nextKey: FocusPresetKey) => {
    if (nextKey === presetKey) return
    const next = FOCUS_PRESETS.find((p) => p.key === nextKey)
    if (!next) return

    const nextMinutes =
      nextKey === "custom" ? parsedCustomMinutes : next.minutes

    endTimeMsRef.current = null
    setIsRunning(false)
    setPresetKey(nextKey)
    setSecondsLeft(nextMinutes * 60)
    await cancelFocusNotification(notifIdRef.current)
    notifIdRef.current = null
  }

  const updateCustomMinutes = (nextVal: number) => {
    if (isRunning) return
    const clamped = Math.min(180, Math.max(1, nextVal))
    setCustomMinutesInput(String(clamped))
    setSecondsLeft(clamped * 60)
  }

  const handleCustomInputChange = (val: string) => {
    const digitsOnly = val.replace(/[^0-9]/g, "")
    setCustomMinutesInput(digitsOnly)
    if (!isRunning && digitsOnly) {
      const num = Number.parseInt(digitsOnly, 10)
      if (!Number.isNaN(num) && num >= 1 && num <= 180) {
        setSecondsLeft(num * 60)
      }
    }
  }

  const handleClearSessions = () => {
    Alert.alert(
      "Clear Study Log",
      "Remove all recorded focus sessions from this device?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            await clearFocusSessions(user?.uid)
            setSessions([])
          },
        },
      ]
    )
  }

  const totalSeconds = activeMinutes * 60
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
  )
  const todayStats = useMemo(() => getTodayFocusStats(sessions), [sessions])
  const accentColor = isDark ? "#818cf8" : "#4f46e5"

  return (
    <View className="flex-1 bg-[#F4F5FA] dark:bg-[#070B19]">
      {/* Header */}
      <View className="px-6 pt-5 pb-4 bg-white dark:bg-[#0F1629] border-b border-indigo-100/70 dark:border-slate-800 flex-row items-center justify-between">
        <View>
          <Text className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            PrepTrack Focus
          </Text>
          <Text className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            Study Timer
          </Text>
        </View>

        <View className="bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-100 dark:border-indigo-900/70 px-3.5 py-2 rounded-2xl flex-row items-center gap-x-1.5">
          <MaterialIcons
            name="local-fire-department"
            size={17}
            color={accentColor}
          />
          <Text className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
            Today: {todayStats.todayMinutes}m
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 18, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Preset Mode Selector */}
        <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[22px] p-1.5 flex-row gap-x-1.5 mb-4">
          {FOCUS_PRESETS.map((preset) => {
            const active = preset.key === presetKey
            return (
              <TouchableOpacity
                key={preset.key}
                activeOpacity={0.8}
                onPress={() => handleSelectPreset(preset.key)}
                className={`flex-1 py-2.5 rounded-2xl items-center ${
                  active
                    ? preset.isBreak
                      ? "bg-emerald-600"
                      : "bg-indigo-600"
                    : "bg-transparent"
                }`}
              >
                <Text
                  className={`text-[11px] font-extrabold ${
                    active
                      ? "text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Custom Minutes Control (only shown in Custom mode) */}
        {presetKey === "custom" ? (
          <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[22px] p-3 mb-5 flex-row items-center justify-between gap-x-2">
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRunning}
              onPress={() => updateCustomMinutes(parsedCustomMinutes - 5)}
              className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60"
            >
              <Text className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                -5m
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRunning}
              onPress={() => updateCustomMinutes(parsedCustomMinutes - 1)}
              className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                -1
              </Text>
            </TouchableOpacity>

            <View className="flex-1 flex-row items-center justify-center bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1.5">
              <TextInput
                value={customMinutesInput}
                onChangeText={handleCustomInputChange}
                editable={!isRunning}
                keyboardType="number-pad"
                maxLength={3}
                className="text-sm font-black text-slate-900 dark:text-slate-100 text-center min-w-[36px] py-0.5"
              />
              <Text className="text-[11px] font-bold text-slate-400 dark:text-slate-500 ml-1">
                min
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRunning}
              onPress={() => updateCustomMinutes(parsedCustomMinutes + 1)}
              className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              <Text className="text-xs font-bold text-slate-700 dark:text-slate-200">
                +1
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isRunning}
              onPress={() => updateCustomMinutes(parsedCustomMinutes + 5)}
              className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60"
            >
              <Text className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                +5m
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Study Target Picker */}
        <Text className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2 ml-1">
          Studying For
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-5"
          contentContainerStyle={{ gap: 8 }}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setSelectedDeadlineId("general")}
            className={`px-3.5 py-2 rounded-full border ${
              selectedDeadlineId === "general"
                ? "bg-indigo-600 border-indigo-600"
                : "bg-white dark:bg-[#0F1629] border-indigo-100/80 dark:border-slate-800"
            }`}
          >
            <Text
              className={`text-xs font-extrabold ${
                selectedDeadlineId === "general"
                  ? "text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              General Study
            </Text>
          </TouchableOpacity>

          {activeDeadlines.map((item) => {
            const active = selectedDeadlineId === item.id
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.8}
                onPress={() => setSelectedDeadlineId(item.id)}
                className={`px-3.5 py-2 rounded-full border ${
                  active
                    ? "bg-indigo-600 border-indigo-600"
                    : "bg-white dark:bg-[#0F1629] border-indigo-100/80 dark:border-slate-800"
                }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-xs font-extrabold max-w-[180px] ${
                    active
                      ? "text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {item.title}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>

        {/* Hero Timer Card */}
        <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[32px] p-6 items-center mb-5 relative overflow-hidden">
          <View
            className={`absolute -top-12 -right-12 w-32 h-32 rounded-full ${
              currentPreset.isBreak
                ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                : "bg-indigo-50/80 dark:bg-indigo-950/30"
            }`}
          />
          <View
            className={`px-3.5 py-1.5 rounded-full mb-5 ${
              currentPreset.isBreak
                ? "bg-emerald-50 dark:bg-emerald-950/70"
                : "bg-indigo-50 dark:bg-indigo-950/70"
            }`}
          >
            <Text
              className={`text-[11px] font-extrabold uppercase tracking-widest ${
                currentPreset.isBreak
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-indigo-600 dark:text-indigo-400"
              }`}
            >
              {currentPreset.tag}
            </Text>
          </View>

          {/* Timer Double-Ring Halo */}
          <View
            className={`w-60 h-60 rounded-full items-center justify-center mb-5 ${
              currentPreset.isBreak
                ? "bg-emerald-50/70 dark:bg-emerald-950/25"
                : isRunning
                  ? "bg-indigo-100/70 dark:bg-indigo-950/45"
                  : "bg-[#F4F5FA] dark:bg-slate-900/70"
            }`}
          >
            <View
              className={`w-52 h-52 rounded-full border-[6px] items-center justify-center ${
                currentPreset.isBreak
                  ? "border-emerald-500/80 bg-white dark:bg-[#0F1629]"
                  : isRunning
                    ? "border-indigo-600 bg-white dark:bg-[#0F1629]"
                    : "border-indigo-200 dark:border-indigo-900 bg-white dark:bg-[#0F1629]"
              }`}
            >
              <Text
                style={{ fontVariant: ["tabular-nums"] }}
                className="text-5xl font-black text-slate-900 dark:text-slate-100 tracking-tight"
              >
                {formatClock(secondsLeft)}
              </Text>
              <Text
                numberOfLines={1}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-2 max-w-[160px]"
              >
                {currentPreset.isBreak ? "Relax & recharge" : targetLabel}
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-6">
            <View
              style={{ width: `${progressPercent}%` }}
              className={`h-full rounded-full ${
                currentPreset.isBreak ? "bg-emerald-500" : "bg-indigo-600"
              }`}
            />
          </View>

          {/* Controls */}
          <View className="flex-row items-center gap-x-3 w-full">
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleToggleTimer}
              className={`flex-1 py-4 rounded-2xl flex-row items-center justify-center gap-x-2 ${
                isRunning
                  ? "bg-amber-500"
                  : currentPreset.isBreak
                    ? "bg-emerald-600"
                    : "bg-indigo-600"
              }`}
            >
              <MaterialIcons
                name={isRunning ? "pause" : "play-arrow"}
                size={22}
                color="#ffffff"
              />
              <Text className="text-white text-sm font-bold">
                {isRunning
                  ? "Pause"
                  : secondsLeft < totalSeconds
                    ? "Resume"
                    : "Start Focus"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleResetTimer}
              className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 items-center justify-center"
            >
              <MaterialIcons
                name="refresh"
                size={22}
                color={isDark ? "#cbd5e1" : "#475569"}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Today's Stats */}
        <View className="flex-row gap-x-3 mb-5">
          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Today&apos;s Focus
              </Text>
              <View className="w-7 h-7 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                <MaterialIcons name="schedule" size={15} color={accentColor} />
              </View>
            </View>
            <Text className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1.5">
              {todayStats.todayMinutes}m
            </Text>
          </View>

          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Sessions Done
              </Text>
              <View className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 items-center justify-center">
                <MaterialIcons name="check-circle" size={15} color="#10b981" />
              </View>
            </View>
            <Text className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5">
              {todayStats.todaySessions}
            </Text>
          </View>
        </View>

        {/* Recent Sessions */}
        <View className="flex-row items-center justify-between mb-2.5 px-1">
          <Text className="text-sm font-black text-slate-900 dark:text-slate-100">
            Recent Sessions
          </Text>
          {sessions.length > 0 ? (
            <TouchableOpacity activeOpacity={0.75} onPress={handleClearSessions}>
              <Text className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                Clear
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {sessions.length === 0 ? (
          <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] p-6 items-center">
            <View className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center mb-2">
              <MaterialIcons name="timer" size={24} color={accentColor} />
            </View>
            <Text className="text-xs font-extrabold text-slate-800 dark:text-slate-200 mt-1">
              No focus sessions recorded yet
            </Text>
            <Text className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 text-center">
              Start a 25m or 50m study session above to track your daily focus.
            </Text>
          </View>
        ) : (
          sessions.slice(0, 5).map((session) => (
            <View
              key={session.id}
              className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 border-l-4 border-l-indigo-500 rounded-[22px] p-3.5 mb-2.5 flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-x-3 flex-1 pr-2">
                <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons name="check" size={18} color={accentColor} />
                </View>
                <View className="flex-1">
                  <Text
                    numberOfLines={1}
                    className="text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    {session.label}
                  </Text>
                  <Text className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {session.subject || "Study Session"}
                  </Text>
                </View>
              </View>

              <View className="bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-900 px-2.5 py-1 rounded-xl">
                <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  +{session.minutes}m
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  )
}

export default FocusScreen
