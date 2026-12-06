import { useLoader } from "@/hooks/useLoader"
import { login, sendForgotPasswordEmail } from "@/services/auth.service"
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
import { useAuth } from "../../hooks/userAuth"

const LoginScreen = () => {
  const router = useRouter()
  const { showLoader, hideLoader } = useLoader()
  const { refreshTokens } = useAuth()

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
    if (!email.trim() || !password) {
      setErrorMessage("Please enter both email and password")
      return
    }

    try {
      setErrorMessage("")
      showLoader()
      await login(email.trim(), password)
      await refreshTokens()
      router.replace("/(dashboard)/home" as any)
    } catch (err: any) {
      console.error(err)
      setErrorMessage(err?.message || "Invalid email or password")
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
    if (!resetEmail.trim()) {
      setResetError("Please enter your email address")
      return
    }

    try {
      setResetError("")
      showLoader()
      await sendForgotPasswordEmail(resetEmail.trim())
      setResetModalVisible(false)
      Alert.alert(
        "Reset Link Sent",
        "Check your email inbox (and Spam folder) for the password reset link."
      )
    } catch (err: any) {
      console.error(err)
      setResetError(err?.message || "Could not send password reset email")
    } finally {
      hideLoader()
    }
  }

  const inputStyle = (field: "email" | "password") =>
    `flex-row items-center rounded-2xl px-4 py-4 border ${
      focusedField === field
        ? "bg-white border-indigo-500"
        : "bg-slate-50 border-slate-200"
    }`

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-slate-50"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 justify-center px-6 py-10">
          {/* Brand */}
          <View className="items-center mb-10">
            <View className="w-24 h-24 rounded-[28px] bg-white border border-slate-200/80 items-center justify-center mb-6 shadow-xl shadow-indigo-200/60 overflow-hidden">
              <Image
                source={require("../../../assets/app-logo.png")}
                className="w-20 h-20"
                resizeMode="contain"
              />
            </View>

            <Text className="text-3xl font-black text-slate-900 tracking-tight">
              Welcome Back!
            </Text>

            <Text className="text-sm text-slate-500 mt-2 text-center leading-6">
              Sign in to continue your learning journey with PrepTrack.
            </Text>

            <View className="flex-row items-center mt-4 bg-indigo-50 px-4 py-2 rounded-full">
              <MaterialIcons name="auto-awesome" size={15} color="#4f46e5" />
              <Text className="text-xs font-bold text-indigo-600 ml-2">
                YOUR SMART STUDY COMPANION
              </Text>
            </View>
          </View>

          {/* Login Card */}
          <View className="bg-white border border-slate-200/70 rounded-[28px] p-6 shadow-lg shadow-slate-200/60">
            <Text className="text-xl font-extrabold text-slate-900 text-center">
              Sign In
            </Text>

            <Text className="text-sm text-slate-400 mt-1 mb-7 text-center">
              Enter your account details below.
            </Text>

            {/* Error */}
            {errorMessage ? (
              <View className="bg-rose-50 border border-rose-200 rounded-xl p-3 mb-5 flex-row items-center">
                <MaterialIcons name="error-outline" size={19} color="#e11d48" />
                <Text className="text-rose-600 text-xs font-semibold ml-2 flex-1">
                  {errorMessage}
                </Text>
              </View>
            ) : null}

            {/* Email */}
            <View className="mb-5">
              <Text className="text-xs font-bold text-slate-700 mb-2">
                EMAIL ADDRESS
              </Text>

              <View className={inputStyle("email")}>
                <MaterialIcons
                  name="mail-outline"
                  size={21}
                  color={focusedField === "email" ? "#4f46e5" : "#94a3b8"}
                />

                <TextInput
                  value={email}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setEmail(val)
                    setErrorMessage("")
                  }}
                  placeholder="name@example.com"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  className="flex-1 ml-3 text-slate-800 text-sm"
                />
              </View>
            </View>

            {/* Password */}
            <View className="mb-2">
              <Text className="text-xs font-bold text-slate-700 mb-2">
                PASSWORD
              </Text>

              <View className={inputStyle("password")}>
                <MaterialIcons
                  name="lock-outline"
                  size={21}
                  color={focusedField === "password" ? "#4f46e5" : "#94a3b8"}
                />

                <TextInput
                  value={password}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setPassword(val)
                    setErrorMessage("")
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 ml-3 text-slate-800 text-sm"
                  onSubmitEditing={handleLogin}
                  returnKeyType="go"
                />

                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  activeOpacity={0.7}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={21}
                    color="#94a3b8"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Forgot Password */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleOpenResetModal}
              className="self-end mb-6 mt-1"
            >
              <Text className="text-xs font-bold text-indigo-600">
                Forgot Password?
              </Text>
            </TouchableOpacity>

            {/* Sign In Button */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleLogin}
              className="bg-indigo-600 rounded-2xl py-4 items-center justify-center flex-row shadow-lg shadow-indigo-200"
            >
              <Text className="text-white text-base font-bold mr-2">
                Sign In
              </Text>
              <MaterialIcons name="arrow-forward" size={20} color="white" />
            </TouchableOpacity>

            {/* Security */}
            <View className="flex-row justify-center items-center mt-5">
              <MaterialIcons name="verified-user" size={15} color="#10b981" />
              <Text className="text-xs text-slate-400 ml-2">
                Secure authentication
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="flex-row justify-center items-center mt-8">
            <Text className="text-sm text-slate-500">
              Don't have an account?
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/(auth)/register" as any)}
            >
              <Text className="text-sm font-extrabold text-indigo-600 ml-1">
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-center text-xs text-slate-400 mt-8">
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
        <View className="flex-1 justify-center bg-black/45 px-6">
          <View className="bg-white rounded-[28px] p-6">
            <Text className="text-lg font-black text-slate-900">
              Forgot Password
            </Text>
            <Text className="text-xs text-slate-500 mt-1 mb-4 leading-5">
              Enter your registered email address and we will send you a password
              reset link.
            </Text>

            {resetError ? (
              <View className="bg-rose-50 border border-rose-200 rounded-xl p-3 mb-4 flex-row items-center">
                <MaterialIcons name="error-outline" size={18} color="#e11d48" />
                <Text className="text-rose-600 text-xs font-semibold ml-2 flex-1">
                  {resetError}
                </Text>
              </View>
            ) : null}

            <TextInput
              value={resetEmail}
              onChangeText={(val) => {
                setResetEmail(val)
                setResetError("")
              }}
              placeholder="name@example.com"
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3.5 text-sm text-slate-800 mb-5"
            />

            <View className="flex-row gap-x-3">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setResetModalVisible(false)}
                className="flex-1 py-3.5 rounded-2xl border border-slate-200 items-center"
              >
                <Text className="text-xs font-bold text-slate-600">Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSendResetLink}
                className="flex-1 py-3.5 rounded-2xl bg-indigo-600 items-center"
              >
                <Text className="text-xs font-bold text-white">
                  Send Reset Link
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  )
}

export default LoginScreen