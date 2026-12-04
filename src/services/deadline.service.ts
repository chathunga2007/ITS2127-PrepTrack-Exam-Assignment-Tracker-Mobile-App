import { auth, db } from "@/services/firebase"
import {
    ChecklistItem,
    CreateDeadlineInput,
    DeadlineItem,
    UpdateDeadlineInput,
} from "@/types/deadline"
import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    query,
    updateDoc,
    where,
} from "firebase/firestore"

const DEADLINES_COLLECTION = "deadlines"

const getCurrentUserId = (): string => {
  const uid = auth.currentUser?.uid
  if (!uid) {
    throw new Error("User is not authenticated")
  }
  return uid
}

export const getUserDeadlines = async (): Promise<DeadlineItem[]> => {
  const userId = getCurrentUserId()
  const q = query(
    collection(db, DEADLINES_COLLECTION),
    where("userId", "==", userId)
  )
  const snapshot = await getDocs(q)

  const items: DeadlineItem[] = snapshot.docs.map((docSnap) => {
    const data = docSnap.data()
    return {
      id: docSnap.id,
      userId: data.userId,
      title: data.title ?? "",
      subject: data.subject ?? "",
      type: data.type === "exam" ? "exam" : "assignment",
      dueDate: data.dueDate ?? new Date().toISOString(),
      isCompleted: Boolean(data.isCompleted),
      checklist: Array.isArray(data.checklist) ? data.checklist : [],
      createdAt: data.createdAt ?? new Date().toISOString(),
    }
  })

  // Sort by nearest due date first
  return items.sort(
    (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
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
  await updateDoc(docRef, updates)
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