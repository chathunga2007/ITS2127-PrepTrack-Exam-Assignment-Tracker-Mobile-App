import { useTheme } from "@/context/ThemeContext"
import { useAuth } from "@/hooks/userAuth"
import { Redirect } from "expo-router"
import { ActivityIndicator, Image, Text, View } from "react-native"
import "./../global.css"

const Index = () => {
  const { user, initializing } = useAuth()
  const { isDark } = useTheme()

  if (initializing) {
    return (
      <View className="flex-1 bg-slate-50 dark:bg-slate-950 items-center justify-center px-6">
        <View className="w-24 h-24 rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 items-center justify-center mb-5 shadow-sm">
          <Image
            source={require("../../assets/app-logo.png")}
            className="w-16 h-16"
            resizeMode="contain"
          />
        </View>
        <Text className="text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight">
          PrepTrack
        </Text>
        <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 mb-6">
          Loading your study workspace...
        </Text>
        <ActivityIndicator
          size="small"
          color={isDark ? "#818cf8" : "#4f46e5"}
        />
      </View>
    )
  }

  return <Redirect href={user ? "/(dashboard)/home" : "/(auth)/login"} />
}

export default Index