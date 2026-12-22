import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_FEATURES,
  type ChatMessage,
  type Conversation,
  type LibraryCategory,
  type LibraryItem,
  type Project,
  type UserFeatures,
  type UserProfile,
} from '../types/techai';

export function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function clampStr(value: string | null | undefined, max: number): string {
  return (value || '').trim().slice(0, max);
}

function sanitizeFeatures(input?: Partial<UserFeatures>): UserFeatures {
  return {
    webSearch: Boolean(input?.webSearch ?? DEFAULT_FEATURES.webSearch),
    createFiles: Boolean(input?.createFiles ?? DEFAULT_FEATURES.createFiles),
    memory: Boolean(input?.memory ?? DEFAULT_FEATURES.memory),
    voice: Boolean(input?.voice ?? DEFAULT_FEATURES.voice),
    codeHighlight: Boolean(input?.codeHighlight ?? DEFAULT_FEATURES.codeHighlight),
    quietHours: Boolean(input?.quietHours ?? DEFAULT_FEATURES.quietHours),
    notifReady: Boolean(input?.notifReady ?? DEFAULT_FEATURES.notifReady),
    notifNews: Boolean(input?.notifNews ?? DEFAULT_FEATURES.notifNews),
    notifEmail: Boolean(input?.notifEmail ?? DEFAULT_FEATURES.notifEmail),
    improveAI: Boolean(input?.improveAI ?? DEFAULT_FEATURES.improveAI),
  };
}

export function buildDefaultProfile(user: User, preferredName?: string): UserProfile {
  const name =
    clampStr(preferredName, 80) ||
    clampStr(user.displayName, 80) ||
    clampStr(user.email?.split('@')[0], 80) ||
    'Utilizador';
  const email = clampStr(user.email || 'sem-email@techai.local', 160);
  const photoURL =
    user.photoURL && user.photoURL.startsWith('http') ? user.photoURL.slice(0, 512) : undefined;

  return {
    uid: user.uid,
    displayName: name,
    email,
    ...(photoURL ? { photoURL } : {}),
    theme: 'Escuro',
    fontSize: 'Normal',
    responseStyle: 'Equilibrado',
    language: 'Português',
    aboutUser: '',
    preferredCodeLang: 'JavaScript',
    breakReminder: 'Desligado',
    features: { ...DEFAULT_FEATURES },
  };
}

export async function ensureUserProfile(
  user: User,
  preferredName?: string
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...buildDefaultProfile(user),
        ...data,
        features: sanitizeFeatures(data.features),
      };
    }

    const profile = buildDefaultProfile(user, preferredName);
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'photoURL'
      | 'theme'
      | 'fontSize'
      | 'responseStyle'
      | 'language'
      | 'aboutUser'
      | 'preferredCodeLang'
      | 'breakReminder'
      | 'features'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.displayName !== undefined) {
    const clean = clampStr(updates.displayName, 80);
    if (clean.length >= 1) payload.displayName = clean;
  }
  if (updates.photoURL !== undefined) {
    if (updates.photoURL.startsWith('http')) {
      payload.photoURL = updates.photoURL.slice(0, 512);
    }
  }
  if (updates.theme !== undefined) payload.theme = updates.theme;
  if (updates.fontSize !== undefined) payload.fontSize = updates.fontSize;
  if (updates.responseStyle !== undefined) payload.responseStyle = updates.responseStyle;
  if (updates.language !== undefined) payload.language = updates.language;
  if (updates.aboutUser !== undefined) payload.aboutUser = clampStr(updates.aboutUser, 500);
  if (updates.preferredCodeLang !== undefined) payload.preferredCodeLang = updates.preferredCodeLang;
  if (updates.breakReminder !== undefined) payload.breakReminder = updates.breakReminder;
  if (updates.features !== undefined) payload.features = sanitizeFeatures(updates.features);

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchConversations(uid: string): Promise<Conversation[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Conversation);
  } catch (error) {
    // Fallback without orderBy in case composite index isn't created yet
    try {
      const qFallback = query(
        collection(db, 'users', uid, 'conversations'),
        where('ownerId', '==', uid),
        limit(60)
      );
      const snap = await getDocs(qFallback);
      const items = snap.docs.map((d) => d.data() as Conversation);
      items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      return items;
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function createConversation(
  uid: string,
  title: string,
  projectId = ''
): Promise<Conversation> {
  const id = makeSafeId('conv');
  const path = `users/${uid}/conversations/${id}`;
  const cleanTitle = clampStr(title, 120) || 'Nova conversa';
  const cleanProjectId = clampStr(projectId, 128);

  const conv: Conversation = {
    id,
    ownerId: uid,
    title: cleanTitle,
    pinned: false,
    projectId: cleanProjectId,
    messageCount: 0,
    lastMessagePreview: '',
  };

  try {
    await setDoc(doc(db, 'users', uid, 'conversations', id), {
      ...conv,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return conv;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationMeta(
  uid: string,
  conversationId: string,
  updates: {
    title?: string;
    pinned?: boolean;
    projectId?: string;
    messageCount?: number;
    lastMessagePreview?: string;
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, 120) || 'Conversa';
  if (updates.pinned !== undefined) payload.pinned = Boolean(updates.pinned);
  if (updates.projectId !== undefined) payload.projectId = clampStr(updates.projectId, 128);
  if (updates.messageCount !== undefined) {
    payload.messageCount = Math.max(0, Math.min(500, Math.floor(updates.messageCount)));
  }
  if (updates.lastMessagePreview !== undefined) {
    payload.lastMessagePreview = clampStr(updates.lastMessagePreview, 200);
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversation(uid: string, conversationId: string): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const msgsSnap = await getDocs(msgsQuery);
    const batch = writeBatch(db);
    msgsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatMessage);
  } catch (error) {
    try {
      const qFallback = query(
        collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
        where('ownerId', '==', uid),
        limit(120)
      );
      const snap = await getDocs(qFallback);
      const items = snap.docs.map((d) => d.data() as ChatMessage);
      items.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      return items;
    } catch (innerError) {
      handleFirestoreError(innerError, OperationType.LIST, path);
    }
  }
}

export async function saveChatMessage(
  uid: string,
  conversationId: string,
  msg: {
    id?: string;
    role: 'user' | 'assistant';
    content: string;
    attachmentName?: string;
    model?: string;
  }
): Promise<ChatMessage> {
  const id = msg.id || makeSafeId('msg');
  const path = `users/${uid}/conversations/${conversationId}/messages/${id}`;
  const cleanContent = clampStr(msg.content, 24000) || '...';
  const payload: ChatMessage = {
    id,
    ownerId: uid,
    role: msg.role,
    content: cleanContent,
    attachmentName: clampStr(msg.attachmentName, 200),
    model: clampStr(msg.model, 64),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conversationId, 'messages', id), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchProjects(uid: string): Promise<Project[]> {
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, 'users', uid, 'projects'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Project);
    items.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProject(
  uid: string,
  name: string,
  description = ''
): Promise<Project> {
  const id = makeSafeId('proj');
  const path = `users/${uid}/projects/${id}`;
  const project: Project = {
    id,
    ownerId: uid,
    name: clampStr(name, 80) || 'Projeto',
    description: clampStr(description, 300),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'projects', id), {
      ...project,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return project;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProject(uid: string, projectId: string): Promise<void> {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLibraryItems(uid: string): Promise<LibraryItem[]> {
  const path = `users/${uid}/library`;
  try {
    const q = query(
      collection(db, 'users', uid, 'library'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as LibraryItem);
    items.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createLibraryItem(
  uid: string,
  item: {
    title: string;
    content: string;
    category: LibraryCategory;
    conversationId?: string;
  }
): Promise<LibraryItem> {
  const id = makeSafeId('lib');
  const path = `users/${uid}/library/${id}`;
  const record: LibraryItem = {
    id,
    ownerId: uid,
    title: clampStr(item.title, 120) || 'Nota guardada',
    content: clampStr(item.content, 24000) || '-',
    category: item.category,
    conversationId: clampStr(item.conversationId, 128),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'library', id), {
      ...record,
      createdAt: serverTimestamp(),
    });
    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteLibraryItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/library/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'library', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserConversations(uid: string): Promise<void> {
  const convs = await fetchConversations(uid);
  for (const conv of convs) {
    await deleteConversation(uid, conv.id);
  }
}
