import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './config';
import { Deadline, Subtask, UserProfile, NegotiationDraft, AILog, ProductivityLog } from '@/types';

// ==========================================
// USER PROFILE OPERATIONS
// ==========================================
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return null;
  return { uid, ...snap.data() } as UserProfile;
}

export async function updateUserProfile(uid: string, data: Partial<UserProfile>) {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, data);
}

// ==========================================
// DEADLINE OPERATIONS
// ==========================================
export async function getDeadlines(uid: string): Promise<Deadline[]> {
  const deadlinesRef = collection(db, 'deadlines');
  const q = query(deadlinesRef, where('uid', '==', uid), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Deadline);
}

export async function getDeadline(id: string): Promise<Deadline | null> {
  const docRef = doc(db, 'deadlines', id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Deadline;
}

export async function createDeadline(deadline: Omit<Deadline, 'id' | 'created_at' | 'updated_at'>): Promise<string> {
  const docRef = doc(collection(db, 'deadlines'));
  await setDoc(docRef, {
    ...deadline,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateDeadline(id: string, data: Partial<Deadline>) {
  const docRef = doc(db, 'deadlines', id);
  await updateDoc(docRef, {
    ...data,
    updated_at: serverTimestamp(),
  });
}

export async function deleteDeadline(id: string) {
  const docRef = doc(db, 'deadlines', id);
  await deleteDoc(docRef);
  
  // Also delete corresponding subtasks
  const subtasksRef = collection(db, 'subtasks');
  const q = query(subtasksRef, where('deadline_id', '==', id));
  const snap = await getDocs(q);
  const deletePromises = snap.docs.map(taskDoc => deleteDoc(doc(db, 'subtasks', taskDoc.id)));
  await Promise.all(deletePromises);
}

// ==========================================
// SUBTASK OPERATIONS
// ==========================================
export async function getSubtasks(deadlineId: string): Promise<Subtask[]> {
  const subtasksRef = collection(db, 'subtasks');
  const q = query(subtasksRef, where('deadline_id', '==', deadlineId), orderBy('scheduled_date', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Subtask);
}

export async function getSubtasksForUser(uid: string): Promise<Subtask[]> {
  const subtasksRef = collection(db, 'subtasks');
  const q = query(subtasksRef, where('uid', '==', uid), orderBy('scheduled_date', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Subtask);
}

export async function createSubtasks(subtasks: Omit<Subtask, 'id' | 'created_at'>[]) {
  const promises = subtasks.map(task => {
    const docRef = doc(collection(db, 'subtasks'));
    return setDoc(docRef, {
      ...task,
      created_at: serverTimestamp(),
    });
  });
  await Promise.all(promises);
}

export async function updateSubtask(id: string, data: Partial<Subtask>) {
  const docRef = doc(db, 'subtasks', id);
  await updateDoc(docRef, data);
}

export async function deleteSubtask(id: string) {
  const docRef = doc(db, 'subtasks', id);
  await deleteDoc(docRef);
}

// ==========================================
// NEGOTIATION OPERATIONS
// ==========================================
export async function getNegotiationsForDeadline(deadlineId: string): Promise<NegotiationDraft[]> {
  const negRef = collection(db, 'negotiations');
  const q = query(negRef, where('deadline_id', '==', deadlineId), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as NegotiationDraft);
}

export async function createNegotiation(neg: Omit<NegotiationDraft, 'id' | 'created_at'>): Promise<string> {
  const docRef = doc(collection(db, 'negotiations'));
  await setDoc(docRef, {
    ...neg,
    created_at: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateNegotiation(id: string, data: Partial<NegotiationDraft>) {
  const docRef = doc(db, 'negotiations', id);
  await updateDoc(docRef, data);
}

// ==========================================
// AI LOGS
// ==========================================
export async function createAILog(log: Omit<AILog, 'id' | 'created_at'>) {
  const logRef = collection(db, 'ai_logs');
  await addDoc(logRef, {
    ...log,
    created_at: serverTimestamp(),
  });
}

// ==========================================
// PRODUCTIVITY LOGS
// ==========================================
export async function getProductivityLogs(uid: string): Promise<ProductivityLog[]> {
  const logsRef = collection(db, 'productivity_logs');
  const q = query(logsRef, where('uid', '==', uid), orderBy('date', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as ProductivityLog);
}

export async function saveProductivityLog(uid: string, dateStr: string, log: Omit<ProductivityLog, 'id' | 'uid' | 'date' | 'created_at'>) {
  const logsRef = collection(db, 'productivity_logs');
  const q = query(logsRef, where('uid', '==', uid), where('date', '==', dateStr));
  const snap = await getDocs(q);

  if (snap.empty) {
    const docRef = doc(collection(db, 'productivity_logs'));
    await setDoc(docRef, {
      uid,
      date: dateStr,
      ...log,
      created_at: serverTimestamp(),
    });
  } else {
    const docRef = doc(db, 'productivity_logs', snap.docs[0].id);
    await updateDoc(docRef, log);
  }
}
