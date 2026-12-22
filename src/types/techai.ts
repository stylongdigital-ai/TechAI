import type { Timestamp } from 'firebase/firestore';

export type ThemeOption = 'Escuro' | 'Claro';
export type FontSizeOption = 'Pequeno' | 'Normal' | 'Grande';
export type ResponseStyleOption = 'Equilibrado' | 'Curto' | 'Detalhado' | 'Formal';
export type LanguageOption = 'Português' | 'English';
export type CodeLangOption = 'Python' | 'JavaScript' | 'TypeScript' | 'C#' | 'HTML';
export type BreakReminderOption = 'Desligado' | 'A cada 30 min' | 'A cada hora';
export type LibraryCategory = 'Documento' | 'Código' | 'Anúncio' | 'Plano' | 'Nota';

export interface UserFeatures {
  webSearch: boolean;
  createFiles: boolean;
  memory: boolean;
  voice: boolean;
  codeHighlight: boolean;
  quietHours: boolean;
  notifReady: boolean;
  notifNews: boolean;
  notifEmail: boolean;
  improveAI: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  theme: ThemeOption;
  fontSize: FontSizeOption;
  responseStyle: ResponseStyleOption;
  language: LanguageOption;
  aboutUser: string;
  preferredCodeLang: CodeLangOption;
  breakReminder: BreakReminderOption;
  features: UserFeatures;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  pinned: boolean;
  projectId: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface GeneratedMedia {
  kind: 'image' | 'video';
  url: string;
  mimeType: string;
  prompt: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName: string;
  model: string;
  createdAt?: Timestamp | null;
  // Client-only metadata for live streaming, citations, and generated media
  streaming?: boolean;
  thinkingLabel?: string;
  sources?: SourceCitation[];
  generatedMedia?: GeneratedMedia;
  error?: boolean;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LibraryItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  category: LibraryCategory;
  conversationId: string;
  createdAt?: Timestamp | null;
}

export type AppPage =
  | 'Conversa'
  | 'Procurar'
  | 'Projetos'
  | 'Biblioteca'
  | 'Code'
  | 'Explorar'
  | 'Plugins'
  | 'Configurações'
  | 'Conta'
  | 'Aparência'
  | 'A tua TechAI'
  | 'Recursos'
  | 'Notificações'
  | 'Privacidade'
  | 'Bem-estar'
  | 'PluginsConfig'
  | 'CodeConfig'
  | 'Sobre nós'
  | 'Apps e extensões';

export interface PendingAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 for binary media/docs, raw text for text/code
  kind: 'image' | 'video' | 'audio' | 'document' | 'text';
  previewUrl?: string;
  size: number;
}

export const DEFAULT_FEATURES: UserFeatures = {
  webSearch: true,
  createFiles: true,
  memory: true,
  voice: true,
  codeHighlight: true,
  quietHours: false,
  notifReady: true,
  notifNews: true,
  notifEmail: false,
  improveAI: true,
};

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
