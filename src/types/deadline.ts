export type DeadlineType = "exam" | "assignment"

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
  dueDate: string
  isCompleted: boolean
  checklist: ChecklistItem[]
  createdAt: string
}

export type CreateDeadlineInput = Omit<DeadlineItem, "id" | "userId" | "createdAt">
export type UpdateDeadlineInput = Partial<Omit<DeadlineItem, "id" | "userId" | "createdAt">>