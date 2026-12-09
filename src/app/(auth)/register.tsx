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
    `flex-row items-center rounded-2xl px-4 py-3.5 border ${
      focusedField === field
        ? "bg-white dark:bg-slate-800 border-indigo-500"
        : "bg-slate-50/90 dark:bg-slate-800/70 border-slate-200/90 dark:border-slate-700"
    }`

  const placeholderColor = isDark ? "#64748b" : "#94a3b8"
  const activeAccent = isDark ? "#818cf8" : "#4f46e5"

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-[#F4F5FA] dark:bg-[#070B19]"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Layered Hero Header */}
        <View className="bg-indigo-600 dark:bg-indigo-950 pt-6 pb-16 px-6 rounded-b-[40px] overflow-hidden relative">
          <View className="absolute -top-8 -right-8 w-40 h-40 rounded-full bg-white/10" />
          <View className="absolute -bottom-10 left-8 w-32 h-32 rounded-full bg-violet-400/20" />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => router.back()}
            className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 items-center justify-center mb-4"
          >
            <MaterialIcons name="arrow-back" size={20} color="#ffffff" />
          </TouchableOpacity>

          <View className="items-center">
            <View className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 items-center justify-center mb-3">
              <MaterialIcons
                name="person-add-alt-1"
                size={26}
                color="#ffffff"
              />
            </View>
            <Text className="text-2xl font-black text-white tracking-tight text-center">
              Create Account
            </Text>
            <Text className="text-xs text-indigo-100 mt-1 text-center max-w-[270px] leading-4">
              Join PrepTrack and organize every exam, assignment & focus goal.
            </Text>
          </View>
        </View>

        <View className="flex-1 px-5 -mt-8 pb-8">
          {/* Form Card */}
          <View className="bg-white dark:bg-[#0F1629] border border-indigo-100/80 dark:border-slate-800 rounded-[32px] p-6 shadow-sm">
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
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Full Name
              </Text>

              <View className={inputStyle("fullName")}>
                <View className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons
                    name="person-outline"
                    size={16}
                    color={
                      focusedField === "fullName"
                        ? activeAccent
                        : placeholderColor
                    }
                  />
                </View>

                <TextInput
                  value={fullName}
                  onFocus={() => setFocusedField("fullName")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setFullName(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="e.g. Kamal Perera"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="words"
                  returnKeyType="next"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                />
              </View>
            </View>

            {/* Email */}
            <View className="mb-4">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Email Address
              </Text>

              <View className={inputStyle("email")}>
                <View className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons
                    name="mail-outline"
                    size={16}
                    color={
                      focusedField === "email" ? activeAccent : placeholderColor
                    }
                  />
                </View>

                <TextInput
                  value={email}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setEmail(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="name@university.edu"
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
                <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Password
                </Text>
                {password.length > 0 && (
                  <Text
                    className={`text-[11px] font-semibold ${
                      passwordStrongEnough
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {passwordStrongEnough ? "Good length" : "Min 6 characters"}
                  </Text>
                )}
              </View>

              <View className={inputStyle("password")}>
                <View className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons
                    name="lock-outline"
                    size={16}
                    color={
                      focusedField === "password"
                        ? activeAccent
                        : placeholderColor
                    }
                  />
                </View>

                <TextInput
                  value={password}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setPassword(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="••••••••"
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
                <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Confirm Password
                </Text>
                {confirmPassword.length > 0 && (
                  <Text
                    className={`text-[11px] font-semibold ${
                      passwordsMatch
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {passwordsMatch ? "Passwords match" : "Does not match"}
                  </Text>
                )}
              </View>

              <View className={inputStyle("confirmPassword")}>
                <View className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons
                    name="verified-user"
                    size={16}
                    color={
                      focusedField === "confirmPassword"
                        ? activeAccent
                        : placeholderColor
                    }
                  />
                </View>

                <TextInput
                  value={confirmPassword}
                  onFocus={() => setFocusedField("confirmPassword")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setConfirmPassword(val)
                    if (errorMessage) setErrorMessage("")
                  }}
                  placeholder="••••••••"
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
              className={`rounded-2xl py-4 items-center justify-center flex-row ${
                isLoading ? "bg-indigo-400" : "bg-indigo-600"
              }`}
            >
              <Text className="text-white text-sm font-extrabold mr-2">
                Create Account
              </Text>
              <MaterialIcons name="arrow-forward" size={18} color="white" />
            </TouchableOpacity>
          </View>

          {/* Footer */}
          <View className="flex-row justify-center items-center mt-6">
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
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default RegisterScreen