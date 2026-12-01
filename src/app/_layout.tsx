import { AuthProvider } from "@/context/AuthContext"
import { LoaderProvider } from "@/context/LoaderContext"
import { Stack } from "expo-router"
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context"
import "./../global.css"

const RootLayout = () => {
  return (
    <SafeAreaProvider>
      <LoaderProvider>
        <AuthProvider>
          <SafeAreaView style={{ flex: 1 }} className="flex-1 bg-slate-50" edges={["top", "bottom"]}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(dashboard)/home" />
            </Stack>
          </SafeAreaView>
        </AuthProvider>
      </LoaderProvider>
    </SafeAreaProvider>
  )
}

export default RootLayout