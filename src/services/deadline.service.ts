import { auth, db } from "@/services/firebase"
import {
  ChecklistItem,
  CreateDeadlineInput,
  DeadlineItem,
  DeadlinePriority,
  UpdateDeadlineInput,
} from "@/types/deadline"
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDocs,
  onSnapshot,
  query,
  QueryDocumentSnapshot,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore"

const DEADLINES_COLLECTION = "deadlines"

const getCurrentUserId = (): string => {
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error("User is not authenticated")
  }
  return uid
}

const normalizePriority = (value: unknown): DeadlinePriority => {
  if (value === "high" || value === "medium" || value === "low") {
    return value
  }
  return "medium"
}

const mapSnapshotDoc = (
  docSnap: QueryDocumentSnapshot<DocumentData>
): DeadlineItem => {
  const data = docSnap.data()
  return {
    id: docSnap.id,
    userId: data.userId,
    title: data.title ?? "",
    subject: data.subject ?? "",
    type: data.type === "exam" ? "exam" : "assignment",
    priority: normalizePriority(data.priority),
    notes: typeof data.notes === "string" ? data.notes : undefined,
    dueDate: data.dueDate ?? new Date().toISOString(),
    isCompleted: Boolean(data.isCompleted),
    checklist: Array.isArray(data.checklist) ? data.checklist : [],
    createdAt: data.createdAt ?? new Date().toISOString(),
  }
}

const sortDeadlinesByDueDate = (items: DeadlineItem[]): DeadlineItem[] => {
  return [...items].sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
  )
}

export const getUserDeadlines = async (): Promise<DeadlineItem[]> => {
  const userId = getCurrentUserId()
  const q = query(
    collection(db, DEADLINES_COLLECTION),
    where("userId", "==", userId)
  )
  const snapshot = await getDocs(q)
  return sortDeadlinesByDueDate(snapshot.docs.map(mapSnapshotDoc))
}

export const subscribeToUserDeadlines = (
  userId: string,
  onData: (items: DeadlineItem[]) => void,
  onError?: (err: Error) => void
): (() => void) => {
  const q = query(
    collection(db, DEADLINES_COLLECTION),
    where("userId", "==", userId)
  )

  return onSnapshot(
    q,
    (snapshot) => {
      onData(sortDeadlinesByDueDate(snapshot.docs.map(mapSnapshotDoc)))
    },
    (error) => {
      if (onError) onError(error)
    }
  )
}

export const createDeadline = async (
  input: CreateDeadlineInput
): Promise<DeadlineItem> => {
  const userId = getCurrentUserId()
  const createdAt = new Date().toISOString()

  const payload = {
    userId,
    title: input.title.trim(),
    subject: input.subject.trim(),
    type: input.type,
    priority: normalizePriority(input.priority),
    notes: input.notes?.trim() || "",
    dueDate: input.dueDate,
    isCompleted: input.isCompleted ?? false,
    checklist: input.checklist ?? [],
    createdAt,
  }

  const docRef = await addDoc(collection(db, DEADLINES_COLLECTION), payload)

  return {
    id: docRef.id,
    ...payload,
  }
}

export const updateDeadline = async (
  id: string,
  updates: UpdateDeadlineInput
): Promise<void> => {
  getCurrentUserId()
  const docRef = doc(db, DEADLINES_COLLECTION, id)
  const cleanUpdates: Record<string, unknown> = { ...updates }
  if (typeof cleanUpdates.title === "string") {
    cleanUpdates.title = cleanUpdates.title.trim()
  }
  if (typeof cleanUpdates.subject === "string") {
    cleanUpdates.subject = cleanUpdates.subject.trim()
  }
  if (typeof cleanUpdates.notes === "string") {
    cleanUpdates.notes = cleanUpdates.notes.trim()
  }
  await updateDoc(docRef, cleanUpdates)
}

export const toggleDeadlineCompleted = async (
  id: string,
  isCompleted: boolean
): Promise<void> => {
  await updateDeadline(id, { isCompleted })
}

export const updateDeadlineChecklist = async (
  id: string,
  checklist: ChecklistItem[]
): Promise<void> => {
  await updateDeadline(id, { checklist })
}

export const deleteDeadline = async (id: string): Promise<void> => {
  getCurrentUserId()
  const docRef = doc(db, DEADLINES_COLLECTION, id)
  await deleteDoc(docRef)
}

export const clearCompletedDeadlines = async (
  ids: string[]
): Promise<void> => {
  if (ids.length === 0) return
  getCurrentUserId()
  const batch = writeBatch(db)
  ids.forEach((id) => {
    batch.delete(doc(db, DEADLINES_COLLECTION, id))
  })
  await batch.commit()
}