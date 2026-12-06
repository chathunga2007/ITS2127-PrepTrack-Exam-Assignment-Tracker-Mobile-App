import { useTheme } from "@/context/ThemeContext"
import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import {
  login,
  sendForgotPasswordEmail,
  signInWithGoogle,
} from "@/services/auth.service"
import { getFriendlyErrorMessage } from "@/utils/error"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useRouter } from "expo-router"
import { useState } from "react"
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const LoginScreen = () => {
  const router = useRouter()
  const { isDark } = useTheme()
  const { showLoader, hideLoader, isLoading } = useLoader()
  const { refreshProfile } = useAuth()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [focusedField, setFocusedField] = useState<
    "email" | "password" | null
  >(null)
  const [errorMessage, setErrorMessage] = useState("")

  // Forgot Password Modal State
  const [resetModalVisible, setResetModalVisible] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const [resetError, setResetError] = useState("")

  const handleLogin = async () => {
    const cleanEmail = email.trim()
    if (!cleanEmail || !password) {
      setErrorMessage("Please enter both your email address and password.")
      return
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setErrorMessage("Please enter a valid email address.")
      return
    }

    try {
      setErrorMessage("")
      showLoader()
      await login(cleanEmail, password)
      refreshProfile()
      router.replace("/(dashboard)/home")
    } catch (err) {
      const friendly = getFriendlyErrorMessage(
        err,
        "Could not sign in. Please check your credentials."
      )
      setErrorMessage(friendly)
    } finally {
      hideLoader()
    }
  }

  const handleGoogleLogin = async () => {
    try {
      setErrorMessage("")
      showLoader()
      const usr = await signInWithGoogle()
      if (!usr) return
      refreshProfile()
      router.replace("/(dashboard)/home")
    } catch (err) {
      setErrorMessage(
        getFriendlyErrorMessage(err, "Google sign-in failed. Please try again.")
      )
    } finally {
      hideLoader()
    }
  }

  const handleOpenResetModal = () => {
    setResetEmail(email.trim())
    setResetError("")
    setResetModalVisible(true)
  }

  const handleSendResetLink = async () => {
    const cleanResetEmail = resetEmail.trim()
    if (!cleanResetEmail) {
      setResetError("Please enter your registered email address.")
      return
    }
    if (!EMAIL_REGEX.test(cleanResetEmail)) {
      setResetError("Please enter a valid email address.")
      return
    }

    try {
      setResetError("")
      showLoader()
      await sendForgotPasswordEmail(cleanResetEmail)
      setResetModalVisible(false)
      Alert.alert(
        "Reset Link Sent",
        `We sent a password reset link to ${cleanResetEmail}. Please check your inbox and spam folder.`
      )
    } catch (err) {
      setResetError(
        getFriendlyErrorMessage(err, "Could not send password reset email.")
      )
    } finally {
      hideLoader()
    }
  }

  const inputStyle = (field: "email" | "password") =>
    `flex-row items-center rounded-2xl px-4 py-3.5 border ${focusedField === field
      ? "bg-white dark:bg-slate-800 border-indigo-500"
      : "bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700"
    }`

  const placeholderColor = isDark ? "#64748b" : "#94a3b8"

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
        <View className="flex-1 justify-center px-6 py-10">
          {/* Brand Header */}
          <View className="items-center mb-8">
            <View className="w-24 h-24 rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 items-center justify-center mb-5 shadow-sm">
              <Image
                source={require("../../../assets/app-logo.png")}
                className="w-16 h-16"
                resizeMode="contain"
              />
            </View>

            <Text className="text-3xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
              Welcome Back
            </Text>

            <Text className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center leading-5 max-w-[280px]">
              Sign in to track your exams, assignments, and study checklists.
            </Text>

            <View className="flex-row items-center mt-4 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-100 dark:border-indigo-900 px-4 py-1.5 rounded-full">
              <MaterialIcons
                name="auto-awesome"
                size={14}
                color={isDark ? "#818cf8" : "#4f46e5"}
              />
              <Text className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 ml-1.5 tracking-wider">
                YOUR SMART STUDY COMPANION
              </Text>
            </View>
          </View>

          {/* Login Card */}
          <View className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-[28px] p-6 shadow-sm">
            <Text className="text-xl font-extrabold text-slate-900 dark:text-slate-100 text-center">
              Sign In
            </Text>

            <Text className="text-xs text-slate-400 dark:text-slate-500 mt-1 mb-6 text-center">
              Enter your account credentials to continue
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
                    focusedField === "email"
                      ? isDark
                        ? "#818cf8"
                        : "#4f46e5"
                      : placeholderColor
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
                  keyboardType="email-address"
                  autoCorrect={false}
                  returnKeyType="next"
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                />
              </View>
            </View>

            {/* Password */}
            <View className="mb-2">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                Password
              </Text>

              <View className={inputStyle("password")}>
                <MaterialIcons
                  name="lock-outline"
                  size={20}
                  color={
                    focusedField === "password"
                      ? isDark
                        ? "#818cf8"
                        : "#4f46e5"
                      : placeholderColor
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
                  className="flex-1 ml-3 text-slate-900 dark:text-slate-100 text-sm"
                  onSubmitEditing={handleLogin}
                  returnKeyType="go"
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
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

            {/* Forgot Password */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleOpenResetModal}
              className="self-end mb-6 mt-1.5"
            >
              <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                Forgot Password?
              </Text>
            </TouchableOpacity>

            {/* Sign In Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isLoading}
              onPress={handleLogin}
              className={`rounded-2xl py-4 items-center justify-center flex-row ${isLoading ? "bg-indigo-400" : "bg-indigo-600"
                }`}
            >
              <Text className="text-white text-sm font-bold mr-2">
                Sign In
              </Text>
              <MaterialIcons name="arrow-forward" size={18} color="white" />
            </TouchableOpacity>

            {/* Divider */}
            <View className="flex-row items-center my-4">
              <View className="flex-1 h-[1px] bg-slate-200 dark:bg-slate-800" />
              <Text className="text-[11px] font-bold text-slate-400 dark:text-slate-500 mx-3">
                OR
              </Text>
              <View className="flex-1 h-[1px] bg-slate-200 dark:bg-slate-800" />
            </View>

            {/* Google Sign-In Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={isLoading}
              onPress={handleGoogleLogin}
              className="rounded-2xl py-3.5 items-center justify-center flex-row bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <Image
                source={require("../../../assets/images/google-logo.png")}
                className="w-5 h-5 mr-2.5"
                resizeMode="contain"
              />
              <Text className="text-slate-800 dark:text-slate-100 text-sm font-bold">
                Continue with Google
              </Text>
            </TouchableOpacity>

            {/* Security Note */}
            <View className="flex-row justify-center items-center mt-5">
              <MaterialIcons name="verified-user" size={15} color="#10b981" />
              <Text className="text-xs text-slate-400 dark:text-slate-500 ml-1.5">
                Secured with Firebase Authentication
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="flex-row justify-center items-center mt-7">
            <Text className="text-sm text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/(auth)/register")}
            >
              <Text className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400 ml-1.5">
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-center text-xs text-slate-400 dark:text-slate-600 mt-6">
            © 2026 PrepTrack. All rights reserved.
          </Text>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal
        visible={resetModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setResetModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 justify-center bg-slate-950/60 px-6"
        >
          <View className="bg-white dark:bg-slate-900 rounded-[28px] p-6 border border-slate-100 dark:border-slate-800">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-x-2.5">
                <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 items-center justify-center">
                  <MaterialIcons
                    name="lock-reset"
                    size={20}
                    color={isDark ? "#818cf8" : "#4f46e5"}
                  />
                </View>
                <Text className="text-lg font-black text-slate-900 dark:text-slate-100">
                  Reset Password
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setResetModalVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialIcons name="close" size={22} color={placeholderColor} />
              </TouchableOpacity>
            </View>

            <Text className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-5">
              Enter your registered email address and we will send you a password
              reset link.
            </Text>

            {resetError ? (
              <View className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 rounded-xl p-3 mb-4 flex-row items-center">
                <MaterialIcons name="error-outline" size={18} color="#e11d48" />
                <Text className="text-rose-700 dark:text-rose-300 text-xs font-semibold ml-2 flex-1">
                  {resetError}
                </Text>
              </View>
            ) : null}

            <TextInput
              value={resetEmail}
              onChangeText={(val) => {
                setResetEmail(val)
                if (resetError) setResetError("")
              }}
              placeholder="name@university.edu"
              placeholderTextColor={placeholderColor}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={handleSendResetLink}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3.5 text-sm text-slate-900 dark:text-slate-100 mb-5"
            />

            <View className="flex-row gap-x-3">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setResetModalVisible(false)}
                className="flex-1 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 items-center"
              >
                <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={isLoading}
                onPress={handleSendResetLink}
                className="flex-1 py-3.5 rounded-2xl bg-indigo-600 items-center"
              >
                <Text className="text-xs font-bold text-white">
                  Send Reset Link
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  )
}

export default LoginScreen