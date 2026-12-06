export type DeadlineType = "exam" | "assignment"

export type DeadlinePriority = "high" | "medium" | "low"

export interface ChecklistItem {
  id: string
  title: string
  completed: boolean
}

export interface DeadlineItem {
  id: string
  userId: string
  title: string
  subject: string
  type: DeadlineType
  priority: DeadlinePriority
  notes?: string
  dueDate: string
  isCompleted: boolean
  checklist: ChecklistItem[]
  createdAt: string
}

export type CreateDeadlineInput = Omit<DeadlineItem, "id" | "userId" | "createdAt">
export type UpdateDeadlineInput = Partial<Omit<DeadlineItem, "id" | "userId" | "createdAt">>