import AsyncStorage from "@react-native-async-storage/async-storage"
import { User } from "firebase/auth"

const ACCESS_TOKEN_KEY = "@preptrack_jwt_access_token"
const REFRESH_TOKEN_KEY = "@preptrack_jwt_refresh_token"

export interface AuthTokens {
  accessToken: string | null
  refreshToken: string | null
}

export const saveTokensFromUser = async (
  user: User,
  forceRefresh = false
): Promise<AuthTokens> => {
  const accessToken = await user.getIdToken(forceRefresh)
  const refreshToken = user.refreshToken || null

  await AsyncStorage.multiSet([
    [ACCESS_TOKEN_KEY, accessToken],
    [REFRESH_TOKEN_KEY, refreshToken ?? ""],
  ])

  return { accessToken, refreshToken }
}

export const getStoredTokens = async (): Promise<AuthTokens> => {
  const values = await AsyncStorage.multiGet([
    ACCESS_TOKEN_KEY,
    REFRESH_TOKEN_KEY,
  ])

  const accessToken = values[0]?.[1] || null
  const refreshToken = values[1]?.[1] || null

  return { accessToken, refreshToken }
}

export const refreshUserJwtToken = async (
  user: User | null
): Promise<AuthTokens> => {
  if (!user) {
    return getStoredTokens()
  }
  return saveTokensFromUser(user, true)
}

export const clearStoredTokens = async (): Promise<void> => {
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY])
}