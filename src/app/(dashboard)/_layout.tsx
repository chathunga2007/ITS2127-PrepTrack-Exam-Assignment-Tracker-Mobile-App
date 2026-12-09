import { useTheme } from "@/context/ThemeContext"
import { useAuth } from "@/hooks/userAuth"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { Redirect, Tabs } from "expo-router"
import { ColorValue, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const TabIcon = ({
  name,
  color,
  focused,
  isDark,
}: {
  name: React.ComponentProps<typeof MaterialIcons>["name"]
  color: ColorValue
  focused: boolean
  isDark: boolean
}) => {
  const iconColor =
    typeof color === "string"
      ? color
      : focused
        ? isDark
          ? "#a5b4fc"
          : "#4f46e5"
        : isDark
          ? "#64748b"
          : "#94a3b8"

  return (
    <View
      style={{
        width: 48,
        height: 30,
        borderRadius: 15,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: focused
          ? isDark
            ? "rgba(99, 102, 241, 0.22)"
            : "#eef2ff"
          : "transparent",
      }}
    >
      <MaterialIcons name={name} size={22} color={iconColor} />
    </View>
  )
}

const DashboardLayout = () => {
  const { user, initializing } = useAuth()
  const { isDark } = useTheme()
  const insets = useSafeAreaInsets()

  if (!initializing && !user) {
    return <Redirect href="/(auth)/login" />
  }

  const bottomPadding = Math.max(insets.bottom, 10)

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: isDark ? "#a5b4fc" : "#4f46e5",
        tabBarInactiveTintColor: isDark ? "#64748b" : "#94a3b8",
        tabBarStyle: {
          backgroundColor: isDark ? "#0f1629" : "#ffffff",
          borderTopColor: isDark ? "#1e293b" : "#e8eaf6",
          borderTopWidth: 1,
          height: 64 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 6,
          elevation: 8,
        },
        tabBarIconStyle: {
          width: 52,
          height: 32,
          marginBottom: 2,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name="home"
              color={color}
              focused={focused}
              isDark={isDark}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="deadlines"
        options={{
          title: "Deadlines",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name="event-note"
              color={color}
              focused={focused}
              isDark={isDark}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: "Focus",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name="timer"
              color={color}
              focused={focused}
              isDark={isDark}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              name="person"
              color={color}
              focused={focused}
              isDark={isDark}
            />
          ),
        }}
      />
    </Tabs>
  )
}

export default DashboardLayout