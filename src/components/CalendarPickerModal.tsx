import { useTheme } from "@/context/ThemeContext"
import { formatLocalDateInput, pad2 } from "@/utils/date"
import MaterialIcons from "@react-native-vector-icons/material-icons"
import { useEffect, useMemo, useState } from "react"
import { Modal, Text, TouchableOpacity, View } from "react-native"

interface CalendarPickerModalProps {
  visible: boolean
  selectedDate: string // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void
  onClose: () => void
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

const CalendarPickerModal = ({
  visible,
  selectedDate,
  onSelectDate,
  onClose,
}: CalendarPickerModalProps) => {
  const { isDark } = useTheme()

  const initialDate = useMemo(() => {
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(selectedDate)
    if (parts) {
      return new Date(Number(parts[1]), Number(parts[2]) - 1, 1)
    }
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  }, [selectedDate])

  const [viewMonth, setViewMonth] = useState<Date>(initialDate)

  useEffect(() => {
    if (visible) {
      setViewMonth(initialDate)
    }
  }, [visible, initialDate])

  const todayStr = formatLocalDateInput(new Date())

  const { monthLabel, cells } = useMemo(() => {
    const year = viewMonth.getFullYear()
    const month = viewMonth.getMonth()
    const firstDayOfWeek = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const grid: (number | null)[] = []
    for (let i = 0; i < firstDayOfWeek; i++) {
      grid.push(null)
    }
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push(d)
    }
    while (grid.length % 7 !== 0) {
      grid.push(null)
    }

    const label = viewMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    })

    return { monthLabel: label, cells: grid }
  }, [viewMonth])

  const changeMonth = (delta: number) => {
    setViewMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    )
  }

  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth() + 1

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-center bg-slate-950/60 px-6">
        <View className="bg-white dark:bg-slate-900 rounded-[28px] p-5 border border-slate-100 dark:border-slate-800">
          {/* Header */}
          <View className="flex-row items-center justify-between mb-4">
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => changeMonth(-1)}
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <MaterialIcons
                name="chevron-left"
                size={22}
                color={isDark ? "#e2e8f0" : "#334155"}
              />
            </TouchableOpacity>

            <Text className="text-base font-black text-slate-900 dark:text-slate-100">
              {monthLabel}
            </Text>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => changeMonth(1)}
              className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 items-center justify-center"
            >
              <MaterialIcons
                name="chevron-right"
                size={22}
                color={isDark ? "#e2e8f0" : "#334155"}
              />
            </TouchableOpacity>
          </View>

          {/* Weekday Headers */}
          <View className="flex-row mb-2">
            {WEEKDAYS.map((day) => (
              <View key={day} className="flex-1 items-center py-1">
                <Text className="text-[11px] font-bold text-slate-400 dark:text-slate-500">
                  {day}
                </Text>
              </View>
            ))}
          </View>

          {/* Calendar Grid */}
          <View className="flex-row flex-wrap">
            {cells.map((dayNum, idx) => {
              if (dayNum === null) {
                return <View key={`empty-${idx}`} className="w-[14.28%] h-10" />
              }

              const dateValue = `${year}-${pad2(month)}-${pad2(dayNum)}`
              const isSelected = dateValue === selectedDate
              const isToday = dateValue === todayStr

              return (
                <TouchableOpacity
                  key={dateValue}
                  activeOpacity={0.75}
                  onPress={() => {
                    onSelectDate(dateValue)
                    onClose()
                  }}
                  className="w-[14.28%] h-10 items-center justify-center"
                >
                  <View
                    className={`w-9 h-9 rounded-xl items-center justify-center ${
                      isSelected
                        ? "bg-indigo-600"
                        : isToday
                          ? "bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800"
                          : ""
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isSelected
                          ? "text-white"
                          : isToday
                            ? "text-indigo-700 dark:text-indigo-300"
                            : "text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {dayNum}
                    </Text>
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>

          {/* Footer */}
          <View className="flex-row justify-between items-center mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                onSelectDate(todayStr)
                onClose()
              }}
              className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/70"
            >
              <Text className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                Select Today
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              <Text className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

export default CalendarPickerModal