
import { useLoader } from "@/hooks/useLoader"
import { register } from "@/services/auth.service"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useRouter } from "expo-router"
import { useState } from "react"
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

const RegisterScreen = () => {
  const router = useRouter()
  const { showLoader, hideLoader } = useLoader()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [focusedField, setFocusedField] = useState<
    "email" | "password" | "confirmPassword" | null
  >(null)
  const [errorMessage, setErrorMessage] = useState("")

  const handleRegister = async () => {
    if (!email.trim() || !password || !confirmPassword) {
      setErrorMessage("Please complete all fields")
      return
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters")
      return
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match")
      return
    }

    try {
      setErrorMessage("")
      showLoader()
      await register(email.trim(), password)
      router.replace("/(auth)/login")
    } catch (err: any) {
      console.error(err)
      setErrorMessage(err?.message || "Failed to create account")
    } finally {
      hideLoader()
    }
  }

  const inputStyle = (field: "email" | "password" | "confirmPassword") =>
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
        <View className="flex-1 justify-center px-6 py-8">

          {/* Back */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.back()}
            className="w-11 h-11 rounded-2xl bg-white border border-slate-200 items-center justify-center mb-7 shadow-sm"
          >
            <MaterialIcons name="arrow-back" size={21} color="#334155" />
          </TouchableOpacity>

          {/* Header */}
          <View className="items-center mb-8">
            <View className="w-16 h-16 rounded-[22px] bg-indigo-100 items-center justify-center mb-5">
              <MaterialIcons name="person-add-alt-1" size={32} color="#4f46e5" />
            </View>

            <Text className="text-3xl font-black text-slate-900 tracking-tight text-center">
              Create Account
            </Text>

            <Text className="text-sm text-slate-500 mt-2 leading-6 text-center">
              Join PrepTrack and take control of your exams, assignments and study goals.
            </Text>
          </View>

          {/* Form Card */}
          <View className="bg-white border border-slate-200/70 rounded-[28px] p-6 shadow-lg shadow-slate-200/60">

            <Text className="text-xl font-extrabold text-slate-900 text-center">
              Get Started
            </Text>

            <Text className="text-sm text-slate-400 mt-1 mb-7 text-center">
              Create your free PrepTrack account.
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
                  autoCorrect={false}
                  keyboardType="email-address"
                  className="flex-1 ml-3 text-slate-800 text-sm"
                />
              </View>
            </View>

            {/* Password */}
            <View className="mb-5">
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
                  placeholder="Minimum 6 characters"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 ml-3 text-slate-800 text-sm"
                />
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={21}
                    color="#94a3b8"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Confirm Password */}
            <View className="mb-7">
              <Text className="text-xs font-bold text-slate-700 mb-2">
                CONFIRM PASSWORD
              </Text>

              <View className={inputStyle("confirmPassword")}>
                <MaterialIcons
                  name="verified-user"
                  size={21}
                  color={focusedField === "confirmPassword" ? "#4f46e5" : "#94a3b8"}
                />

                <TextInput
                  value={confirmPassword}
                  onFocus={() => setFocusedField("confirmPassword")}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={(val) => {
                    setConfirmPassword(val)
                    setErrorMessage("")
                  }}
                  placeholder="Re-enter your password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 ml-3 text-slate-800 text-sm"
                  onSubmitEditing={handleRegister}
                  returnKeyType="done"
                />

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={21}
                    color="#94a3b8"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Password visibility */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowPassword(!showPassword)}
              className="flex-row items-center mb-6"
            >
            </TouchableOpacity>

            {/* Create Account */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleRegister}
              className="bg-indigo-600 rounded-2xl py-4 items-center justify-center flex-row shadow-lg shadow-indigo-200"
            >
              <Text className="text-white text-base font-bold mr-2">
                Create Account
              </Text>
              <MaterialIcons name="arrow-forward" size={20} color="white" />
            </TouchableOpacity>

            {/* Security */}
            <View className="flex-row justify-center items-center mt-5">
              <MaterialIcons name="shield" size={15} color="#10b981" />
              <Text className="text-xs text-slate-400 ml-2">
                Your information is protected
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View className="flex-row justify-center items-center mt-8">
            <Text className="text-sm text-slate-500">
              Already have an account?
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.replace("/(auth)/login")}
            >
              <Text className="text-sm font-extrabold text-indigo-600 ml-1">
                Sign In
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-center text-xs text-slate-400 mt-7">
            © 2026 PrepTrack. All rights reserved.
          </Text>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default RegisterScreen