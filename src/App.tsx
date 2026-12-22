import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  type User,
} from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import {
  AlertCircle,
  Loader2,
  MailCheck,
  Menu,
  Pin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  auth,
  db,
  isQuotaError,
  testFirestoreConnection,
} from './lib/firebase';
import {
  buildDefaultProfile,
  clearAllUserConversations,
  createConversation,
  createLibraryItem,
  createProject,
  deleteConversation,
  deleteLibraryItem,
  deleteProject,
  ensureUserProfile,
  fetchConversations,
  fetchLibraryItems,
  fetchMessages,
  fetchProjects,
  makeSafeId,
  saveChatMessage,
  updateConversationMeta,
  updateUserProfile,
} from './lib/firestore';
import {
  type AppPage,
  type ChatMessage,
  type CodeLangOption,
  type Conversation,
  type LibraryCategory,
  type LibraryItem,
  type PendingAttachment,
  type Project,
  type SourceCitation,
  type UserProfile,
} from './types/techai';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import {
  AboutView,
  AppsView,
  CodeView,
  ExploreView,
  LibraryView,
  PluginsView,
  ProjectsView,
  SearchView,
} from './components/WorkspacePages';
import { SettingsView } from './components/SettingsView';
import { ErrorBoundary } from './components/ErrorBoundary';

const LOCAL_PHOTO_PREFIX = 'techai_local_photo_';
const LOCAL_CONVS_PREFIX = 'techai_account_convs_';
const LOCAL_MSGS_PREFIX = 'techai_account_msgs_';
const PLACEHOLDER_TITLES = new Set(['Nova conversa', 'New chat', 'Conversa', '']);

function loadLocalConvs(uid: string): Conversation[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_CONVS_PREFIX}${uid}`);
    const parsed = raw ? (JSON.parse(raw) as Conversation[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalConvs(uid: string, list: Conversation[]): void {
  try {
    localStorage.setItem(`${LOCAL_CONVS_PREFIX}${uid}`, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Storage full
  }
}

function loadLocalMsgs(uid: string, convId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_MSGS_PREFIX}${uid}_${convId}`);
    const parsed = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalMsgs(uid: string, convId: string, list: ChatMessage[]): void {
  try {
    const clean = list
      .filter((m) => !m.streaming)
      .map((m) => ({
        id: m.id,
        ownerId: m.ownerId,
        role: m.role,
        content: m.content.slice(0, 24000),
        attachmentName: m.attachmentName || '',
        model: m.model || '',
      }));
    localStorage.setItem(`${LOCAL_MSGS_PREFIX}${uid}_${convId}`, JSON.stringify(clean.slice(-120)));
  } catch {
    // Storage full
  }
}

function removeLocalMsgs(uid: string, convId: string): void {
  try {
    localStorage.removeItem(`${LOCAL_MSGS_PREFIX}${uid}_${convId}`);
  } catch {
    // Ignore
  }
}

function isPlaceholderTitle(title?: string | null): boolean {
  return PLACEHOLDER_TITLES.has((title || '').trim());
}

function looksLikeRawFirstMessageTitle(title: string | undefined, msgs: ChatMessage[]): boolean {
  const cleanTitle = (title || '').trim().toLowerCase();
  if (!cleanTitle) return true;
  if (isPlaceholderTitle(title)) return true;
  const firstUser = msgs.find((m) => m.role === 'user' && m.content.trim())?.content || '';
  if (!firstUser) return false;
  const normalizedUser = firstUser.replace(/\s+/g, ' ').trim().toLowerCase();
  if (normalizedUser.startsWith(cleanTitle) && cleanTitle.length >= 12) return true;
  if (/^(peço|quero|preciso|faz-me|cria-me|podes|pode|por favor|me diz|gostaria|queria|please|can you|i want|give me)\b/i.test(cleanTitle)) {
    return true;
  }
  return false;
}

function detectMediaIntent(text: string): 'image' | 'video' | null {
  const lower = text.trim().toLowerCase();
  if (
    /\b(cria|criar|gera|gerar|faz|fazer|produz|produzir|monta|create|generate|make)\b.{0,28}\b(vídeo|video|animação|clip|clipe)\b/i.test(
      lower
    )
  ) {
    return 'video';
  }
  if (
    /\b(cria|criar|gera|gerar|faz|fazer|desenha|desenhar|ilustra|ilustrar|create|generate|make|draw)\b.{0,28}\b(imagem|imagens|foto|fotos|ilustração|desenho|logo|banner|cartaz|image|picture|photo|illustration)\b/i.test(
      lower
    ) &&
    !/\b(html|site|página|pagina|css|código|codigo|app)\b/i.test(lower)
  ) {
    return 'image';
  }
  return null;
}

function detectHtmlIntent(text: string): boolean {
  return /\b(html|página web|pagina web|site|website|cardápio|cardapio|landing page|portfólio|portfolio)\b/i.test(
    text
  );
}

function buildLocalFallbackTitle(msgs: ChatMessage[], isEn: boolean): string {
  const firstUser = msgs.find((m) => m.role === 'user' && m.content.trim())?.content || '';
  const cleaned = firstUser
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/["""'?!.,;:]+/g, ' ')
    .trim();
  if (!cleaned) return isEn ? 'General chat' : 'Conversa geral';
  const stripped = cleaned
    .replace(
      isEn
        ? /^(please|can you|could you|would you|i want|i need|tell me|give me|create|make|build|generate|write|explain|what is|who is|how to)\s+(me\s+)?(an?|the|to|some)?\s*/i
        : /^(por favor|peço|podes|pode|quero|preciso de|preciso|diz-me|diga-me|me diz|me dê|dê-me|cria-me|faz-me|gera-me|cria|criar|faz|fazer|gera|gerar|monta|montar|escreve|escrever|fala sobre|fale sobre|explica|explique|gostaria de|gostaria|queria)\s+(uma?|o|a|os|as|de|do|da|sobre|para)?\s*/i,
      ''
    )
    .trim();
  const words = (stripped || cleaned).split(/\s+/).slice(0, 5).join(' ');
  const titled = words.charAt(0).toUpperCase() + words.slice(1);
  return titled.slice(0, 56) || (isEn ? 'General chat' : 'Conversa geral');
}

function TechAIApp() {
  const [authReady, setAuthReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [localPhoto, setLocalPhoto] = useState<string>('');
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activePage, setActivePage] = useState<AppPage>('Conversa');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);

  const [draftPrompt, setDraftPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone?: 'info' | 'error' } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingSignupNameRef = useRef<string | undefined>(undefined);
  const untitledConvIdsRef = useRef<Set<string>>(new Set());
  const titlingInFlightRef = useRef<Set<string>>(new Set());
  const activeConvIdRef = useRef<string | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const conversationsRef = useRef<Conversation[]>([]);
  const profileRef = useRef<UserProfile | null>(null);
  const firebaseUserRef = useRef<User | null>(null);
  const emailVerifiedRef = useRef<boolean>(false);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    firebaseUserRef.current = firebaseUser;
  }, [firebaseUser]);
  useEffect(() => {
    emailVerifiedRef.current = emailVerified;
  }, [emailVerified]);

  const notify = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  }, []);

  const finalizeConversationTitle = useCallback(
    async (convId: string, convMessages: ChatMessage[], options?: { keepalive?: boolean }) => {
      const user = firebaseUserRef.current;
      if (!user || !convId || convMessages.length === 0) return;

      const conv = conversationsRef.current.find((c) => c.id === convId);
      const needsTitle =
        untitledConvIdsRef.current.has(convId) ||
        isPlaceholderTitle(conv?.title) ||
        looksLikeRawFirstMessageTitle(conv?.title, convMessages);
      if (!needsTitle || titlingInFlightRef.current.has(convId)) return;

      titlingInFlightRef.current.add(convId);
      const language = profileRef.current?.language || 'Português';
      const isEn = language === 'English';

      let nextTitle = buildLocalFallbackTitle(convMessages, isEn);

      try {
        const res = await fetch('/api/title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: Boolean(options?.keepalive),
          body: JSON.stringify({
            messages: convMessages.slice(0, 6).map((m) => ({
              role: m.role,
              content: m.content
                .replace(/```html[\s\S]*?```/gi, '[HTML criado]')
                .replace(/```[\s\S]*?```/g, '[código]')
                .slice(0, 500),
            })),
            language,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { title?: string };
          if (data?.title && data.title.trim().length >= 2) {
            nextTitle = data.title.trim().slice(0, 64);
          }
        }
      } catch {
        // Fallback title already prepared so leaving the chat never leaves it untitled
      } finally {
        titlingInFlightRef.current.delete(convId);
      }

      untitledConvIdsRef.current.delete(convId);
      setConversations((prev) => {
        const updated = prev.map((c) => (c.id === convId ? { ...c, title: nextTitle } : c));
        saveLocalConvs(user.uid, updated);
        return updated;
      });

      if (emailVerifiedRef.current) {
        try {
          await updateConversationMeta(user.uid, convId, { title: nextTitle });
        } catch (err) {
          console.warn('Could not persist conversation title:', err);
        }
      }
    },
    []
  );

  // If the user leaves/hides the app while a conversation is still untitled, assign a topic title
  useEffect(() => {
    const flushTitleOnExit = () => {
      const convId = activeConvIdRef.current;
      const msgs = messagesRef.current;
      if (convId && msgs.length > 0) {
        void finalizeConversationTitle(convId, msgs, { keepalive: true });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushTitleOnExit();
      }
    };

    window.addEventListener('pagehide', flushTitleOnExit);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushTitleOnExit);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [finalizeConversationTitle]);

  // Test Firestore connectivity once on boot + opening orb animation
  useEffect(() => {
    void testFirestoreConnection();
    const timer = window.setTimeout(() => setSplashDone(true), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  // Apply theme & text size globally
  useEffect(() => {
    const theme = profile?.theme || 'Escuro';
    const isDark = theme === 'Escuro';
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#000000' : '#ffffff');
    }

    const fontMap = { Pequeno: '14px', Normal: '15px', Grande: '17px' };
    document.documentElement.style.fontSize = fontMap[profile?.fontSize || 'Normal'];
  }, [profile?.theme, profile?.fontSize]);

  // Keyboard shortcut Ctrl+Shift+, opens Configurações
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'Comma' && firebaseUser) {
        e.preventDefault();
        setActivePage('Configurações');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [firebaseUser]);

  // Gentle break reminder timer respecting quiet hours (22h–7h)
  useEffect(() => {
    if (!profile || profile.breakReminder === 'Desligado') return;
    const ms = profile.breakReminder === 'A cada 30 min' ? 30 * 60_000 : 60 * 60_000;
    const id = window.setInterval(() => {
      const hr = new Date().getHours();
      if (profile.features.quietHours && (hr >= 22 || hr < 7)) return;
      notify(
        profile.language === 'English'
          ? 'Time for a short break! Stretch and rest your eyes.'
          : 'Hora de uma pequena pausa! Descansa os olhos por um minuto.'
      );
    }, ms);
    return () => window.clearInterval(id);
  }, [profile?.breakReminder, profile?.features.quietHours, profile?.language, notify]);

  const loadWorkspaceData = useCallback(
    async (user: User, preferredName?: string) => {
      setLoadingWorkspace(true);
      try {
        if (!user.emailVerified) {
          setProfile(buildDefaultProfile(user, preferredName));
          setConversations(loadLocalConvs(user.uid));
          setProjects([]);
          setLibraryItems([]);
          return;
        }

        const [loadedProfile, loadedConvs, loadedProjects, loadedLib] = await Promise.all([
          ensureUserProfile(user, preferredName),
          fetchConversations(user.uid),
          fetchProjects(user.uid),
          fetchLibraryItems(user.uid),
        ]);

        // Auto-sync any pending local conversations created before e-mail verification
        const pendingLocal = loadLocalConvs(user.uid);
        const remoteIds = new Set(loadedConvs.map((c) => c.id));
        const unsynced = pendingLocal.filter((c) => !remoteIds.has(c.id));
        if (unsynced.length > 0) {
          const syncedConvs: Conversation[] = [];
          for (const localConv of unsynced) {
            try {
              const created = await createConversation(
                user.uid,
                localConv.title || 'Nova conversa',
                localConv.projectId || ''
              );
              const localMsgs = loadLocalMsgs(user.uid, localConv.id);
              for (const m of localMsgs) {
                await saveChatMessage(user.uid, created.id, {
                  id: m.id,
                  role: m.role,
                  content: m.content,
                  attachmentName: m.attachmentName,
                  model: m.model,
                });
              }
              await updateConversationMeta(user.uid, created.id, {
                title: localConv.title,
                messageCount: localMsgs.length,
                lastMessagePreview: localConv.lastMessagePreview || '',
              });
              removeLocalMsgs(user.uid, localConv.id);
              syncedConvs.push({
                ...created,
                title: localConv.title,
                pinned: Boolean(localConv.pinned),
                messageCount: localMsgs.length,
                lastMessagePreview: localConv.lastMessagePreview || '',
              });
            } catch {
              // Keep local copy if sync fails
            }
          }
          const merged = [...syncedConvs, ...loadedConvs];
          saveLocalConvs(user.uid, merged);
          setConversations(merged);
        } else {
          saveLocalConvs(user.uid, loadedConvs);
          setConversations(loadedConvs);
        }

        setProfile(loadedProfile);
        setProjects(loadedProjects);
        setLibraryItems(loadedLib);
      } catch (err) {
        if (isQuotaError(err)) {
          notify(
            'Limite diário gratuito da base de dados atingido. Tenta novamente amanhã.',
            'error'
          );
        } else {
          notify(
            'Não foi possível sincronizar todos os dados da nuvem neste momento.',
            'error'
          );
        }
        setProfile((prev) => prev || buildDefaultProfile(user, preferredName));
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [notify]
  );

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      if (user) {
        try {
          const cachedPhoto = localStorage.getItem(`${LOCAL_PHOTO_PREFIX}${user.uid}`);
          setLocalPhoto(cachedPhoto || '');
        } catch {
          setLocalPhoto('');
        }
        const prefName = pendingSignupNameRef.current;
        pendingSignupNameRef.current = undefined;
        void loadWorkspaceData(user, prefName);
      } else {
        setProfile(null);
        setLocalPhoto('');
        setConversations([]);
        setMessages([]);
        setProjects([]);
        setLibraryItems([]);
        setActiveConversationId(null);
        setActiveProjectId('');
        setActivePage('Conversa');
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadWorkspaceData]);

  const handleAuthComplete = (
    user: User,
    preferredName?: string,
    localPhotoDataUrl?: string
  ) => {
    pendingSignupNameRef.current = preferredName;
    if (localPhotoDataUrl) {
      try {
        localStorage.setItem(`${LOCAL_PHOTO_PREFIX}${user.uid}`, localPhotoDataUrl);
      } catch {
        // Storage quota exceeded
      }
      setLocalPhoto(localPhotoDataUrl);
    }
    setActivePage('Conversa');
  };

  const handleCheckVerification = async () => {
    if (!firebaseUser) return;
    try {
      await firebaseUser.reload();
      const updated = auth.currentUser;
      if (updated?.emailVerified) {
        setEmailVerified(true);
        notify('E-mail verificado! A sincronizar a tua conta...');
        await loadWorkspaceData(updated);
      } else {
        notify('Ainda não detetámos a verificação. Confirma o link enviado ao teu e-mail.');
      }
    } catch {
      notify('Não foi possível verificar agora. Tenta novamente.', 'error');
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    try {
      await sendEmailVerification(firebaseUser);
      notify('Novo e-mail de verificação enviado.');
    } catch {
      notify('Aguarda um momento antes de pedir novo e-mail.', 'error');
    }
  };

  const handleLogout = async () => {
    abortRef.current?.abort();
    setIsGenerating(false);
    await signOut(auth);
  };

  const handleNewChat = (projectId = '') => {
    if (activeConversationId && messages.length > 0) {
      void finalizeConversationTitle(activeConversationId, messages);
    }
    abortRef.current?.abort();
    setIsGenerating(false);
    setActiveConversationId(null);
    setActiveProjectId(projectId);
    setMessages([]);
    setDraftPrompt('');
    setActivePage('Conversa');
  };

  const handleOpenConversation = async (conv: Conversation) => {
    if (!firebaseUser) return;
    if (activeConversationId && activeConversationId !== conv.id && messages.length > 0) {
      void finalizeConversationTitle(activeConversationId, messages);
    }
    abortRef.current?.abort();
    setIsGenerating(false);
    setActiveConversationId(conv.id);
    setActiveProjectId(conv.projectId || '');
    setActivePage('Conversa');

    // Show account-cached messages instantly for fluid navigation
    const cached = loadLocalMsgs(firebaseUser.uid, conv.id);
    setMessages(cached);

    if (emailVerified) {
      try {
        const msgs = await fetchMessages(firebaseUser.uid, conv.id);
        setMessages(msgs);
        saveLocalMsgs(firebaseUser.uid, conv.id, msgs);
        if (msgs.length > 0 && looksLikeRawFirstMessageTitle(conv.title, msgs)) {
          untitledConvIdsRef.current.add(conv.id);
          void finalizeConversationTitle(conv.id, msgs);
        }
      } catch {
        if (cached.length === 0) {
          notify('Não foi possível carregar as mensagens desta conversa.', 'error');
        }
      }
    } else if (cached.length > 0 && looksLikeRawFirstMessageTitle(conv.title, cached)) {
      untitledConvIdsRef.current.add(conv.id);
      void finalizeConversationTitle(conv.id, cached);
    }
  };

  const runAICompletion = async (
    historyToSend: ChatMessage[],
    convId: string | null,
    attachment?: PendingAttachment | null
  ) => {
    const isEn = (profile?.language || 'Português') === 'English';
    const lastUserText =
      [...historyToSend].reverse().find((m) => m.role === 'user')?.content || '';
    const mediaIntent = attachment ? null : detectMediaIntent(lastUserText);
    const htmlIntent = !mediaIntent && detectHtmlIntent(lastUserText);

    const thinkingLabel =
      mediaIntent === 'video'
        ? isEn
          ? 'Generating video...'
          : 'A gerar vídeo...'
        : mediaIntent === 'image'
          ? isEn
            ? 'Generating image...'
            : 'A gerar imagem...'
          : htmlIntent
            ? isEn
              ? 'Building HTML page...'
              : 'A criar página HTML...'
            : isEn
              ? 'Thinking...'
              : 'A pensar...';

    const assistantMsgId = makeSafeId('msg');
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      ownerId: firebaseUser?.uid || 'local',
      role: 'assistant',
      content: '',
      attachmentName: '',
      model:
        mediaIntent === 'video'
          ? 'gemini-omni-1.2-flash'
          : mediaIntent === 'image'
            ? 'gemini-3.1-flash-lite-image'
            : 'gemini-3.5-flash-lite',
      streaming: true,
      thinkingLabel,
    };

    setMessages((prev) => [...prev, placeholder]);
    setIsGenerating(true);

    const controller = new AbortController();
    abortRef.current = controller;

    // Respond immediately when user asks to create video or photo
    if (mediaIntent === 'image' || mediaIntent === 'video') {
      const noticeText = isEn
        ? 'This feature is not available yet.'
        : 'Essa função ainda não está disponível.';
      const noticeMsg: ChatMessage = {
        id: assistantMsgId,
        ownerId: firebaseUser?.uid || 'local',
        role: 'assistant',
        content: noticeText,
        attachmentName: '',
        model: 'techai-notice',
        streaming: false,
      };
      setMessages((prev) => prev.map((m) => (m.id === assistantMsgId ? noticeMsg : m)));
      setIsGenerating(false);
      abortRef.current = null;

      if (firebaseUser && convId) {
        const updatedMsgs = [...historyToSend, noticeMsg];
        saveLocalMsgs(firebaseUser.uid, convId, updatedMsgs);
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c.id === convId
              ? { ...c, messageCount: updatedMsgs.length, lastMessagePreview: noticeText }
              : c
          );
          saveLocalConvs(firebaseUser.uid, updated);
          return updated;
        });
        if (emailVerified) {
          try {
            await saveChatMessage(firebaseUser.uid, convId, {
              id: assistantMsgId,
              role: 'assistant',
              content: noticeText,
              model: 'techai-notice',
            });
            await updateConversationMeta(firebaseUser.uid, convId, {
              messageCount: updatedMsgs.length,
              lastMessagePreview: noticeText,
            });
          } catch {
            // Local backup already stored
          }
        }
        void finalizeConversationTitle(convId, updatedMsgs);
      }
      return;
    }

    let fullText = '';
    let collectedSources: SourceCitation[] = [];
    let failedError = '';

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyToSend.map((m, idx) => ({
            role: m.role,
            content: m.content,
            attachment:
              idx === historyToSend.length - 1 && attachment
                ? {
                    name: attachment.name,
                    mimeType: attachment.mimeType,
                    data: attachment.data,
                    kind: attachment.kind,
                  }
                : undefined,
          })),
          settings: {
            responseStyle: profile?.responseStyle || 'Equilibrado',
            language: profile?.language || 'Português',
            aboutUser: profile?.aboutUser || '',
            preferredCodeLang: profile?.preferredCodeLang || 'JavaScript',
            webSearch: Boolean(profile?.features.webSearch),
            memory: Boolean(profile?.features.memory),
            userName: profile?.displayName || '',
          },
        }),
      });

      if (!response.ok) {
        let errMessage = 'Não foi possível contactar a IA.';
        try {
          const data = (await response.json()) as { error?: string };
          if (data?.error) errMessage = data.error;
        } catch {
          // Non-JSON error
        }
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error('Resposta vazia do servidor de IA.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let rafId: number | null = null;
      const flushStreamText = () => {
        rafId = null;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, content: fullText } : m))
        );
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const event = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              sources?: SourceCitation[];
              message?: string;
            };

            if (event.type === 'delta' && event.text) {
              fullText += event.text;
              if (rafId === null) {
                rafId = window.requestAnimationFrame(flushStreamText);
              }
            } else if (event.type === 'sources' && Array.isArray(event.sources)) {
              collectedSources = event.sources;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, sources: collectedSources } : m
                )
              );
            } else if (event.type === 'error' && event.message) {
              failedError = event.message;
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }

      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }

      if (failedError && !fullText) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: failedError, streaming: false, error: true }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: fullText || 'Não recebi texto para esta resposta.',
                  streaming: false,
                  sources: collectedSources.length ? collectedSources : undefined,
                }
              : m
          )
        );

        // Save assistant message locally per account AND to Firestore when verified
        const completedAssistantMsg: ChatMessage = {
          id: assistantMsgId,
          ownerId: firebaseUser?.uid || 'local',
          role: 'assistant',
          content: fullText || 'Não recebi texto para esta resposta.',
          attachmentName: '',
          model: 'gemini-3.5-flash-lite',
        };
        const updatedMsgs = [...historyToSend, completedAssistantMsg];
        const preview = (fullText || '').replace(/[#*`]/g, '').trim().slice(0, 180);
        const count = updatedMsgs.length;

        if (firebaseUser && convId && fullText) {
          saveLocalMsgs(firebaseUser.uid, convId, updatedMsgs);
          setConversations((prev) => {
            const updated = prev.map((c) =>
              c.id === convId ? { ...c, messageCount: count, lastMessagePreview: preview } : c
            );
            saveLocalConvs(firebaseUser.uid, updated);
            return updated;
          });
        }

        if (firebaseUser && emailVerified && convId && fullText) {
          try {
            await saveChatMessage(firebaseUser.uid, convId, {
              id: assistantMsgId,
              role: 'assistant',
              content: fullText,
              model: 'gemini-3.5-flash-lite',
            });
            await updateConversationMeta(firebaseUser.uid, convId, {
              messageCount: count,
              lastMessagePreview: preview,
            });
          } catch (syncErr) {
            console.warn('Could not save assistant message to Firestore:', syncErr);
          }
        }

        // Determine purpose-based conversation title in the background after reply
        if (convId && fullText) {
          void finalizeConversationTitle(convId, updatedMsgs);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, streaming: false } : m))
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Erro ao comunicar com a TechAI.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: msg, streaming: false, error: true }
              : m
          )
        );
      }
    } finally {
      abortRef.current = null;
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async (text: string, attachment?: PendingAttachment | null) => {
    if (!firebaseUser || isGenerating) return;
    setDraftPrompt('');

    const userMsgId = makeSafeId('msg');
    const userMessage: ChatMessage = {
      id: userMsgId,
      ownerId: firebaseUser.uid,
      role: 'user',
      content: text,
      attachmentName: attachment?.name || '',
      model: '',
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);

    let convId = activeConversationId;
    const initialTitle = profile?.language === 'English' ? 'New chat' : 'Nova conversa';

    if (emailVerified) {
      try {
        if (!convId) {
          const created = await createConversation(
            firebaseUser.uid,
            initialTitle,
            activeProjectId
          );
          convId = created.id;
          untitledConvIdsRef.current.add(convId);
          setActiveConversationId(convId);
          setConversations((prev) => {
            const updated = [created, ...prev];
            saveLocalConvs(firebaseUser.uid, updated);
            return updated;
          });
        }

        saveLocalMsgs(firebaseUser.uid, convId, nextHistory);
        await saveChatMessage(firebaseUser.uid, convId, {
          id: userMsgId,
          role: 'user',
          content: text,
          attachmentName: attachment?.name || '',
        });
      } catch (err) {
        if (isQuotaError(err)) {
          notify('Limite diário gratuito da base de dados atingido.', 'error');
        }
      }
    } else {
      // Save locally per-account until the user verifies their e-mail, then auto-sync
      if (!convId) {
        convId = makeSafeId('conv');
        const localConv: Conversation = {
          id: convId,
          ownerId: firebaseUser.uid,
          title: initialTitle,
          pinned: false,
          projectId: activeProjectId,
          messageCount: nextHistory.length,
          lastMessagePreview: text.slice(0, 180),
        };
        untitledConvIdsRef.current.add(convId);
        setActiveConversationId(convId);
        setConversations((prev) => {
          const updated = [localConv, ...prev];
          saveLocalConvs(firebaseUser.uid, updated);
          return updated;
        });
      }
      saveLocalMsgs(firebaseUser.uid, convId, nextHistory);
    }

    await runAICompletion(nextHistory, convId, attachment);
  };

  const handleRegenerate = async () => {
    if (isGenerating || messages.length === 0) return;
    const lastUserIdx = [...messages].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const truncated = messages.slice(0, lastUserIdx + 1);
    setMessages(truncated);
    await runAICompletion(truncated, activeConversationId);
  };

  const handleStopGenerating = () => {
    abortRef.current?.abort();
  };

  const handleUpdateProfile = async (patch: Partial<UserProfile>) => {
    if (!profile || !firebaseUser) return;
    const updated: UserProfile = {
      ...profile,
      ...patch,
      features: patch.features ? { ...patch.features } : profile.features,
    };
    setProfile(updated);

    if (!emailVerified) return;
    try {
      await updateUserProfile(firebaseUser.uid, patch);
      if (patch.displayName || patch.aboutUser !== undefined) {
        notify('Alterações guardadas.');
      }
    } catch {
      notify('Não foi possível guardar na nuvem agora.', 'error');
    }
  };

  const handleTogglePin = async (conv: Conversation) => {
    if (!firebaseUser) return;
    const nextPinned = !conv.pinned;
    setConversations((prev) => {
      const updated = prev.map((c) => (c.id === conv.id ? { ...c, pinned: nextPinned } : c));
      saveLocalConvs(firebaseUser.uid, updated);
      return updated;
    });
    if (!emailVerified) return;
    try {
      await updateConversationMeta(firebaseUser.uid, conv.id, { pinned: nextPinned });
    } catch {
      setConversations((prev) => {
        const reverted = prev.map((c) => (c.id === conv.id ? { ...c, pinned: conv.pinned } : c));
        saveLocalConvs(firebaseUser.uid, reverted);
        return reverted;
      });
      notify('Erro ao atualizar conversa fixada.', 'error');
    }
  };

  const handleDeleteConversation = async (conv: Conversation) => {
    if (!firebaseUser) return;
    setConversations((prev) => {
      const updated = prev.filter((c) => c.id !== conv.id);
      saveLocalConvs(firebaseUser.uid, updated);
      return updated;
    });
    removeLocalMsgs(firebaseUser.uid, conv.id);
    if (activeConversationId === conv.id) {
      setActiveConversationId(null);
      setMessages([]);
    }
    if (!emailVerified) return;
    try {
      await deleteConversation(firebaseUser.uid, conv.id);
      notify('Conversa removida.');
    } catch {
      notify('Erro ao remover conversa.', 'error');
    }
  };

  const handleCreateProject = async (name: string, description: string) => {
    if (!firebaseUser) return;
    if (!emailVerified) {
      notify('Verifica o teu e-mail para guardar projetos na nuvem.', 'error');
      return;
    }
    try {
      const created = await createProject(firebaseUser.uid, name, description);
      setProjects((prev) => [created, ...prev]);
      notify('Projeto criado.');
    } catch {
      notify('Não foi possível criar o projeto.', 'error');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!firebaseUser) return;
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (!emailVerified) return;
    try {
      await deleteProject(firebaseUser.uid, projectId);
      notify('Projeto eliminado.');
    } catch {
      notify('Não foi possível eliminar o projeto.', 'error');
    }
  };

  const handleSaveToLibrary = async (
    title: string,
    content: string,
    category: LibraryCategory
  ) => {
    if (!firebaseUser) return;
    if (!emailVerified) {
      notify('Verifica o teu e-mail para guardar na biblioteca.', 'error');
      return;
    }
    try {
      const saved = await createLibraryItem(firebaseUser.uid, {
        title,
        content,
        category,
        conversationId: activeConversationId || '',
      });
      setLibraryItems((prev) => [saved, ...prev]);
      notify('Guardado na tua biblioteca.');
    } catch {
      notify('Não foi possível guardar na biblioteca.', 'error');
    }
  };

  const handleDeleteLibraryItem = async (id: string) => {
    if (!firebaseUser) return;
    setLibraryItems((prev) => prev.filter((i) => i.id !== id));
    if (!emailVerified) return;
    try {
      await deleteLibraryItem(firebaseUser.uid, id);
    } catch {
      notify('Não foi possível remover o item.', 'error');
    }
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      conversations,
      projects,
      library: libraryItems,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `techai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Cópia dos teus dados exportada.');
  };

  const handleClearHistory = async () => {
    if (!firebaseUser) return;
    setConversations([]);
    setMessages([]);
    setActiveConversationId(null);
    if (!emailVerified) return;
    try {
      await clearAllUserConversations(firebaseUser.uid);
      notify('Histórico de conversas apagado.');
    } catch {
      notify('Erro ao apagar histórico.', 'error');
    }
  };

  const handleResetPassword = async () => {
    if (!firebaseUser?.email) return;
    try {
      await sendPasswordResetEmail(auth, firebaseUser.email);
      notify('Enviámos um e-mail para alterares a palavra-passe.');
    } catch {
      notify('Não foi possível enviar o e-mail agora.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (!firebaseUser) return;
    try {
      if (emailVerified) {
        await clearAllUserConversations(firebaseUser.uid);
        await deleteDoc(doc(db, 'users', firebaseUser.uid));
      }
      await deleteUser(firebaseUser);
      notify('Conta eliminada.');
    } catch {
      notify(
        'Por segurança, termina sessão e volta a entrar antes de eliminar a conta.',
        'error'
      );
    }
  };

  // Opening orb splash screen (pure black + animated breathing orb + animated TechAI text)
  if (!authReady || !splashDone) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-black select-none">
        <div className="techai-orb techai-orb-breathe w-20 h-20" aria-hidden="true" />
        <span className="techai-splash-word font-display text-2xl font-semibold text-white tracking-wide">
          TechAI
        </span>
      </div>
    );
  }

  // Unauthenticated → Dedicated TechAI Login / Sign-up screen
  if (!firebaseUser) {
    return <AuthView onAuthComplete={handleAuthComplete} />;
  }

  const activeProfile = profile || buildDefaultProfile(firebaseUser);
  const avatarUrl = activeProfile.photoURL || localPhoto || undefined;
  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;
  const activeProject = projects.find((p) => p.id === activeProjectId) || null;
  const isSettingsPage =
    activePage === 'Configurações' ||
    activePage === 'Conta' ||
    activePage === 'Aparência' ||
    activePage === 'A tua TechAI' ||
    activePage === 'Recursos' ||
    activePage === 'Notificações' ||
    activePage === 'Privacidade' ||
    activePage === 'Bem-estar' ||
    activePage === 'PluginsConfig' ||
    activePage === 'CodeConfig';

  const headerTitle =
    activePage === 'Conversa'
      ? activeConversation?.title || 'TechAI'
      : activePage === 'PluginsConfig'
        ? 'Plugins'
        : activePage === 'CodeConfig'
          ? 'Code'
          : activePage;

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[#ffffff] dark:bg-[#000000] text-[#000000] dark:text-[#ffffff]">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activePage={activePage}
        activeConversationId={activeConversationId}
        conversations={conversations}
        userName={activeProfile.displayName}
        userEmail={activeProfile.email}
        userPhoto={avatarUrl}
        language={activeProfile.language}
        onNavigate={(page) => {
          if (activePage === 'Conversa' && page !== 'Conversa' && activeConversationId && messages.length > 0) {
            void finalizeConversationTitle(activeConversationId, messages);
          }
          setActivePage(page);
        }}
        onNewChat={() => handleNewChat('')}
        onOpenConversation={(conv) => void handleOpenConversation(conv)}
        onTogglePin={(conv) => void handleTogglePin(conv)}
        onDeleteConversation={(conv) => void handleDeleteConversation(conv)}
        onLogout={() => void handleLogout()}
      />

      <main className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Compact Top Header */}
        <header className="shrink-0 h-14 px-3 sm:px-5 border-b border-neutral-200 dark:border-white/[0.08] flex items-center justify-between gap-3 bg-[#ffffff]/90 dark:bg-[#000000]/90 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
              className="md:hidden min-w-[40px] min-h-[40px] -ml-1 flex items-center justify-center rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="font-display text-sm sm:text-[15px] font-semibold truncate">
              {headerTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activePage === 'Conversa' && activeConversation && (
              <button
                type="button"
                onClick={() => void handleTogglePin(activeConversation)}
                aria-label={activeConversation.pinned ? 'Desafixar conversa' : 'Fixar conversa'}
                className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${
                  activeConversation.pinned
                    ? 'text-black dark:text-white bg-black/10 dark:bg-white/15'
                    : 'text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-white/10'
                }`}
              >
                <Pin className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleNewChat('')}
              aria-label={activeProfile.language === 'English' ? 'New chat' : 'Nova conversa'}
              className="min-h-[38px] px-3.5 rounded-full bg-white text-black border border-neutral-200 dark:border-white/20 hover:bg-neutral-100 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{activeProfile.language === 'English' ? 'New chat' : 'Nova conversa'}</span>
            </button>
          </div>
        </header>

        {/* Email verification notice for newly created email/password accounts */}
        {!emailVerified && (
          <div className="shrink-0 px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
            <span className="inline-flex items-center gap-2">
              <MailCheck className="w-4 h-4 shrink-0" />
              Confirma o teu e-mail para ativar a sincronização na nuvem.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="font-medium underline underline-offset-2"
              >
                Reenviar link
              </button>
              <button
                type="button"
                onClick={() => void handleCheckVerification()}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
              >
                <RefreshCw className="w-3 h-3" />
                Já verifiquei
              </button>
            </div>
          </div>
        )}

        {/* Active Page Viewport */}
        {loadingWorkspace && !profile ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-black dark:text-white" />
          </div>
        ) : activePage === 'Conversa' ? (
          <ChatView
            messages={messages}
            userName={activeProfile.displayName}
            language={activeProfile.language}
            codeHighlight={activeProfile.features.codeHighlight}
            voiceEnabled={activeProfile.features.voice}
            webSearchEnabled={activeProfile.features.webSearch}
            isGenerating={isGenerating}
            activeProject={activeProject}
            draftPrompt={draftPrompt}
            onDraftChange={setDraftPrompt}
            onSend={(text, att) => void handleSendMessage(text, att)}
            onStop={handleStopGenerating}
            onRegenerate={() => void handleRegenerate()}
            onSaveToLibrary={(t, c, cat) => void handleSaveToLibrary(t, c, cat)}
            onToggleWebSearch={() =>
              void handleUpdateProfile({
                features: {
                  ...activeProfile.features,
                  webSearch: !activeProfile.features.webSearch,
                },
              })
            }
            onNotify={(m) => notify(m)}
          />
        ) : (
          <div className="flex-1 overflow-y-auto techai-scroll">
            {activePage === 'Procurar' && (
              <SearchView
                conversations={conversations}
                language={activeProfile.language}
                onOpen={(conv) => void handleOpenConversation(conv)}
                onTogglePin={(conv) => void handleTogglePin(conv)}
                onDelete={(conv) => void handleDeleteConversation(conv)}
                onNewChat={() => handleNewChat('')}
              />
            )}
            {activePage === 'Projetos' && (
              <ProjectsView
                projects={projects}
                conversations={conversations}
                language={activeProfile.language}
                onCreateProject={(n, d) => void handleCreateProject(n, d)}
                onDeleteProject={(id) => void handleDeleteProject(id)}
                onStartProjectChat={(p) => handleNewChat(p.id)}
              />
            )}
            {activePage === 'Biblioteca' && (
              <LibraryView
                items={libraryItems}
                language={activeProfile.language}
                onDelete={(id) => void handleDeleteLibraryItem(id)}
                onCreateManual={(t, c, cat) => void handleSaveToLibrary(t, c, cat)}
              />
            )}
            {activePage === 'Code' && (
              <CodeView
                preferredLang={activeProfile.preferredCodeLang}
                language={activeProfile.language}
                onChangeLang={(lang: CodeLangOption) =>
                  void handleUpdateProfile({ preferredCodeLang: lang })
                }
                onUsePrompt={(prompt) => {
                  handleNewChat('');
                  setDraftPrompt(prompt);
                }}
              />
            )}
            {activePage === 'Explorar' && (
              <ExploreView
                language={activeProfile.language}
                onUsePrompt={(prompt) => {
                  handleNewChat('');
                  setDraftPrompt(prompt);
                }}
              />
            )}
            {activePage === 'Plugins' && (
              <PluginsView language={activeProfile.language} onNotify={(m) => notify(m)} />
            )}
            {activePage === 'Sobre nós' && <AboutView />}
            {activePage === 'Apps e extensões' && <AppsView language={activeProfile.language} />}
            {isSettingsPage && (
              <SettingsView
                page={activePage}
                profile={activeProfile}
                onNavigate={(p) => setActivePage(p)}
                onUpdateProfile={handleUpdateProfile}
                onResetPassword={handleResetPassword}
                onExportData={handleExportData}
                onClearHistory={handleClearHistory}
                onDeleteAccount={handleDeleteAccount}
                onLogout={() => void handleLogout()}
              />
            )}
          </div>
        )}
      </main>

      {/* Lightweight Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg text-xs font-medium flex items-center gap-2 ${
            toast.tone === 'error'
              ? 'bg-red-950 text-red-100 border-red-500/40'
              : 'bg-[#000000] text-white border-white/15'
          }`}
        >
          {toast.tone === 'error' && <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TechAIApp />
    </ErrorBoundary>
  );
}
