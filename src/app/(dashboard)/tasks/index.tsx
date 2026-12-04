import { useLoader } from "@/hooks/useLoader"
import {
    deleteDeadline,
    getUserDeadlines,
    toggleDeadlineCompleted,
    updateDeadlineChecklist,
} from "@/services/deadline.service"
import {
    checkAndSendAutoDeadlineAlerts,
    scheduleDeadlineReminder,
    sendInstantDeadlineAlert,
} from "@/services/notification.service"
import { ChecklistItem, DeadlineItem } from "@/types/deadline"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
    Alert,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

type FilterType = "all" | "exam" | "assignment" | "completed"

const getLiveCountdownInfo = (
    dueDateIso: string,
    isCompleted: boolean,
    currentMs: number
) => {
    if (isCompleted) {
        return {
            label: "Completed",
            badgeBg: "bg-emerald-50 border-emerald-200",
            badgeText: "text-emerald-700",
        }
    }

    const diffMs = new Date(dueDateIso).getTime() - currentMs
    if (diffMs <= 0) {
        return {
            label: "Overdue",
            badgeBg: "bg-rose-50 border-rose-200",
            badgeText: "text-rose-600",
        }
    }

    const totalSeconds = Math.floor(diffMs / 1000)
    const days = Math.floor(totalSeconds / 86400)
    const hours = Math.floor((totalSeconds % 86400) / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60

    const text =
        days > 0
            ? `${days}d ${hours}h ${minutes}m ${seconds}s left`
            : `${hours}h ${minutes}m ${seconds}s left`

    const urgent = days <= 3
    return {
        label: text,
        badgeBg: urgent
            ? "bg-amber-50 border-amber-200"
            : "bg-indigo-50 border-indigo-200",
        badgeText: urgent ? "text-amber-700" : "text-indigo-700",
    }
}

const formatDisplayDate = (isoString: string) => {
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return "Invalid Date"
    return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    })
}

const TasksIndexScreen = () => {
    const router = useRouter()
    const { showLoader, hideLoader } = useLoader()

    const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
    const [nowMs, setNowMs] = useState<number>(() => Date.now())
    const [refreshing, setRefreshing] = useState(false)
    const [activeFilter, setActiveFilter] = useState<FilterType>("all")
    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [newTaskText, setNewTaskText] = useState<Record<string, string>>({})

    useEffect(() => {
        const interval = setInterval(() => {
            setNowMs(Date.now())
        }, 1000)
        return () => clearInterval(interval)
    }, [])

    const loadDeadlines = useCallback(
        async (silent = false) => {
            try {
                if (!silent) showLoader()
                const data = await getUserDeadlines()
                setDeadlines(data)
                await checkAndSendAutoDeadlineAlerts(data)
            } catch (err: any) {
                Alert.alert("Error", err?.message || "Failed to fetch deadlines")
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

    const filteredDeadlines = useMemo(() => {
        return deadlines.filter((item) => {
            if (activeFilter === "completed") return item.isCompleted
            if (activeFilter === "exam") return item.type === "exam" && !item.isCompleted
            if (activeFilter === "assignment")
                return item.type === "assignment" && !item.isCompleted
            return true
        })
    }, [deadlines, activeFilter])

    const handleToggleComplete = async (item: DeadlineItem) => {
        const nextState = !item.isCompleted
        setDeadlines((prev) =>
            prev.map((d) => (d.id === item.id ? { ...d, isCompleted: nextState } : d))
        )
        try {
            await toggleDeadlineCompleted(item.id, nextState)
        } catch (err: any) {
            Alert.alert("Error", err?.message || "Could not update status")
            await loadDeadlines(true)
        }
    }

    const handleNotifyDeadline = async (item: DeadlineItem) => {
        const sent = await sendInstantDeadlineAlert(item)
        await scheduleDeadlineReminder(item, 1)

        const diffMs = new Date(item.dueDate).getTime() - Date.now()
        const daysLeft = Math.max(0, Math.ceil(diffMs / 86400000))
        const categoryLabel = item.type === "exam" ? "Exam" : "Assignment"

        Alert.alert(
            sent ? "Notification Sent" : "Deadline Alert",
            `${categoryLabel} "${item.title}" has ${daysLeft} ${daysLeft === 1 ? "day" : "days"
            } left.`
        )
    }

    const handleDelete = (item: DeadlineItem) => {
        Alert.alert("Delete Item", `Remove "${item.title}"?`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        showLoader()
                        await deleteDeadline(item.id)
                        setDeadlines((prev) => prev.filter((d) => d.id !== item.id))
                    } catch (err: any) {
                        Alert.alert("Error", err?.message || "Failed to delete item")
                    } finally {
                        hideLoader()
                    }
                },
            },
        ])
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
        } catch {
            await loadDeadlines(true)
        }
    }

    const handleAddChecklistItem = async (deadline: DeadlineItem) => {
        const text = (newTaskText[deadline.id] || "").trim()
        if (!text) return

        const updatedChecklist: ChecklistItem[] = [
            ...deadline.checklist,
            { id: Date.now().toString(), title: text, completed: false },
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

    return (
        <View className="flex-1 bg-slate-50">
            {/* Header */}
            <View className="px-6 pt-6 pb-4 bg-white border-b border-slate-200/80 flex-row items-center justify-between">
                <View>
                    <Text className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                        PrepTrack Tasks
                    </Text>
                    <Text className="text-2xl font-black text-slate-900 mt-0.5">
                        Exams & Assignments
                    </Text>
                </View>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                        router.push({ pathname: "/(dashboard)/tasks/form" } as any)
                    }
                    className="bg-indigo-600 px-3.5 py-2 rounded-2xl flex-row items-center gap-x-1"
                >
                    <MaterialIcons name="add" size={18} color="#ffffff" />
                    <Text className="text-white text-xs font-bold">Add</Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                className="flex-1 px-6"
                contentContainerStyle={{ paddingTop: 16, paddingBottom: 100 }}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }
                showsVerticalScrollIndicator={false}
            >
                {/* Filter Chips */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    className="mb-5"
                    contentContainerStyle={{ gap: 8 }}
                >
                    {(
                        [
                            { key: "all", label: "All" },
                            { key: "exam", label: "Exams" },
                            { key: "assignment", label: "Assignments" },
                            { key: "completed", label: "Completed" },
                        ] as { key: FilterType; label: string }[]
                    ).map((tab) => {
                        const active = activeFilter === tab.key
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                activeOpacity={0.8}
                                onPress={() => setActiveFilter(tab.key)}
                                className={`px-4 py-2 rounded-full border ${active
                                    ? "bg-slate-900 border-slate-900"
                                    : "bg-white border-slate-200"
                                    }`}
                            >
                                <Text
                                    className={`text-xs font-bold ${active ? "text-white" : "text-slate-600"
                                        }`}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </ScrollView>

                {filteredDeadlines.length === 0 ? (
                    <View className="bg-white border border-slate-200/80 rounded-3xl p-8 items-center mt-2">
                        <MaterialIcons name="event-note" size={32} color="#4f46e5" />
                        <Text className="text-base font-bold text-slate-900 mt-2">
                            No tasks in this view
                        </Text>
                        <Text className="text-xs text-slate-500 text-center mt-1">
                            Tap Add above to create a new exam or assignment countdown.
                        </Text>
                    </View>
                ) : (
                    filteredDeadlines.map((item) => {
                        const countdown = getLiveCountdownInfo(
                            item.dueDate,
                            item.isCompleted,
                            nowMs
                        )
                        const isExpanded = expandedId === item.id
                        const doneTasks = item.checklist.filter((c) => c.completed).length

                        return (
                            <View
                                key={item.id}
                                className="bg-white border border-slate-200/80 rounded-3xl p-5 mb-4 shadow-sm shadow-slate-100"
                            >
                                <View className="flex-row items-center justify-between gap-x-2 mb-2.5">
                                    <View
                                        className={`px-2.5 py-1 rounded-full flex-shrink ${item.type === "exam" ? "bg-purple-50" : "bg-sky-50"
                                            }`}
                                    >
                                        <Text
                                            numberOfLines={1}
                                            className={`text-[11px] font-bold uppercase ${item.type === "exam"
                                                ? "text-purple-700"
                                                : "text-sky-700"
                                                }`}
                                        >
                                            {item.type} • {item.subject}
                                        </Text>
                                    </View>

                                    <View
                                        className={`px-3 py-1 rounded-full border ${countdown.badgeBg}`}
                                    >
                                        <Text className={`text-xs font-bold ${countdown.badgeText}`}>
                                            {countdown.label}
                                        </Text>
                                    </View>
                                </View>

                                <View className="flex-row items-start justify-between gap-x-3">
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => handleToggleComplete(item)}
                                        className="mt-0.5"
                                    >
                                        <MaterialIcons
                                            name={
                                                item.isCompleted
                                                    ? "check-circle"
                                                    : "radio-button-unchecked"
                                            }
                                            size={24}
                                            color={item.isCompleted ? "#10b981" : "#94a3b8"}
                                        />
                                    </TouchableOpacity>

                                    <View className="flex-1">
                                        <Text
                                            className={`text-base font-bold ${item.isCompleted
                                                ? "line-through text-slate-400"
                                                : "text-slate-900"
                                                }`}
                                        >
                                            {item.title}
                                        </Text>
                                        <Text className="text-xs text-slate-500 mt-1">
                                            Due: {formatDisplayDate(item.dueDate)}
                                        </Text>
                                    </View>
                                </View>

                                <View className="flex-row items-center justify-between mt-4 pt-3 border-t border-slate-100">
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() =>
                                            setExpandedId(isExpanded ? null : item.id)
                                        }
                                        className="flex-row items-center gap-x-1.5"
                                    >
                                        <MaterialIcons
                                            name="checklist"
                                            size={18}
                                            color="#4f46e5"
                                        />
                                        <Text className="text-xs font-bold text-indigo-600">
                                            Checklist ({doneTasks}/{item.checklist.length})
                                        </Text>
                                    </TouchableOpacity>

                                    <View className="flex-row items-center gap-x-3.5">
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => handleNotifyDeadline(item)}
                                        >
                                            <MaterialIcons
                                                name="notifications-active"
                                                size={18}
                                                color="#4f46e5"
                                            />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() =>
                                                router.push({
                                                    pathname: "/(dashboard)/tasks/form",
                                                    params: { id: item.id },
                                                } as any)
                                            }
                                        >
                                            <MaterialIcons name="edit" size={18} color="#64748b" />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={() => handleDelete(item)}
                                        >
                                            <MaterialIcons
                                                name="delete-outline"
                                                size={19}
                                                color="#e11d48"
                                            />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                {isExpanded && (
                                    <View className="mt-3 pt-3 border-t border-slate-100">
                                        {item.checklist.map((task) => (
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
                                                            task.completed
                                                                ? "check-box"
                                                                : "check-box-outline-blank"
                                                        }
                                                        size={19}
                                                        color={task.completed ? "#4f46e5" : "#94a3b8"}
                                                    />
                                                    <Text
                                                        className={`text-xs flex-1 ${task.completed
                                                            ? "line-through text-slate-400"
                                                            : "text-slate-700"
                                                            }`}
                                                    >
                                                        {task.title}
                                                    </Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    activeOpacity={0.7}
                                                    onPress={() =>
                                                        handleRemoveChecklistItem(item, task.id)
                                                    }
                                                    className="pl-2"
                                                >
                                                    <MaterialIcons
                                                        name="close"
                                                        size={16}
                                                        color="#94a3b8"
                                                    />
                                                </TouchableOpacity>
                                            </View>
                                        ))}

                                        <View className="flex-row items-center gap-x-2 mt-2">
                                            <TextInput
                                                value={newTaskText[item.id] || ""}
                                                onChangeText={(txt) =>
                                                    setNewTaskText((prev) => ({
                                                        ...prev,
                                                        [item.id]: txt,
                                                    }))
                                                }
                                                placeholder="Add study step..."
                                                placeholderTextColor="#94a3b8"
                                                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
                                            />
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => handleAddChecklistItem(item)}
                                                className="bg-indigo-600 px-3 py-2 rounded-xl"
                                            >
                                                <Text className="text-white text-xs font-bold">Add</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                )}
                            </View>
                        )
                    })
                )}
            </ScrollView>
        </View>
    )
}

export default TasksIndexScreen