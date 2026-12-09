import CalendarPickerModal from "@/components/CalendarPickerModal"
import { useTheme } from "@/context/ThemeContext"
import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import {
  createDeadline,
  deleteDeadline,
  getUserDeadlines,
  subscribeToUserDeadlines,
  toggleDeadlineCompleted,
  updateDeadline,
  updateDeadlineChecklist,
} from "@/services/deadline.service"
import {
  scheduleDeadlineReminder,
  sendInstantDeadlineAlert,
} from "@/services/notification.service"
import {
  ChecklistItem,
  DeadlineItem,
  DeadlinePriority,
  DeadlineType,
} from "@/types/deadline"
import {
  formatDisplayDateTime,
  formatLocalDateInput,
  formatLocalTimeInput,
  getLiveCountdown,
  parseLocalDateAndTime,
  toLocalDateInputOffset,
} from "@/utils/date"
import { getFriendlyErrorMessage } from "@/utils/error"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

type FilterType = "all" | "exam" | "assignment" | "urgent" | "completed"

const PRIORITY_OPTIONS: {
  key: DeadlinePriority
  label: string
  activeBg: string
  badgeBg: string
  badgeText: string
}[] = [
    {
      key: "high",
      label: "High",
      activeBg: "bg-rose-600 border-rose-600",
      badgeBg: "bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-900",
      badgeText: "text-rose-700 dark:text-rose-300",
    },
    {
      key: "medium",
      label: "Medium",
      activeBg: "bg-amber-500 border-amber-500",
      badgeBg: "bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-900",
      badgeText: "text-amber-700 dark:text-amber-300",
    },
    {
      key: "low",
      label: "Low",
      activeBg: "bg-emerald-600 border-emerald-600",
      badgeBg: "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-900",
      badgeText: "text-emerald-700 dark:text-emerald-300",
    },
  ]

const getPriorityMeta = (priority: DeadlinePriority) => {
  return (
    PRIORITY_OPTIONS.find((p) => p.key === priority) ?? PRIORITY_OPTIONS[1]
  )
}

const DeadlinesScreen = () => {
  const router = useRouter()
  const { isDark } = useTheme()
  const { openAdd } = useLocalSearchParams<{ openAdd?: string }>()
  const { user } = useAuth()
  const { showLoader, hideLoader } = useLoader()

  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)
  const [syncError, setSyncError] = useState("")
  const [activeFilter, setActiveFilter] = useState<FilterType>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [newTaskText, setNewTaskText] = useState<Record<string, string>>({})

  // Add / Edit Modal State
  const [modalVisible, setModalVisible] = useState(false)
  const [calendarVisible, setCalendarVisible] = useState(false)
  const [editingItem, setEditingItem] = useState<DeadlineItem | null>(null)
  const [title, setTitle] = useState("")
  const [subject, setSubject] = useState("")
  const [notes, setNotes] = useState("")
  const [type, setType] = useState<DeadlineType>("assignment")
  const [priority, setPriority] = useState<DeadlinePriority>("medium")
  const [dateInput, setDateInput] = useState(() => toLocalDateInputOffset(1))
  const [timeInput, setTimeInput] = useState("23:59")
  const [formError, setFormError] = useState("")

  // Live countdown tick
  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  // Real-time Firestore subscription
  useEffect(() => {
    if (!user?.uid) return

    const unsubscribe = subscribeToUserDeadlines(
      user.uid,
      (items) => {
        setSyncError("")
        setDeadlines(items)
      },
      (err) => {
        setSyncError(
          getFriendlyErrorMessage(err, "Failed to load your deadlines.")
        )
      }
    )

    return () => unsubscribe()
  }, [user?.uid])

  const openAddModal = useCallback((defaultType: DeadlineType = "assignment") => {
    setEditingItem(null)
    setTitle("")
    setSubject("")
    setNotes("")
    setType(defaultType)
    setPriority("medium")
    setDateInput(toLocalDateInputOffset(1))
    setTimeInput("23:59")
    setFormError("")
    setModalVisible(true)
  }, [])

  // Handle Quick Action params from Home
  useEffect(() => {
    if (openAdd === "exam" || openAdd === "assignment") {
      openAddModal(openAdd)
      router.setParams({ openAdd: undefined })
    }
  }, [openAdd, openAddModal, router])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      setSyncError("")
      const data = await getUserDeadlines()
      setDeadlines(data)
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, "Failed to refresh deadlines.")
      setSyncError(msg)
      Alert.alert("Refresh Failed", msg)
    } finally {
      setRefreshing(false)
    }
  }, [])

  const filterCounts = useMemo(() => {
    const exams = deadlines.filter(
      (d) => d.type === "exam" && !d.isCompleted
    ).length
    const assignments = deadlines.filter(
      (d) => d.type === "assignment" && !d.isCompleted
    ).length
    const urgent = deadlines.filter((d) => {
      if (d.isCompleted) return false
      return new Date(d.dueDate).getTime() - nowMs <= 48 * 60 * 60 * 1000
    }).length
    const completed = deadlines.filter((d) => d.isCompleted).length
    return {
      all: deadlines.length,
      exam: exams,
      assignment: assignments,
      urgent,
      completed,
    }
  }, [deadlines, nowMs])

  const filteredDeadlines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return deadlines.filter((item) => {
      if (activeFilter === "completed" && !item.isCompleted) return false
      if (
        activeFilter === "exam" &&
        (item.type !== "exam" || item.isCompleted)
      )
        return false
      if (
        activeFilter === "assignment" &&
        (item.type !== "assignment" || item.isCompleted)
      )
        return false
      if (activeFilter === "urgent") {
        if (item.isCompleted) return false
        const diff = new Date(item.dueDate).getTime() - nowMs
        if (diff > 48 * 60 * 60 * 1000) return false
      }

      if (q) {
        const hay = `${item.title} ${item.subject} ${item.notes || ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [deadlines, activeFilter, searchQuery, nowMs])

  const openEditModal = (item: DeadlineItem) => {
    setEditingItem(item)
    setTitle(item.title)
    setSubject(item.subject)
    setNotes(item.notes || "")
    setType(item.type)
    setPriority(item.priority || "medium")

    const due = new Date(item.dueDate)
    if (!Number.isNaN(due.getTime())) {
      setDateInput(formatLocalDateInput(due))
      setTimeInput(formatLocalTimeInput(due))
    } else {
      setDateInput(toLocalDateInputOffset(1))
      setTimeInput("23:59")
    }

    setFormError("")
    setModalVisible(true)
  }

  const handleSaveDeadline = async () => {
    if (!title.trim()) {
      setFormError("Please enter a title for this deadline.")
      return
    }
    if (!subject.trim()) {
      setFormError("Please enter the module or subject name.")
      return
    }
    if (!dateInput.trim() || !timeInput.trim()) {
      setFormError("Please choose both a due date and time.")
      return
    }

    const parsedDate = parseLocalDateAndTime(dateInput, timeInput)
    if (!parsedDate) {
      setFormError(
        "Enter a valid date (YYYY-MM-DD) and 24-hour time (HH:MM), e.g. 2026-12-20 and 23:59."
      )
      return
    }

    try {
      setFormError("")
      showLoader()
      const dueIso = parsedDate.toISOString()

      if (editingItem) {
        await updateDeadline(editingItem.id, {
          title: title.trim(),
          subject: subject.trim(),
          notes: notes.trim(),
          type,
          priority,
          dueDate: dueIso,
        })
        await scheduleDeadlineReminder(
          {
            ...editingItem,
            title: title.trim(),
            subject: subject.trim(),
            notes: notes.trim(),
            type,
            priority,
            dueDate: dueIso,
          },
          1
        )
      } else {
        const created = await createDeadline({
          title: title.trim(),
          subject: subject.trim(),
          notes: notes.trim(),
          type,
          priority,
          dueDate: dueIso,
          isCompleted: false,
          checklist: [],
        })
        await scheduleDeadlineReminder(created, 1)
      }

      setModalVisible(false)
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, "Failed to save deadline.")
      setFormError(msg)
      Alert.alert("Save Failed", msg)
    } finally {
      hideLoader()
    }
  }

  const handleToggleComplete = async (item: DeadlineItem) => {
    const nextState = !item.isCompleted
    setDeadlines((prev) =>
      prev.map((d) => (d.id === item.id ? { ...d, isCompleted: nextState } : d))
    )
    try {
      await toggleDeadlineCompleted(item.id, nextState)
    } catch (err) {
      Alert.alert(
        "Update Failed",
        getFriendlyErrorMessage(err, "Could not update completion status.")
      )
      onRefresh()
    }
  }

  const handleNotifyDeadline = async (item: DeadlineItem) => {
    const sent = await sendInstantDeadlineAlert(item)
    await scheduleDeadlineReminder(item, 1)

    const cd = getLiveCountdown(item.dueDate, Date.now())
    const categoryLabel = item.type === "exam" ? "Exam" : "Assignment"

    Alert.alert(
      sent ? "Notification Sent" : "Reminder Scheduled",
      sent
        ? `${categoryLabel} "${item.title}" — ${cd.isOverdue ? "Overdue!" : `${cd.label} remaining.`
        }`
        : `Notifications are disabled on this device. Enable notification permissions in device settings to receive alerts for "${item.title}".`
    )
  }

  const handleDelete = (item: DeadlineItem) => {
    Alert.alert(
      "Delete Deadline",
      `Are you sure you want to remove "${item.title}"? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              showLoader()
              await deleteDeadline(item.id)
              setDeadlines((prev) => prev.filter((d) => d.id !== item.id))
            } catch (err) {
              Alert.alert(
                "Delete Failed",
                getFriendlyErrorMessage(err, "Could not delete this deadline.")
              )
            } finally {
              hideLoader()
            }
          },
        },
      ]
    )
  }

  const syncChecklist = async (
    deadlineId: string,
    updatedChecklist: ChecklistItem[]
  ) => {
    setDeadlines((prev) =>
      prev.map((d) =>
        d.id === deadlineId ? { ...d, checklist: updatedChecklist } : d
      )
    )
    try {
      await updateDeadlineChecklist(deadlineId, updatedChecklist)
    } catch (err) {
      Alert.alert(
        "Checklist Sync Error",
        getFriendlyErrorMessage(err, "Could not update checklist item.")
      )
      onRefresh()
    }
  }

  const handleAddChecklistItem = async (deadline: DeadlineItem) => {
    const text = (newTaskText[deadline.id] || "").trim()
    if (!text) return

    const updatedChecklist: ChecklistItem[] = [
      ...deadline.checklist,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: text, completed: false },
    ]
    setNewTaskText((prev) => ({ ...prev, [deadline.id]: "" }))
    await syncChecklist(deadline.id, updatedChecklist)
  }

  const handleToggleChecklistItem = async (
    deadline: DeadlineItem,
    taskId: string
  ) => {
    const updatedChecklist = deadline.checklist.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    )
    await syncChecklist(deadline.id, updatedChecklist)
  }

  const handleRemoveChecklistItem = async (
    deadline: DeadlineItem,
    taskId: string
  ) => {
    const updatedChecklist = deadline.checklist.filter((t) => t.id !== taskId)
    await syncChecklist(deadline.id, updatedChecklist)
  }

  const accentColor = isDark ? "#818cf8" : "#4f46e5"
  const placeholderColor = isDark ? "#64748b" : "#94a3b8"

  const renderDeadlineCard = ({ item }: { item: DeadlineItem }) => {
    const cd = getLiveCountdown(item.dueDate, nowMs)
    const isExpanded = expandedId === item.id
    const doneTasks = item.checklist.filter((c) => c.completed).length
    const totalTasks = item.checklist.length
    const checklistPercent =
      totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0
    const priorityMeta = getPriorityMeta(item.priority)

    const countdownBg = item.isCompleted
      ? "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200 dark:border-emerald-900"
      : cd.isOverdue
        ? "bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-900"
        : cd.isUrgent
          ? "bg-amber-50 dark:bg-amber-950/70 border-amber-200 dark:border-amber-900"
          : "bg-indigo-50 dark:bg-indigo-950/70 border-indigo-200 dark:border-indigo-900"

    const countdownText = item.isCompleted
      ? "text-emerald-700 dark:text-emerald-300"
      : cd.isOverdue
        ? "text-rose-700 dark:text-rose-300"
        : cd.isUrgent
          ? "text-amber-700 dark:text-amber-300"
          : "text-indigo-700 dark:text-indigo-300"

    const statusBorderClass = item.isCompleted
      ? "border-l-emerald-500"
      : cd.isOverdue
        ? "border-l-rose-500"
        : cd.isUrgent
          ? "border-l-amber-500"
          : item.type === "exam"
            ? "border-l-purple-500"
            : "border-l-indigo-500"

    return (
      <View
        className={`bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 border-l-4 ${statusBorderClass} rounded-[28px] p-5 mb-4`}
      >
        {/* Top Badges */}
        <View className="flex-row items-center justify-between gap-x-2 mb-3">
          <View className="flex-row items-center gap-x-1.5 flex-1 flex-wrap">
            <View
              className={`px-2.5 py-1 rounded-full ${item.type === "exam"
                  ? "bg-purple-50 dark:bg-purple-950/70"
                  : "bg-sky-50 dark:bg-sky-950/70"
                }`}
            >
              <Text
                numberOfLines={1}
                className={`text-[10px] font-extrabold uppercase ${item.type === "exam"
                    ? "text-purple-700 dark:text-purple-300"
                    : "text-sky-700 dark:text-sky-300"
                  }`}
              >
                {item.type} • {item.subject}
              </Text>
            </View>

            <View
              className={`px-2 py-0.5 rounded-full border ${priorityMeta.badgeBg}`}
            >
              <Text className={`text-[10px] font-bold ${priorityMeta.badgeText}`}>
                {priorityMeta.label}
              </Text>
            </View>
          </View>

          <View className={`px-3 py-1 rounded-full border ${countdownBg}`}>
            <Text className={`text-[11px] font-bold ${countdownText}`}>
              {item.isCompleted
                ? "Completed"
                : cd.isOverdue
                  ? "Overdue"
                  : `${cd.label} left`}
            </Text>
          </View>
        </View>

        {/* Title & Complete Toggle */}
        <View className="flex-row items-start gap-x-3">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => handleToggleComplete(item)}
            className="mt-0.5"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <MaterialIcons
              name={item.isCompleted ? "check-circle" : "radio-button-unchecked"}
              size={24}
              color={item.isCompleted ? "#10b981" : placeholderColor}
            />
          </TouchableOpacity>

          <View className="flex-1">
            <Text
              className={`text-base font-bold leading-5 ${item.isCompleted
                  ? "line-through text-slate-400 dark:text-slate-500"
                  : "text-slate-900 dark:text-slate-100"
                }`}
            >
              {item.title}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Due: {formatDisplayDateTime(item.dueDate)}
            </Text>
            {item.notes ? (
              <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 italic">
                {item.notes}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Visual Checklist Progress Bar */}
        {totalTasks > 0 ? (
          <View className="mt-3.5">
            <View className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <View
                style={{ width: `${checklistPercent}%` }}
                className={`h-full rounded-full ${checklistPercent === 100 ? "bg-emerald-500" : "bg-indigo-600"
                  }`}
              />
            </View>
          </View>
        ) : null}

        {/* Footer Actions */}
        <View className="flex-row items-center justify-between mt-3.5 pt-3.5 border-t border-slate-100 dark:border-slate-800">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setExpandedId(isExpanded ? null : item.id)}
            className="flex-row items-center gap-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70"
          >
            <MaterialIcons name="checklist" size={17} color={accentColor} />
            <Text className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
              Checklist ({doneTasks}/{totalTasks})
            </Text>
            <MaterialIcons
              name={isExpanded ? "expand-less" : "expand-more"}
              size={17}
              color={accentColor}
            />
          </TouchableOpacity>

          <View className="flex-row items-center gap-x-2">
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => handleNotifyDeadline(item)}
              className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center"
            >
              <MaterialIcons
                name="notifications-active"
                size={18}
                color={accentColor}
              />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => openEditModal(item)}
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <MaterialIcons name="edit" size={18} color={placeholderColor} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => handleDelete(item)}
              className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 items-center justify-center"
            >
              <MaterialIcons name="delete-outline" size={19} color="#f43f5e" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Expandable Study Checklist */}
        {isExpanded && (
          <View className="mt-3.5 bg-[#F4F5FA] dark:bg-[#070B19]/70 border border-indigo-100/70 dark:border-slate-800 rounded-2xl p-3.5">
            {item.checklist.length === 0 ? (
              <Text className="text-xs text-slate-400 dark:text-slate-500 mb-2">
                No study steps yet. Break this down into small tasks below.
              </Text>
            ) : (
              item.checklist.map((task) => (
                <View
                  key={task.id}
                  className="flex-row items-center justify-between py-1.5"
                >
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleToggleChecklistItem(item, task.id)}
                    className="flex-row items-center gap-x-2.5 flex-1"
                  >
                    <MaterialIcons
                      name={
                        task.completed ? "check-box" : "check-box-outline-blank"
                      }
                      size={19}
                      color={task.completed ? accentColor : placeholderColor}
                    />
                    <Text
                      className={`text-xs flex-1 ${task.completed
                          ? "line-through text-slate-400 dark:text-slate-500"
                          : "text-slate-700 dark:text-slate-300"
                        }`}
                    >
                      {task.title}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleRemoveChecklistItem(item, task.id)}
                    className="pl-2"
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <MaterialIcons name="close" size={16} color={placeholderColor} />
                  </TouchableOpacity>
                </View>
              ))
            )}

            <View className="flex-row items-center gap-x-2 mt-2">
              <TextInput
                value={newTaskText[item.id] || ""}
                onChangeText={(txt) =>
                  setNewTaskText((prev) => ({
                    ...prev,
                    [item.id]: txt,
                  }))
                }
                onSubmitEditing={() => handleAddChecklistItem(item)}
                returnKeyType="done"
                placeholder="Add study step..."
                placeholderTextColor={placeholderColor}
                className="flex-1 bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100"
              />
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleAddChecklistItem(item)}
                className="bg-indigo-600 px-3.5 py-2.5 rounded-xl"
              >
                <Text className="text-white text-xs font-extrabold">Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    )
  }

  return (
    <View className="flex-1 bg-[#F4F5FA] dark:bg-[#070B19]">
      {/* Header */}
      <View className="px-6 pt-5 pb-4 bg-white dark:bg-[#0F1629] border-b border-indigo-100/70 dark:border-slate-800 flex-row items-center justify-between">
        <View>
          <Text className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
            PrepTrack Planner
          </Text>
          <Text className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            Deadlines
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => openAddModal("assignment")}
          className="bg-indigo-600 px-4 py-2.5 rounded-2xl flex-row items-center gap-x-1.5"
        >
          <MaterialIcons name="add" size={18} color="#ffffff" />
          <Text className="text-white text-xs font-extrabold">New Deadline</Text>
        </TouchableOpacity>
      </View>

      {/* Pinned Search & Filter Section */}
      <View className="px-6 pt-4 pb-2 bg-[#F4F5FA] dark:bg-[#070B19]">
        {syncError ? (
          <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl p-3.5 mb-3 flex-row items-center">
            <MaterialIcons name="error-outline" size={18} color="#e11d48" />
            <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2 flex-1">
              {syncError}
            </Text>
          </View>
        ) : null}

        {/* Search Input */}
        <View className="flex-row items-center bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[22px] px-3 py-2 mb-3">
          <View className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
            <MaterialIcons name="search" size={18} color={accentColor} />
          </View>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by title or module..."
            placeholderTextColor={placeholderColor}
            className="flex-1 ml-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 py-1.5"
          />
          {searchQuery ? (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="close" size={17} color={placeholderColor} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-2"
          contentContainerStyle={{ gap: 8 }}
        >
          {(
            [
              { key: "all", label: "All", count: filterCounts.all },
              { key: "exam", label: "Exams", count: filterCounts.exam },
              {
                key: "assignment",
                label: "Assignments",
                count: filterCounts.assignment,
              },
              { key: "urgent", label: "Urgent", count: filterCounts.urgent },
              {
                key: "completed",
                label: "Completed",
                count: filterCounts.completed,
              },
            ] as { key: FilterType; label: string; count: number }[]
          ).map((tab) => {
            const active = activeFilter === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.8}
                onPress={() => setActiveFilter(tab.key)}
                className={`px-3.5 py-2 rounded-full border flex-row items-center gap-x-1.5 ${active
                    ? "bg-indigo-600 border-indigo-600"
                    : "bg-white dark:bg-[#0F1629] border-indigo-100/80 dark:border-slate-800"
                  }`}
              >
                <Text
                  className={`text-xs font-bold ${active ? "text-white" : "text-slate-600 dark:text-slate-300"
                    }`}
                >
                  {tab.label}
                </Text>
                <View
                  className={`px-1.5 py-0.5 rounded-full ${active ? "bg-white/20" : "bg-slate-100 dark:bg-slate-800"
                    }`}
                >
                  <Text
                    className={`text-[10px] font-extrabold ${active
                        ? "text-white"
                        : "text-slate-500 dark:text-slate-400"
                      }`}
                  >
                    {tab.count}
                  </Text>
                </View>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      </View>

      {/* Virtualized Deadlines FlatList */}
      <FlatList
        data={filteredDeadlines}
        keyExtractor={(item) => item.id}
        renderItem={renderDeadlineCard}
        extraData={{ nowMs, expandedId, newTaskText, isDark }}
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 40 }}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={accentColor}
          />
        }
        ListEmptyComponent={
          <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[32px] p-8 items-center mt-2">
            <View className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center mb-3">
              <MaterialIcons name="event-note" size={28} color={accentColor} />
            </View>
            <Text className="text-base font-bold text-slate-900 dark:text-slate-100">
              {searchQuery ? "No matching deadlines" : "No deadlines here"}
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400 text-center mt-1.5 leading-5 max-w-[240px]">
              {searchQuery
                ? "Try clearing your search filter or switching tabs."
                : "Tap New Deadline above to add an exam or assignment countdown."}
            </Text>
            {!searchQuery ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => openAddModal("assignment")}
                className="mt-4 bg-indigo-600 px-4 py-2.5 rounded-2xl flex-row items-center gap-x-1.5"
              >
                <MaterialIcons name="add" size={16} color="#ffffff" />
                <Text className="text-white text-xs font-bold">
                  Add Exam or Assignment
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      {/* Add / Edit Deadline Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-end bg-slate-950/60"
        >
          <View className="bg-white dark:bg-[#0F1629] rounded-t-[32px] max-h-[90%] border-t border-indigo-100 dark:border-slate-800">
            <View className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 self-center mt-3" />
            <View className="flex-row items-center justify-between px-6 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
                {editingItem ? "Edit Deadline" : "New Exam / Assignment"}
              </Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="close" size={22} color={placeholderColor} />
              </TouchableOpacity>
            </View>

            <ScrollView
              className="px-6"
              contentContainerStyle={{ paddingTop: 16, paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {formError ? (
                <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl p-3 mb-4 flex-row items-center">
                  <MaterialIcons
                    name="error-outline"
                    size={18}
                    color="#e11d48"
                  />
                  <Text className="text-xs font-semibold text-rose-700 dark:text-rose-300 ml-2 flex-1">
                    {formError}
                  </Text>
                </View>
              ) : null}

              {/* Category Toggle */}
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Category
              </Text>
              <View className="flex-row gap-x-2.5 mb-4">
                {(["assignment", "exam"] as DeadlineType[]).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setType(t)}
                    className={`flex-1 py-2.5 rounded-2xl border items-center flex-row justify-center gap-x-1.5 ${type === t
                        ? "bg-indigo-600 border-indigo-600"
                        : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                      }`}
                  >
                    <MaterialIcons
                      name={t === "exam" ? "school" : "assignment"}
                      size={16}
                      color={type === t ? "#ffffff" : placeholderColor}
                    />
                    <Text
                      className={`text-xs font-bold uppercase ${type === t
                          ? "text-white"
                          : "text-slate-600 dark:text-slate-300"
                        }`}
                    >
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Priority Selector */}
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Priority Level
              </Text>
              <View className="flex-row gap-x-2 mb-4">
                {PRIORITY_OPTIONS.map((opt) => {
                  const active = priority === opt.key
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => setPriority(opt.key)}
                      className={`flex-1 py-2 rounded-2xl border items-center ${active
                          ? opt.activeBg
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        }`}
                    >
                      <Text
                        className={`text-xs font-bold ${active
                            ? "text-white"
                            : "text-slate-600 dark:text-slate-300"
                          }`}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              {/* Title */}
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Title
              </Text>
              <TextInput
                value={title}
                onChangeText={(val) => {
                  setTitle(val)
                  if (formError) setFormError("")
                }}
                placeholder="e.g. AMD Final Coursework"
                placeholderTextColor={placeholderColor}
                className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-slate-100 mb-3.5"
              />

              {/* Subject */}
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Module / Subject
              </Text>
              <TextInput
                value={subject}
                onChangeText={(val) => {
                  setSubject(val)
                  if (formError) setFormError("")
                }}
                placeholder="e.g. Advanced Mobile Development"
                placeholderTextColor={placeholderColor}
                className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-slate-100 mb-3.5"
              />

              {/* Due Date & Time */}
              <View className="flex-row gap-x-3 mb-2.5">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Due Date
                  </Text>
                  <View className="flex-row items-center bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-3.5">
                    <TextInput
                      value={dateInput}
                      onChangeText={(val) => {
                        setDateInput(val)
                        if (formError) setFormError("")
                      }}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={placeholderColor}
                      className="flex-1 py-3 text-sm text-slate-900 dark:text-slate-100"
                    />
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setCalendarVisible(true)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <MaterialIcons
                        name="calendar-today"
                        size={18}
                        color={accentColor}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View className="w-28">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Time (24h)
                  </Text>
                  <TextInput
                    value={timeInput}
                    onChangeText={(val) => {
                      setTimeInput(val)
                      if (formError) setFormError("")
                    }}
                    placeholder="23:59"
                    placeholderTextColor={placeholderColor}
                    className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100"
                  />
                </View>
              </View>

              {/* Quick Date Presets */}
              <View className="flex-row flex-wrap gap-2 mb-3">
                {[
                  { label: "Today", days: 0 },
                  { label: "Tomorrow", days: 1 },
                  { label: "+3 Days", days: 3 },
                  { label: "+1 Week", days: 7 },
                ].map((preset) => {
                  const presetDate = toLocalDateInputOffset(preset.days)
                  const selected = dateInput === presetDate
                  return (
                    <TouchableOpacity
                      key={preset.label}
                      onPress={() => setDateInput(presetDate)}
                      className={`px-3 py-1.5 rounded-xl border ${selected
                          ? "bg-indigo-50 dark:bg-indigo-950/70 border-indigo-300 dark:border-indigo-700"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        }`}
                    >
                      <Text
                        className={`text-xs font-bold ${selected
                            ? "text-indigo-700 dark:text-indigo-300"
                            : "text-slate-600 dark:text-slate-300"
                          }`}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              {/* Quick Time Presets */}
              <View className="flex-row flex-wrap gap-2 mb-4">
                {["09:00", "12:00", "17:00", "23:59"].map((presetTime) => {
                  const selected = timeInput === presetTime
                  return (
                    <TouchableOpacity
                      key={presetTime}
                      onPress={() => setTimeInput(presetTime)}
                      className={`px-2.5 py-1 rounded-xl border ${selected
                          ? "bg-indigo-50 dark:bg-indigo-950/70 border-indigo-300 dark:border-indigo-700"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                        }`}
                    >
                      <Text
                        className={`text-[11px] font-bold ${selected
                            ? "text-indigo-700 dark:text-indigo-300"
                            : "text-slate-500 dark:text-slate-400"
                          }`}
                      >
                        {presetTime}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              {/* Optional Notes */}
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Notes / Room (Optional)
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="e.g. Hall B2 • Submit PDF on LMS"
                placeholderTextColor={placeholderColor}
                className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-slate-100 mb-5"
              />

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSaveDeadline}
                className="bg-indigo-600 rounded-2xl py-4 items-center"
              >
                <Text className="text-white text-sm font-extrabold">
                  {editingItem ? "Update Deadline" : "Save Deadline"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Interactive Calendar Date Picker */}
      <CalendarPickerModal
        visible={calendarVisible}
        selectedDate={dateInput}
        onSelectDate={(dateStr) => setDateInput(dateStr)}
        onClose={() => setCalendarVisible(false)}
      />
    </View>
  )
}

export default DeadlinesScreen