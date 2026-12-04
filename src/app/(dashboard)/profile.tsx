import { useLoader } from "@/hooks/useLoader"
import { useAuth } from "@/hooks/userAuth"
import { getUserDeadlines } from "@/services/deadline.service"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useState } from "react"
import { Alert, Text, TouchableOpacity, View } from "react-native"

const ProfileScreen = () => {
  const router = useRouter()
  const { user, logout } = useAuth()
  const { showLoader, hideLoader } = useLoader()

  const [totalCount, setTotalCount] = useState(0)
  const [completedCount, setCompletedCount] = useState(0)

  useFocusEffect(
    useCallback(() => {
      let active = true
      getUserDeadlines()
        .then((items) => {
          if (!active) return
          setTotalCount(items.length)
          setCompletedCount(items.filter((i) => i.isCompleted).length)
        })
        .catch(() => {})
      return () => {
        active = false
      }
    }, [])
  )

  const handleLogout = async () => {
    try {
      showLoader()
      await logout()
      router.replace("/(auth)/login")
    } catch (err: any) {
      Alert.alert("Logout Failed", err?.message || "Please try again")
    } finally {
      hideLoader()
    }
  }

  return (
    <View className="flex-1 bg-slate-50 px-6 pt-8">
      <View className="bg-white border border-slate-200/80 rounded-3xl p-6 items-center mb-5">
        <View className="w-16 h-16 rounded-full bg-indigo-100 items-center justify-center mb-3">
          <MaterialIcons name="person" size={34} color="#4f46e5" />
        </View>
        <Text className="text-xl font-black text-slate-900">
          {user?.displayName || "Chathunga"}
        </Text>
        <Text className="text-xs text-slate-500 mt-1">
          {user?.email || "Student Account"}
        </Text>

        <View className="flex-row gap-x-4 mt-5 pt-5 border-t border-slate-100 w-full justify-around">
          <View className="items-center">
            <Text className="text-lg font-black text-slate-900">
              {totalCount}
            </Text>
            <Text className="text-xs text-slate-500">Deadlines</Text>
          </View>
          <View className="items-center">
            <Text className="text-lg font-black text-emerald-600">
              {completedCount}
            </Text>
            <Text className="text-xs text-slate-500">Completed</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleLogout}
        className="bg-rose-600 rounded-2xl py-3.5 flex-row items-center justify-center gap-x-2"
      >
        <MaterialIcons name="logout" size={19} color="#ffffff" />
        <Text className="text-white text-sm font-bold">Sign Out</Text>
      </TouchableOpacity>
    </View>
  )
}

export default ProfileScreen