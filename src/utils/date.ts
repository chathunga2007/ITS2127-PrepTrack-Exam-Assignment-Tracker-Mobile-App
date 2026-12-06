export interface CountdownResult {
  label: string
  shortLabel: string
  days: number
  hours: number
  minutes: number
  seconds: number
  isOverdue: boolean
  isUrgent: boolean
}

export const pad2 = (n: number): string => String(n).padStart(2, "0")

export const formatLocalDateInput = (date: Date): string => {
  const year = date.getFullYear()
  const month = pad2(date.getMonth() + 1)
  const day = pad2(date.getDate())
  return `${year}-${month}-${day}`
}

export const formatLocalTimeInput = (date: Date): string => {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
}

export const toLocalDateInputOffset = (daysFromNow: number): string => {
  const target = new Date()
  target.setDate(target.getDate() + daysFromNow)
  return formatLocalDateInput(target)
}

export const parseLocalDateAndTime = (
  dateStr: string,
  timeStr: string
): Date | null => {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim())
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim())
  if (!dateMatch || !timeMatch) return null

  const year = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const day = Number(dateMatch[3])
  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])

  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null

  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0)
  // Guard against overflow dates like Feb 30 -> Mar 2
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null
  }
  return parsed
}

export const getLiveCountdown = (
  dueDateIso: string,
  currentMs: number
): CountdownResult => {
  const dueMs = new Date(dueDateIso).getTime()
  const diffMs = dueMs - currentMs

  if (Number.isNaN(dueMs) || diffMs <= 0) {
    return {
      label: "Overdue",
      shortLabel: "Overdue",
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isOverdue: true,
      isUrgent: true,
    }
  }

  const totalSeconds = Math.floor(diffMs / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  const label =
    days > 0
      ? `${days}d ${hours}h ${minutes}m ${seconds}s`
      : `${hours}h ${minutes}m ${seconds}s`

  const shortLabel =
    days > 0 ? `${days}d ${hours}h left` : `${hours}h ${minutes}m left`

  return {
    label,
    shortLabel,
    days,
    hours,
    minutes,
    seconds,
    isOverdue: false,
    isUrgent: diffMs <= 48 * 60 * 60 * 1000,
  }
}

export const formatDisplayDateTime = (isoString: string): string => {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return "Invalid Date"
  const datePart = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  const timePart = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
  return `${datePart} • ${timePart}`
}

export const formatShortDate = (isoString: string): string => {
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return "Invalid Date"
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export const getTimeGreeting = (currentMs?: number): string => {
  const hour = (currentMs ? new Date(currentMs) : new Date()).getHours()
  if (hour >= 5 && hour < 12) return "Good Morning"
  if (hour >= 12 && hour < 17) return "Good Afternoon"
  if (hour >= 17 && hour < 21) return "Good Evening"
  return "Good Night"
}