import { useLoader } from "@/hooks/useLoader"
import {
    createDeadline,
    getUserDeadlines,
    updateDeadline,
} from "@/services/deadline.service"
import { scheduleDeadlineReminder } from "@/services/notification.service"
import { ChecklistItem, DeadlineType } from "@/types/deadline"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useState } from "react"
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native"

const toDateInputValue = (daysFromNow: number) => {
  const target = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000)
  return target.toISOString().split("T")[0]
}

const TaskFormScreen = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const isEditing = Boolean(id)
  const { showLoader, hideLoader } = useLoader()

  const [title, setTitle] = useState("")
  const [subject, setSubject] = useState("")
  const [type, setType] = useState<DeadlineType>("assignment")
  const [dateInput, setDateInput] = useState(() => toDateInputValue(1))
  const [timeInput, setTimeInput] = useState("23:59")
  const [checklist, setChecklist] = useState<ChecklistItem[]>([])
  const [newStep, setNewStep] = useState("")
  const [formError, setFormError] = useState("")

  // Load existing item if editing
  useEffect(() => {
    if (!id) return

    let active = true
    const loadExisting = async () => {
      try {
        showLoader()
        const all = await getUserDeadlines()
        const found = all.find((item) => item.id === id)
        if (!active) return

        if (!found) {
          Alert.alert("Not Found", "Could not find this deadline.")
          router.back()
          return
        }

        setTitle(found.title)
        setSubject(found.subject)
        setType(found.type)
        setChecklist(found.checklist || [])

        const due = new Date(found.dueDate)
        if (!Number.isNaN(due.getTime())) {
          setDateInput(found.dueDate.split("T")[0])
          const hh = String(due.getHours()).padStart(2, "0")
          const mm = String(due.getMinutes()).padStart(2, "0")
          setTimeInput(`${hh}:${mm}`)
        }
      } catch (err: any) {
        Alert.alert("Error", err?.message || "Failed to load deadline")
      } finally {
        hideLoader()
      }
    }

    loadExisting()
    return () => {
      active = false
    }
  }, [id, router, showLoader, hideLoader])

  const handleAddChecklistStep = () => {
    const clean = newStep.trim()
    if (!clean) return
    setChecklist((prev) => [
      ...prev,
      { id: Date.now().toString(), title: clean, completed: false },
    ])
    setNewStep("")
  }

  const handleRemoveChecklistStep = (stepId: string) => {
    setChecklist((prev) => prev.filter((step) => step.id !== stepId))
  }

  const handleSave = async () => {
    if (!title.trim() || !subject.trim() || !dateInput.trim()) {
      setFormError("Please enter title, module/subject, and due date.")
      return
    }

    const cleanTime = /^\d{2}:\d{2}$/.test(timeInput.trim())
      ? timeInput.trim()
      : "23:59"
    const parsedDate = new Date(`${dateInput.trim()}T${cleanTime}:00`)

    if (Number.isNaN(parsedDate.getTime())) {
      setFormError("Use YYYY-MM-DD for date (e.g. 2026-12-20) and HH:MM for time.")
      return
    }

    try {
      setFormError("")
      showLoader()

      const dueIso = parsedDate.toISOString()

      if (isEditing && id) {
        await updateDeadline(id, {
          title: title.trim(),
          subject: subject.trim(),
          type,
          dueDate: dueIso,
          checklist,
        })
        await scheduleDeadlineReminder(
          {
            id,
            userId: "",
            title: title.trim(),
            subject: subject.trim(),
            type,
            dueDate: dueIso,
            isCompleted: false,
            checklist,
            createdAt: new Date().toISOString(),
          },
          1
        )
      } else {
        const created = await createDeadline({
          title: title.trim(),
          subject: subject.trim(),
          type,
          dueDate: dueIso,
          isCompleted: false,
          checklist,
        })
        await scheduleDeadlineReminder(created, 1)
      }

      router.replace("/(dashboard)/tasks" as any)
    } catch (err: any) {
      setFormError(err?.message || "Failed to save deadline")
    } finally {
      hideLoader()
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-slate-50"
    >
      {/* Top Bar */}
      <View className="px-6 pt-6 pb-4 bg-white border-b border-slate-200/80 flex-row items-center justify-between">
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.back()}
          className="w-10 h-10 rounded-2xl bg-slate-100 items-center justify-center"
        >
          <MaterialIcons name="arrow-back" size={20} color="#334155" />
        </TouchableOpacity>

        <Text className="text-lg font-black text-slate-900">
          {isEditing ? "Edit Deadline" : "New Exam / Assignment"}
        </Text>

        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {formError ? (
          <View className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 mb-4">
            <Text className="text-xs font-semibold text-rose-600">
              {formError}
            </Text>
          </View>
        ) : null}

        {/* Category Selector */}
        <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Category
        </Text>
        <View className="flex-row gap-x-2.5 mb-5">
          {(["assignment", "exam"] as DeadlineType[]).map((itemType) => {
            const active = type === itemType
            return (
              <TouchableOpacity
                key={itemType}
                activeOpacity={0.8}
                onPress={() => setType(itemType)}
                className={`flex-1 py-3 rounded-2xl border items-center ${
                  active
                    ? "bg-indigo-600 border-indigo-600"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  className={`text-xs font-bold uppercase ${
                    active ? "text-white" : "text-slate-600"
                  }`}
                >
                  {itemType}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Title */}
        <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Title
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. AMD Final Coursework"
          placeholderTextColor="#94a3b8"
          className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-900 mb-4"
        />

        {/* Subject / Module */}
        <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Module / Subject
        </Text>
        <TextInput
          value={subject}
          onChangeText={setSubject}
          placeholder="e.g. Advanced Mobile Development"
          placeholderTextColor="#94a3b8"
          className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-900 mb-4"
        />

        {/* Date & Time */}
        <View className="flex-row gap-x-3 mb-2.5">
          <View className="flex-1">
            <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Due Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={dateInput}
              onChangeText={setDateInput}
              placeholder="2026-12-20"
              placeholderTextColor="#94a3b8"
              className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-900"
            />
          </View>

          <View className="w-28">
            <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Time (24h)
            </Text>
            <TextInput
              value={timeInput}
              onChangeText={setTimeInput}
              placeholder="23:59"
              placeholderTextColor="#94a3b8"
              className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-900"
            />
          </View>
        </View>

        {/* Quick Date Presets */}
        <View className="flex-row gap-x-2 mb-5">
          {[
            { label: "Tomorrow", days: 1 },
            { label: "+3 Days", days: 3 },
            { label: "+1 Week", days: 7 },
          ].map((preset) => {
            const presetVal = toDateInputValue(preset.days)
            const selected = dateInput === presetVal
            return (
              <TouchableOpacity
                key={preset.label}
                onPress={() => setDateInput(presetVal)}
                className={`px-3 py-1.5 rounded-xl border ${
                  selected
                    ? "bg-indigo-50 border-indigo-300"
                    : "bg-white border-slate-200"
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    selected ? "text-indigo-700" : "text-slate-600"
                  }`}
                >
                  {preset.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Initial Study Checklist Steps */}
        <Text className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Study Checklist (Optional)
        </Text>
        <View className="bg-white border border-slate-200 rounded-2xl p-4 mb-6">
          {checklist.map((step) => (
            <View
              key={step.id}
              className="flex-row items-center justify-between py-2 border-b border-slate-100"
            >
              <Text className="text-xs text-slate-700 flex-1 pr-2">
                • {step.title}
              </Text>
              <TouchableOpacity
                onPress={() => handleRemoveChecklistStep(step.id)}
              >
                <MaterialIcons name="close" size={16} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          ))}

          <View className="flex-row items-center gap-x-2 mt-2">
            <TextInput
              value={newStep}
              onChangeText={setNewStep}
              placeholder="e.g. Complete UI & Firebase CRUD"
              placeholderTextColor="#94a3b8"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
            />
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleAddChecklistStep}
              className="bg-slate-900 px-3.5 py-2 rounded-xl"
            >
              <Text className="text-white text-xs font-bold">Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSave}
          className="bg-indigo-600 rounded-2xl py-4 items-center shadow-sm shadow-indigo-200"
        >
          <Text className="text-white text-sm font-bold">
            {isEditing ? "Update Deadline" : "Create Deadline"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default TaskFormScreen