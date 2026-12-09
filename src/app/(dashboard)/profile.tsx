import { ThemeMode, useTheme } from "@/context/ThemeContext"
import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import {
  sendForgotPasswordEmail,
  updateUserDisplayName,
} from "@/services/auth.service"
import {
  clearCompletedDeadlines,
  subscribeToUserDeadlines,
} from "@/services/deadline.service"
import {
  isAutoAlertsEnabled,
  requestNotificationPermission,
  setAutoAlertsEnabled,
} from "@/services/notification.service"
import { DeadlineItem } from "@/types/deadline"
import { getFriendlyErrorMessage } from "@/utils/error"
import AsyncStorage from "@react-native-async-storage/async-storage"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import * as ImagePicker from "expo-image-picker"
import { useRouter } from "expo-router"
import { useEffect, useMemo, useState } from "react"
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

const getAvatarStorageKey = (uid: string) => `@preptrack_avatar_${uid}`

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const ProfileScreen = () => {
  const router = useRouter()
  const { themeMode, setThemeMode, isDark } = useTheme()
  const { user, displayName, refreshProfile, logout } = useAuth()
  const { showLoader, hideLoader } = useLoader()

  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([])
  const [autoAlerts, setAutoAlerts] = useState(true)
  const [avatarUri, setAvatarUri] = useState<string | null>(null)

  // Edit Name Modal
  const [editNameVisible, setEditNameVisible] = useState(false)
  const [nameInput, setNameInput] = useState("")
  const [nameError, setNameError] = useState("")

  useEffect(() => {
    isAutoAlertsEnabled(user?.uid).then(setAutoAlerts)
  }, [user?.uid])

  useEffect(() => {
    if (!user?.uid) {
      setAvatarUri(null)
      return
    }
    AsyncStorage.getItem(getAvatarStorageKey(user.uid))
      .then((saved) => setAvatarUri(saved || null))
      .catch(() => { })
  }, [user?.uid])

  useEffect(() => {
    if (!user?.uid) return
    const unsubscribe = subscribeToUserDeadlines(
      user.uid,
      (items) => setDeadlines(items),
      () => { }
    )
    return () => unsubscribe()
  }, [user?.uid])

  const stats = useMemo(() => {
    const total = deadlines.length
    const completedItems = deadlines.filter((d) => d.isCompleted)
    const completed = completedItems.length
    const pending = total - completed
    const exams = deadlines.filter(
      (d) => d.type === "exam" && !d.isCompleted
    ).length
    const assignments = deadlines.filter(
      (d) => d.type === "assignment" && !d.isCompleted
    ).length

    let totalSteps = 0
    let doneSteps = 0
    deadlines.forEach((d) => {
      totalSteps += d.checklist.length
      doneSteps += d.checklist.filter((c) => c.completed).length
    })

    const completionRate =
      total > 0 ? Math.round((completed / total) * 100) : 0

    return {
      total,
      completed,
      completedIds: completedItems.map((d) => d.id),
      pending,
      exams,
      assignments,
      totalSteps,
      doneSteps,
      completionRate,
    }
  }, [deadlines])

  const handleOpenEditName = () => {
    setNameInput(displayName)
    setNameError("")
    setEditNameVisible(true)
  }

  const handleSaveName = async () => {
    const clean = nameInput.trim()
    if (clean.length < 2) {
      setNameError("Please enter at least 2 characters.")
      return
    }

    try {
      setNameError("")
      showLoader()
      await updateUserDisplayName(clean)
      refreshProfile()
      setEditNameVisible(false)
      Alert.alert("Profile Updated", "Your display name has been updated.")
    } catch (err) {
      setNameError(
        getFriendlyErrorMessage(err, "Could not update your display name.")
      )
    } finally {
      hideLoader()
    }
  }

  const handleToggleAutoAlerts = async (nextValue: boolean) => {
    if (nextValue) {
      const granted = await requestNotificationPermission()
      if (!granted) {
        Alert.alert(
          "Permission Required",
          "Please allow notifications in your device settings to receive deadline reminders."
        )
        setAutoAlerts(false)
        await setAutoAlertsEnabled(false)
        return
      }
    }
    setAutoAlerts(nextValue)
    await setAutoAlertsEnabled(nextValue)
  }

  const handleSendPasswordReset = () => {
    const email = user?.email
    if (!email) {
      Alert.alert("Unavailable", "No email address is linked to this account.")
      return
    }

    Alert.alert(
      "Reset Password",
      `Send a password reset link to ${email}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send Link",
          onPress: async () => {
            try {
              showLoader()
              await sendForgotPasswordEmail(email)
              Alert.alert(
                "Reset Email Sent",
                `Check ${email} (including Spam) for your password reset link.`
              )
            } catch (err) {
              Alert.alert(
                "Error",
                getFriendlyErrorMessage(
                  err,
                  "Could not send password reset email."
                )
              )
            } finally {
              hideLoader()
            }
          },
        },
      ]
    )
  }

  const handleClearCompleted = () => {
    if (stats.completedIds.length === 0) {
      Alert.alert("Nothing to Clear", "You have no completed deadlines yet.")
      return
    }

    Alert.alert(
      "Clear Completed",
      `Delete ${stats.completedIds.length} completed deadline${stats.completedIds.length > 1 ? "s" : ""
      }? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: async () => {
            try {
              showLoader()
              await clearCompletedDeadlines(stats.completedIds)
              Alert.alert(
                "Cleared",
                "All completed deadlines have been removed."
              )
            } catch (err) {
              Alert.alert(
                "Error",
                getFriendlyErrorMessage(
                  err,
                  "Failed to clear completed deadlines."
                )
              )
            } finally {
              hideLoader()
            }
          },
        },
      ]
    )
  }

  const saveSelectedImage = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!user?.uid) return
    const value = asset.base64
      ? `data:image/jpeg;base64,${asset.base64}`
      : asset.uri
    try {
      await AsyncStorage.setItem(getAvatarStorageKey(user.uid), value)
      setAvatarUri(value)
    } catch {
      Alert.alert("Save Failed", "Could not save your profile photo.")
    }
  }

  const pickFromGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (status !== "granted") {
        Alert.alert(
          "Permission Needed",
          "Please allow photo library access in device settings to choose a profile picture."
        )
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      })

      if (!result.canceled && result.assets[0]) {
        await saveSelectedImage(result.assets[0])
      }
    } catch (err) {
      Alert.alert(
        "Photo Error",
        getFriendlyErrorMessage(err, "Could not open your photo library.")
      )
    }
  }

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync()
      if (status !== "granted") {
        Alert.alert(
          "Permission Needed",
          "Please allow camera access in device settings to take a profile photo."
        )
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
        base64: true,
      })

      if (!result.canceled && result.assets[0]) {
        await saveSelectedImage(result.assets[0])
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : ""
      if (raw.includes("Failed to resolve activity")) {
        Alert.alert(
          "Camera Unavailable",
          "No camera app was found on this device or emulator. You can choose an existing photo from your Gallery instead.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Gallery", onPress: pickFromGallery },
          ]
        )
        return
      }
      Alert.alert(
        "Camera Error",
        getFriendlyErrorMessage(err, "Could not open the camera.")
      )
    }
  }

  const removeAvatar = async () => {
    if (!user?.uid) return
    try {
      await AsyncStorage.removeItem(getAvatarStorageKey(user.uid))
      setAvatarUri(null)
    } catch {
      Alert.alert("Error", "Could not remove your profile photo.")
    }
  }

  const handleAvatarPress = () => {
    const buttons: {
      text: string
      style?: "default" | "cancel" | "destructive"
      onPress?: () => void
    }[] = [
        { text: "Choose from Gallery", onPress: pickFromGallery },
        { text: "Take Photo", onPress: takePhoto },
      ]

    if (avatarUri) {
      buttons.push({
        text: "Remove Photo",
        style: "destructive",
        onPress: removeAvatar,
      })
    }

    buttons.push({ text: "Cancel", style: "cancel" })

    Alert.alert(
      "Profile Photo",
      "Update your student workspace picture",
      buttons
    )
  }

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out of PrepTrack?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          try {
            await logout()
            router.replace("/(auth)/login")
          } catch (err) {
            Alert.alert(
              "Sign Out Failed",
              getFriendlyErrorMessage(err, "Please try again.")
            )
          }
        },
      },
    ])
  }

  const initials = getInitials(displayName)
  const accentColor = isDark ? "#818cf8" : "#4f46e5"
  const mutedIcon = isDark ? "#94a3b8" : "#64748b"

  return (
    <View className="flex-1 bg-[#F4F5FA] dark:bg-[#070B19]">
      {/* Header */}
      <View className="px-6 pt-5 pb-4 bg-white dark:bg-[#0F1629] border-b border-indigo-100/70 dark:border-slate-800">
        <Text className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          PrepTrack Account
        </Text>
        <Text className="text-2xl font-black tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          Profile
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-6"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* User Identity Hero Card */}
        <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[32px] overflow-hidden mb-5">
          {/* Decorative Indigo Cover Banner */}
          <View className="h-24 bg-indigo-600 dark:bg-indigo-700 relative overflow-hidden">
            <View className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/15" />
            <View className="absolute -bottom-10 -left-6 w-24 h-24 rounded-full bg-indigo-400/25" />
          </View>

          <View className="px-6 pb-6 items-center">
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleAvatarPress}
              className="relative -mt-12 mb-3.5"
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  className="w-24 h-24 rounded-full border-4 border-white dark:border-[#0F1629]"
                />
              ) : (
                <View className="w-24 h-24 rounded-full bg-indigo-600 border-4 border-white dark:border-[#0F1629] items-center justify-center">
                  <Text className="text-white text-2xl font-black">
                    {initials}
                  </Text>
                </View>
              )}
              <View className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-slate-900 dark:bg-indigo-600 border-2 border-white dark:border-[#0F1629] items-center justify-center">
                <MaterialIcons name="photo-camera" size={15} color="#ffffff" />
              </View>
            </TouchableOpacity>

          <View className="flex-row items-center gap-x-2">
            <Text className="text-xl font-black text-slate-900 dark:text-slate-100">
              {displayName}
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleOpenEditName}
              className="w-7 h-7 rounded-full bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center"
            >
              <MaterialIcons name="edit" size={15} color={accentColor} />
            </TouchableOpacity>
          </View>

          <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {user?.email || "Student Account"}
          </Text>

          <View className="flex-row items-center mt-3 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-900 px-3 py-1 rounded-full">
            <MaterialIcons name="verified" size={14} color="#10b981" />
            <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 ml-1">
              Active Student Workspace
            </Text>
          </View>

          {/* Completion Progress Bar */}
          <View className="w-full mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Overall Completion Rate
              </Text>
              <Text className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                {stats.completionRate}%
              </Text>
            </View>
            <View className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <View
                style={{ width: `${stats.completionRate}%` }}
                className="h-full bg-indigo-600 rounded-full"
              />
            </View>
          </View>

          {/* Summary Row */}
          <View className="flex-row mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 w-full justify-around">
            <View className="items-center">
              <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
                {stats.pending}
              </Text>
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Pending
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                {stats.completed}
              </Text>
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Completed
              </Text>
            </View>
            <View className="items-center">
              <Text className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                {stats.doneSteps}/{stats.totalSteps}
              </Text>
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Steps Done
              </Text>
            </View>
          </View>
          </View>
        </View>

        {/* Academic Breakdown */}
        <View className="flex-row gap-x-3 mb-5">
          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-4 flex-row items-center gap-x-3">
            <View className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-950/70 items-center justify-center">
              <MaterialIcons
                name="school"
                size={20}
                color={isDark ? "#c084fc" : "#7e22ce"}
              />
            </View>
            <View>
              <Text className="text-base font-black text-slate-900 dark:text-slate-100">
                {stats.exams}
              </Text>
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Active Exams
              </Text>
            </View>
          </View>

          <View className="flex-1 bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[24px] p-4 flex-row items-center gap-x-3">
            <View className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/70 items-center justify-center">
              <MaterialIcons
                name="assignment"
                size={20}
                color={isDark ? "#38bdf8" : "#0369a1"}
              />
            </View>
            <View>
              <Text className="text-base font-black text-slate-900 dark:text-slate-100">
                {stats.assignments}
              </Text>
              <Text className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Assignments
              </Text>
            </View>
          </View>
        </View>

        {/* Settings & Account Actions */}
        <Text className="text-[11px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-2.5 ml-1">
          Preferences & Account
        </Text>

        <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[28px] overflow-hidden mb-5">
          {/* Appearance / Theme Mode Selector */}
          <View className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center gap-x-3 mb-3">
              <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                <MaterialIcons
                  name={isDark ? "dark-mode" : "light-mode"}
                  size={20}
                  color={accentColor}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Appearance
                </Text>
                <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto follows your device theme
                </Text>
              </View>
            </View>

            <View className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1 flex-row gap-x-1.5">
              {(
                [
                  { key: "system", label: "Auto", icon: "brightness-auto" },
                  { key: "light", label: "Light", icon: "light-mode" },
                  { key: "dark", label: "Dark", icon: "dark-mode" },
                ] as const
              ).map((opt) => {
                const active = themeMode === opt.key
                return (
                  <TouchableOpacity
                    key={opt.key}
                    activeOpacity={0.8}
                    onPress={() => setThemeMode(opt.key as ThemeMode)}
                    className={`flex-1 py-2 rounded-xl flex-row items-center justify-center gap-x-1.5 ${active
                        ? "bg-indigo-600"
                        : "bg-transparent"
                      }`}
                  >
                    <MaterialIcons
                      name={opt.icon}
                      size={15}
                      color={active ? "#ffffff" : mutedIcon}
                    />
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
          </View>

          {/* Auto Alerts Toggle */}
          <View className="px-4 py-3.5 flex-row items-center justify-between border-b border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center gap-x-3 flex-1 pr-3">
              <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                <MaterialIcons
                  name="notifications-none"
                  size={20}
                  color={accentColor}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Deadline Reminders
                </Text>
                <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto alerts when due within 24h
                </Text>
              </View>
            </View>
            <Switch
              value={autoAlerts}
              onValueChange={handleToggleAutoAlerts}
              trackColor={{
                false: isDark ? "#334155" : "#cbd5e1",
                true: "#818cf8",
              }}
              thumbColor={autoAlerts ? "#4f46e5" : "#f8fafc"}
            />
          </View>

          {/* Edit Display Name */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleOpenEditName}
            className="px-4 py-3.5 flex-row items-center justify-between border-b border-slate-100 dark:border-slate-800"
          >
            <View className="flex-row items-center gap-x-3">
              <View className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 items-center justify-center">
                <MaterialIcons name="badge" size={20} color={mutedIcon} />
              </View>
              <View>
                <Text className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Edit Display Name
                </Text>
                <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                  Personalize your dashboard greeting
                </Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={mutedIcon} />
          </TouchableOpacity>

          {/* Reset Password */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleSendPasswordReset}
            className="px-4 py-3.5 flex-row items-center justify-between border-b border-slate-100 dark:border-slate-800"
          >
            <View className="flex-row items-center gap-x-3">
              <View className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/70 items-center justify-center">
                <MaterialIcons name="lock-reset" size={20} color="#f59e0b" />
              </View>
              <View>
                <Text className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Change Password
                </Text>
                <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                  Send password reset link to email
                </Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={mutedIcon} />
          </TouchableOpacity>

          {/* Clear Completed */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleClearCompleted}
            className="px-4 py-3.5 flex-row items-center justify-between"
          >
            <View className="flex-row items-center gap-x-3">
              <View className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 items-center justify-center">
                <MaterialIcons
                  name="cleaning-services"
                  size={19}
                  color="#10b981"
                />
              </View>
              <View>
                <Text className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Clear Completed Deadlines
                </Text>
                <Text className="text-[11px] text-slate-500 dark:text-slate-400">
                  {stats.completed} completed item
                  {stats.completed === 1 ? "" : "s"}
                </Text>
              </View>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={mutedIcon} />
          </TouchableOpacity>
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleLogout}
          className="bg-rose-600 rounded-2xl py-4 flex-row items-center justify-center gap-x-2"
        >
          <MaterialIcons name="logout" size={19} color="#ffffff" />
          <Text className="text-white text-sm font-bold">Sign Out</Text>
        </TouchableOpacity>

        <Text className="text-center text-xs text-slate-400 dark:text-slate-600 mt-5">
          PrepTrack v1.0.0 • Smart Study Companion
        </Text>
      </ScrollView>

      {/* Edit Name Modal */}
      <Modal
        visible={editNameVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setEditNameVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-center bg-slate-950/60 px-6"
        >
          <View className="bg-white dark:bg-[#0F1629] rounded-[32px] p-6 border border-indigo-100 dark:border-slate-800">
            <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
              Update Display Name
            </Text>
            <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              This name is shown on your Home greeting and Profile.
            </Text>

            {nameError ? (
              <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-xl p-3 mb-3 flex-row items-center">
                <MaterialIcons name="error-outline" size={17} color="#e11d48" />
                <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2 flex-1">
                  {nameError}
                </Text>
              </View>
            ) : null}

            <TextInput
              value={nameInput}
              onChangeText={(val) => {
                setNameInput(val)
                if (nameError) setNameError("")
              }}
              placeholder="Enter your name"
              placeholderTextColor={mutedIcon}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleSaveName}
              className="bg-[#F4F5FA] dark:bg-[#070B19]/80 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3.5 text-sm text-slate-900 dark:text-slate-100 mb-5"
            />

            <View className="flex-row gap-x-3">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setEditNameVisible(false)}
                className="flex-1 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 items-center"
              >
                <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSaveName}
                className="flex-1 py-3.5 rounded-2xl bg-indigo-600 items-center"
              >
                <Text className="text-xs font-bold text-white">Save Name</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  )
}

export default ProfileScreen