import { createContext, ReactNode, useCallback, useState } from "react"
import { ActivityIndicator, Text, View } from "react-native"

interface LoaderContextProps {
  showLoader: () => void
  hideLoader: () => void
  isLoading: boolean
}

export const LoaderContext = createContext<LoaderContextProps>({
  showLoader: () => { },
  hideLoader: () => { },
  isLoading: false,
})

export const LoaderProvider = ({ children }: { children: ReactNode }) => {
  const [isLoading, setIsLoading] = useState(false)

  const showLoader = useCallback(() => setIsLoading(true), [])
  const hideLoader = useCallback(() => setIsLoading(false), [])

  return (
    <LoaderContext.Provider value={{ showLoader, hideLoader, isLoading }}>
      {children}

      {isLoading && (
        <View className="absolute top-0 left-0 right-0 bottom-0 justify-center items-center bg-slate-950/45 z-50">
          <View className="bg-white dark:bg-slate-900 px-7 py-6 rounded-3xl items-center border border-slate-100 dark:border-slate-800 shadow-xl">
            <ActivityIndicator size="large" color="#6366f1" />
            <Text className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-3">
              Please wait...
            </Text>
          </View>
        </View>
      )}
    </LoaderContext.Provider>
  )
}