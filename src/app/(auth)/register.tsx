import { useTheme } from "@/context/ThemeContext"
import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import { register } from "@/services/auth.service"
import { getFriendlyErrorMessage } from "@/utils/error"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useRouter } from "expo-router"
import { useState } from "react"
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const RegisterScreen = () => {
  const router = useRouter()
  const { isDark } = useTheme()
  const { showLoader, hideLoader, isLoading } = useLoader()
  const { refreshProfile } = useAuth()

  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [focusedField, setFocusedField] = useState<
    "fullName" | "email" | "password" | "confirmPassword" | null
  >(null)
  const [errorMessage, setErrorMessage] = useState("")

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword
  const passwordStrongEnough = password.length >= 6

  const handleRegister = async () => {
    const cleanName = fullName.trim()
    const cleanEmail = email.trim()

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      setErrorMessage("Please complete all required fields.")
      return
    }

    if (cleanName.length < 2) {
      setErrorMessage("Please enter your full name (at least 2 characters).")
      return
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage("Please enter a valid email address.")
      return
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters long.")
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter.")
      return
    }

    try {
      setErrorMessage("")
      showLoader()
      await register(cleanEmail, password, cleanName)
      refreshProfile()
      Alert.alert(
        "Welcome to PrepTrack!",
        `Your account is ready, ${cleanName.split(" ")[0]}.`
      )
      router.replace("/(dashboard)/home")
    } catch (err) {
      setErrorMessage(
        getFriendlyErrorMessage(err, "Failed to create your account.")
      )
    } finally {
      hideLoader()
    }
  }

  const inputStyle = (
    field: "fullName" | "email" | "password" | "confirmPassword"
  ) =>
    `flex-row items-center rounded-2xl px-4 py-3.5 border ${focusedField === field
      ? "bg-white dark:bg-slate-800 border-indigo-500"
      : "bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700"
    }`

  const placeholderColor = isDark ? "#64748b" : "#94a3b8"
  const activeAccent = isDark ? "#818cf8" : "#4f46e5"

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-slate-50 dark:bg-slate-950"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 justify-center px-6 py-8">
          {/* Back Button */}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.back()}
            className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 items-center justify-center mb-6 shadow-sm"
          >
            <MaterialIcons
              name="arrow-back"
              size={20}
              color={isDark ? "#e2e8f0" : "#334155"}
            />
          </TouchableOpacity>

          {/* Header */}
          <View className="items-center mb-7">
            <View className="w-16 h-16 rounded-[22px] bg-indigo-100 dark:bg-indigo-950/70 border border-indigo-200/60 dark:border-indigo-900 items-center justify-center mb-4">
              <MaterialIcons
                name="person-add-alt-1"
                size={30}
                color={activeAccent}
              />
            </View>

            <Text className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight text-center">
              Create Account
            </Text>

            <Text className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-5 text-center max-w-[290px]">
              Join PrepTrack and stay ahead of every exam, assignment, and study
              milestone.
            </Text>
          </View>

          {/* Form Card */}
          <View className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-[28px] p-6 shadow-sm">
            <Text className="text-xl font-extrabold text-slate-900 dark:text-slate-100 text-center">
              Get Started
            </Text>

            <Text className="text-xs text-slate-400 dark:text-slate-500 mt-1 mb-6 text-center">
              Create your free student workspace
            </Text>

            {/* Inline Error Banner */}
            {errorMessage ? (
              <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-2xl p-3.5 mb-5 flex-row items-center">
                <MaterialIcons name="error-outline" size={19} color="#e11d48" />
                <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2.5 flex-1 leading-4">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Full Name */}
            <View className="mb-4">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                Full Name
              </Text>

              <View className={inputStyle("fullName")}>
                <MaterialIcons
                  name="person-outline"
                  size={20}
                  color={
                    focusedField === "fullName" ? activeAccent : placeholderColor
                  }
                />

                <TextInput
                  value={fullName}
                  onFocus={() => setFocusedField("fullName")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setFullName(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="Enter your full name"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="words"
                  returnKeyType="next"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                />
              </View>
            </View>

            {/* Email */}
            <View className="mb-4">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                Email Address
              </Text>

              <View className={inputStyle("email")}>
                <MaterialIcons
                  name="mail-outline"
                  size={20}
                  color={
                    focusedField === "email" ? activeAccent : placeholderColor
                  }
                />

                <TextInput
                  value={email}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setEmail(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="Enter your email address"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="next"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                />
              </View>
            </View>

            {/* Password */}
            <View className="mb-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Password
                </Text>
                {password.length > 0 && (
                  <Text
                    className={`text-[11px] font-semibold ${passwordStrongEnough
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                      }`}
                  >
                    {passwordStrongEnough ? "Good length" : "Min 6 characters"}
                  </Text>
                )}
              </View>

              <View className={inputStyle("password")}>
                <MaterialIcons
                  name="lock-outline"
                  size={20}
                  color={
                    focusedField === "password" ? activeAccent : placeholderColor
                  }
                />

                <TextInput
                  value={password}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setPassword(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor={placeholderColor}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  returnKeyType="next"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                />
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={20}
                    color={placeholderColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Confirm Password */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Confirm Password
                </Text>
                {confirmPassword.length > 0 && (
                  <Text
                    className={`text-[11px] font-semibold ${passwordsMatch
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                      }`}
                  >
                    {passwordsMatch ? "Passwords match" : "Does not match"}
                  </Text>
                )}
              </View>

              <View className={inputStyle("confirmPassword")}>
                <MaterialIcons
                  name="verified-user"
                  size={20}
                  color={
                    focusedField === "confirmPassword"
                      ? activeAccent
                      : placeholderColor
                  }
                />

                <TextInput
                  value={confirmPassword}
                  onFocus={() => setFocusedField("confirmPassword")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setConfirmPassword(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="Re-enter your password"
                  placeholderTextColor={placeholderColor}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                  onSubmitEditing={handleRegister}
                  returnKeyType="done"
                />

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={20}
                    color={placeholderColor}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Create Account Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isLoading}
              onPress={handleRegister}
              className={`rounded-2xl py-4 items-center justify-center flex-row ${isLoading ? "bg-indigo-400" : "bg-indigo-600"
                }`}
            >
              <Text className="text-white text-sm font-bold mr-2">
                Create Account
              </Text>
              <MaterialIcons name="arrow-forward" size={18} color="white" />
            </TouchableOpacity>

            {/* Security Note */}
            <View className="flex-row justify-center items-center mt-5">
              <MaterialIcons name="shield" size={15} color="#10b981" />
              <Text className="text-xs text-slate-400 dark:text-slate-500 ml-1.5">
                Your data is privately scoped to your account
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="flex-row justify-center items-center mt-7">
            <Text className="text-sm text-slate-500 dark:text-slate-400">
              Already have an account?
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.replace("/(auth)/login")}
            >
              <Text className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400 ml-1.5">
                Sign In
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-center text-xs text-slate-400 dark:text-slate-600 mt-6">
            © 2026 PrepTrack. All rights reserved.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default RegisterScreen