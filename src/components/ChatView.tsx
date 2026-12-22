import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  ArrowUp,
  AudioLines,
  BookmarkPlus,
  BookOpen,
  Camera,
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Mic,
  MicOff,
  PenLine,
  Plus,
  RotateCcw,
  Square,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  LanguageOption,
  PendingAttachment,
  Project,
} from '../types/techai';
import { MarkdownMessage } from './MarkdownMessage';
import { TECHAI_LOGO_SRC } from './BrandLogo';
import { CameraSheet } from './CameraSheet';
import { HtmlPreviewModal } from './HtmlPreviewModal';

const DAILY_PHRASES_PT = [
  'o que vamos criar hoje?',
  'que ideia queres tirar do papel?',
  'por onde começamos?',
  'o que queres aprender hoje?',
  'que curiosidade vamos explorar hoje?',
  'em que posso dar uma mão?',
  'qual é o plano para hoje?',
  'tens uma pergunta? Manda.',
  'vamos transformar uma ideia em algo real?',
  'o que está na tua cabeça?',
  'pronto para avançar mais um passo?',
  'que desafio resolvemos hoje?',
  'vamos escrever algo marcante?',
  'o que te faria ganhar tempo hoje?',
];

const DAILY_PHRASES_EN = [
  'what are we building today?',
  'which idea should we bring to life?',
  'where should we start?',
  'what do you want to learn today?',
  'what are you curious about today?',
  'how can I lend a hand?',
  'what is the plan for today?',
  'got a question? Go ahead.',
];

interface ChatViewProps {
  messages: ChatMessage[];
  userName: string;
  language: LanguageOption;
  codeHighlight: boolean;
  voiceEnabled: boolean;
  webSearchEnabled: boolean;
  isGenerating: boolean;
  activeProject?: Project | null;
  draftPrompt: string;
  onDraftChange: (value: string) => void;
  onSend: (text: string, attachment?: PendingAttachment | null) => void;
  onStop: () => void;
  onRegenerate: () => void;
  onSaveToLibrary: (title: string, content: string, category: 'Documento' | 'Código' | 'Anúncio' | 'Plano' | 'Nota') => void;
  onToggleWebSearch: () => void;
  onNotify: (msg: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function ChatView({
  messages,
  userName,
  language,
  codeHighlight,
  voiceEnabled,
  webSearchEnabled,
  isGenerating,
  activeProject,
  draftPrompt,
  onDraftChange,
  onSend,
  onStop,
  onRegenerate,
  onSaveToLibrary,
  onToggleWebSearch,
  onNotify,
}: ChatViewProps) {
  const isEn = language === 'English';
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<{ code: string; filename: string } | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachMenuWrapRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastScrolledHtmlIdRef = useRef<string | null>(null);
  const prevGeneratingRef = useRef<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const isHtmlMessage = (msg: ChatMessage) =>
    Boolean(
      msg.role === 'assistant' &&
        (msg.thinkingLabel?.toLowerCase().includes('html') ||
          /```html|<!doctype html|<html/i.test(msg.content))
    );

  // Smart scrolling: scroll to START of HTML replies on create/write/finish; bottom for short replies
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    const justFinished = prevGeneratingRef.current && !isGenerating;
    prevGeneratingRef.current = isGenerating;

    if (!lastMsg) return;

    if (lastMsg.role === 'user') {
      lastScrolledHtmlIdRef.current = null;
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (isHtmlMessage(lastMsg)) {
      const el = messageRefs.current[lastMsg.id];
      if (el && (lastScrolledHtmlIdRef.current !== lastMsg.id || justFinished)) {
        lastScrolledHtmlIdRef.current = lastMsg.id;
        el.scrollIntoView({ behavior: justFinished ? 'smooth' : 'auto', block: 'start' });
      }
      return;
    }

    if (!isGenerating || justFinished) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (lastMsg.content.length < 600) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages, isGenerating]);

  const handleSaveSnippet = useCallback(
    (code: string, lang: string) => {
      onSaveToLibrary(`Código ${lang}`, `\`\`\`${lang}\n${code}\n\`\`\``, 'Código');
    },
    [onSaveToLibrary]
  );

  const handlePreviewHtml = useCallback((code: string, filename: string) => {
    setPreviewHtml({ code, filename });
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draftPrompt]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!attachMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        attachMenuWrapRef.current &&
        !attachMenuWrapRef.current.contains(e.target as Node)
      ) {
        setAttachMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent | globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setAttachMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [attachMenuOpen]);

  const { greeting, dailyPhrase, suggestions } = useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
    const greet = isEn
      ? hour < 12
        ? 'Good morning'
        : hour < 18
          ? 'Good afternoon'
          : 'Good evening'
      : hour < 12
        ? 'Bom dia'
        : hour < 18
          ? 'Boa tarde'
          : 'Boa noite';
    const phrases = isEn ? DAILY_PHRASES_EN : DAILY_PHRASES_PT;
    const cards = isEn
      ? [
          { icon: Lightbulb, label: 'Explore an idea', prompt: 'Help me explore and shape a creative idea or everyday project.' },
          { icon: BookOpen, label: 'Explain a topic', prompt: 'Explain a complex topic in simple terms with everyday examples.' },
          { icon: PenLine, label: 'Write or edit text', prompt: 'Help me write or improve a text so it sounds clear and natural.' },
          { icon: Code2, label: 'Help with code', prompt: 'Help me structure and debug a clean function in my preferred language.' },
        ]
      : [
          { icon: Lightbulb, label: 'Explorar uma ideia', prompt: 'Ajuda-me a explorar e organizar uma ideia criativa ou projeto do dia a dia.' },
          { icon: BookOpen, label: 'Explicar uma matéria', prompt: 'Explica-me um tema complexo de forma simples, com exemplos do dia a dia.' },
          { icon: PenLine, label: 'Escrever ou melhorar texto', prompt: 'Ajuda-me a escrever ou melhorar um texto para ficar claro e natural.' },
          { icon: Code2, label: 'Ajudar com código', prompt: 'Ajuda-me a escrever e organizar uma função limpa e bem comentada.' },
        ];
    return {
      greeting: greet,
      dailyPhrase: phrases[Math.abs(day) % phrases.length],
      suggestions: cards,
    };
  }, [isEn]);

  const firstName = userName ? userName.split(' ')[0] : '';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;

    const maxBytes = 12 * 1024 * 1024;
    if (file.size > maxBytes) {
      onNotify(isEn ? 'Choose a file smaller than 12 MB.' : 'Escolhe um ficheiro com menos de 12 MB.');
      return;
    }

    const mime = file.type || '';
    const lowerName = file.name.toLowerCase();
    const isTextLike =
      mime.startsWith('text/') ||
      /\.(txt|md|csv|json|js|ts|tsx|jsx|py|html|css|cs|xml|yaml|yml|sql|log)$/i.test(lowerName);
    const isAudioLike =
      mime.startsWith('audio/') ||
      /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(lowerName);
    const isVideoLike =
      mime.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(lowerName);
    const isImageLike = mime.startsWith('image/');
    const isPdf = mime === 'application/pdf' || lowerName.endsWith('.pdf');

    const readAsDataUrl = (kind: PendingAttachment['kind'], fallbackMime: string) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const base64 = reader.result.split(',')[1] || '';
          setAttachment({
            name: file.name,
            mimeType: mime || fallbackMime,
            data: base64,
            kind,
            previewUrl: kind === 'image' ? reader.result : undefined,
            size: file.size,
          });
        }
      };
      reader.readAsDataURL(file);
    };

    if (isImageLike) {
      readAsDataUrl('image', 'image/jpeg');
    } else if (isVideoLike) {
      readAsDataUrl('video', 'video/mp4');
    } else if (isAudioLike) {
      readAsDataUrl('audio', 'audio/mpeg');
    } else if (isPdf) {
      readAsDataUrl('document', 'application/pdf');
    } else if (isTextLike) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachment({
            name: file.name,
            mimeType: mime || 'text/plain',
            data: reader.result.slice(0, 15000),
            kind: 'text',
            size: file.size,
          });
        }
      };
      reader.readAsText(file);
    } else {
      // Other binary documents (e.g. .docx, .doc, .xlsx, .pptx)
      readAsDataUrl('document', 'application/octet-stream');
    }
  };

  const handleTriggerSend = () => {
    if (isGenerating) return;
    const trimmed = draftPrompt.trim();
    if (!trimmed && !attachment) return;
    onSend(trimmed || (attachment ? `Analisa este ficheiro: ${attachment.name}` : ''), attachment);
    setAttachment(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleTriggerSend();
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onNotify(
        isEn
          ? 'Speech synthesis is not supported in this browser.'
          : 'A leitura por voz não é suportada neste navegador.'
      );
      return;
    }

    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleaned = text.replace(/```[\s\S]*?```/g, ' bloco de código ').replace(/[*_#`>]/g, '');
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = isEn ? 'en-US' : 'pt-PT';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleToggleMic = () => {
    if (!voiceEnabled) {
      onNotify(
        isEn
          ? 'Enable Voice in Settings > Features.'
          : 'Ativa a opção Voz em Configurações > Recursos.'
      );
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      onNotify(
        isEn
          ? 'Voice dictation is not available in this browser.'
          : 'O ditado por voz não está disponível neste navegador.'
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = isEn ? 'en-US' : 'pt-PT';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        onDraftChange(draftPrompt ? `${draftPrompt} ${transcript}` : transcript);
      }
    };
    rec.onerror = () => {
      setListening(false);
      onNotify(
        isEn ? 'Could not capture audio.' : 'Não foi possível captar áudio. Verifica o microfone.'
      );
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Scrollable Message Viewport */}
      <div className="flex-1 overflow-y-auto techai-scroll px-4 sm:px-6">
        <div className="max-w-3xl mx-auto w-full py-6 sm:py-8">
          {activeProject && (
            <div className="mb-4 text-xs text-neutral-500 dark:text-neutral-400">
              {isEn ? 'Project' : 'Projeto'}:{' '}
              <span className="font-medium text-[#000000] dark:text-white">
                {activeProject.name}
              </span>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center pt-6 sm:pt-14 pb-8">
              <div className="techai-orb techai-orb-breathe w-16 h-16 sm:w-20 sm:h-20 mb-8" />
              <h1 className="font-display text-2xl sm:text-[32px] font-semibold tracking-tight leading-[1.22] max-w-xl [text-wrap:balance] mb-9">
                {greeting}
                {firstName ? `, ${firstName}` : ''}: {dailyPhrase}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl text-left">
                {suggestions.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => {
                        onDraftChange(card.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="group min-h-[60px] p-4 rounded-2xl border border-neutral-200 dark:border-white/[0.09] bg-white dark:bg-[#0d0d0d] hover:border-black dark:hover:border-white transition-all flex items-center gap-3.5 text-left"
                    >
                      <span className="w-9 h-9 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] text-black dark:text-white flex items-center justify-center shrink-0">
                        <Icon className="w-[18px] h-[18px]" />
                      </span>
                      <span className="text-sm font-medium text-[#000000] dark:text-[#ffffff] leading-snug">
                        {card.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastAssistant = !isUser && idx === messages.length - 1;

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex flex-col items-end gap-1.5">
                      {msg.attachmentName && (
                        <div className="inline-flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 px-1">
                          <FileText className="w-3.5 h-3.5" />
                          <span>{msg.attachmentName}</span>
                        </div>
                      )}
                      <div className="max-w-[85%] sm:max-w-[78%] px-4 py-2.5 rounded-2xl rounded-br-md bg-[#000000] dark:bg-[#1c1c1c] text-white text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    ref={(el) => {
                      messageRefs.current[msg.id] = el;
                    }}
                    className="flex items-start gap-3 scroll-mt-4"
                  >
                    <img
                      src={TECHAI_LOGO_SRC}
                      alt="TechAI"
                      className="mt-0.5 w-7 h-7 object-contain shrink-0 mix-blend-multiply dark:invert dark:mix-blend-screen"
                    />

                    <div className="flex-1 min-w-0">
                      {msg.error ? (
                        <div className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
                          {msg.content}
                        </div>
                      ) : msg.streaming && !msg.content && !msg.generatedMedia ? (
                        <div
                          role="status"
                          className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border border-neutral-200 dark:border-white/15 bg-neutral-100 dark:bg-[#141414] text-xs font-medium text-neutral-800 dark:text-white/90 w-fit max-w-full"
                        >
                          <span className="inline-flex items-center gap-1" aria-hidden="true">
                            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-bounce [animation-delay:-0.2s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-bounce [animation-delay:-0.1s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-bounce" />
                          </span>
                          <span>
                            {msg.thinkingLabel || (isEn ? 'Thinking...' : 'A pensar...')}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[15px] text-[#000000] dark:text-[#f5f5f5] space-y-3">
                          {msg.generatedMedia?.kind === 'image' && (
                            <div className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-white/15 bg-neutral-950 max-w-md">
                              <img
                                src={msg.generatedMedia.url}
                                alt={msg.generatedMedia.prompt}
                                className="w-full h-auto block"
                              />
                              <a
                                href={msg.generatedMedia.url}
                                download="techai-imagem.png"
                                aria-label={isEn ? 'Download image' : 'Baixar imagem'}
                                title={isEn ? 'Download image' : 'Baixar imagem'}
                                className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/75 text-white border border-white/20 flex items-center justify-center hover:bg-black transition-colors"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            </div>
                          )}

                          {msg.generatedMedia?.kind === 'video' && (
                            <div className="relative rounded-2xl overflow-hidden border border-neutral-200 dark:border-white/15 bg-black max-w-lg">
                              <video
                                src={msg.generatedMedia.url}
                                controls
                                playsInline
                                className="w-full h-auto block"
                              />
                              <a
                                href={msg.generatedMedia.url}
                                download="techai-video.mp4"
                                aria-label={isEn ? 'Download video' : 'Baixar vídeo'}
                                title={isEn ? 'Download video' : 'Baixar vídeo'}
                                className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/75 text-white border border-white/20 flex items-center justify-center hover:bg-black transition-colors"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            </div>
                          )}

                          {msg.content && (
                            <MarkdownMessage
                              content={msg.content}
                              codeHighlight={codeHighlight}
                              sources={msg.sources}
                              onSaveSnippet={handleSaveSnippet}
                              onPreviewHtml={handlePreviewHtml}
                            />
                          )}
                          {msg.streaming && (
                            <span
                              className="inline-block w-2 h-4 ml-1 align-middle bg-black dark:bg-white animate-pulse rounded-xs"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      )}

                      {!msg.streaming && (msg.content || msg.generatedMedia) && !msg.error && (
                        <div className="mt-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.content)}
                            aria-label={isEn ? 'Copy response' : 'Copiar resposta'}
                            title={isEn ? 'Copy' : 'Copiar'}
                            className="min-w-[38px] min-h-[38px] rounded-xl text-neutral-700 dark:text-white/90 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-[18px] h-[18px]" />
                            ) : (
                              <Copy className="w-[18px] h-[18px]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSaveToLibrary(
                                msg.content.replace(/[#*`]/g, '').trim().slice(0, 56) || 'Nota TechAI',
                                msg.content,
                                'Nota'
                              )
                            }
                            aria-label={isEn ? 'Save to library' : 'Guardar na biblioteca'}
                            title={isEn ? 'Save' : 'Guardar'}
                            className="min-w-[38px] min-h-[38px] rounded-xl text-neutral-700 dark:text-white/90 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors"
                          >
                            <BookmarkPlus className="w-[18px] h-[18px]" />
                          </button>
                          {voiceEnabled && msg.content && (
                            <button
                              type="button"
                              onClick={() => handleSpeak(msg.id, msg.content)}
                              aria-label={
                                speakingId === msg.id
                                  ? isEn
                                    ? 'Stop reading'
                                    : 'Parar leitura'
                                  : isEn
                                    ? 'Listen'
                                    : 'Ouvir'
                              }
                              title={
                                speakingId === msg.id
                                  ? isEn
                                    ? 'Stop'
                                    : 'Parar'
                                  : isEn
                                    ? 'Listen'
                                    : 'Ouvir'
                              }
                              className={`min-w-[38px] min-h-[38px] rounded-xl inline-flex items-center justify-center transition-colors ${
                                speakingId === msg.id
                                  ? 'bg-black/10 text-black dark:bg-white/15 dark:text-white'
                                  : 'text-neutral-700 dark:text-white/90 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10'
                              }`}
                            >
                              <Volume2 className="w-[18px] h-[18px]" />
                            </button>
                          )}
                          {isLastAssistant && !isGenerating && (
                            <button
                              type="button"
                              onClick={onRegenerate}
                              aria-label={isEn ? 'Regenerate response' : 'Refazer resposta'}
                              title={isEn ? 'Retry' : 'Refazer'}
                              className="min-w-[38px] min-h-[38px] rounded-xl text-neutral-700 dark:text-white/90 hover:text-black dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors"
                            >
                              <RotateCcw className="w-[18px] h-[18px]" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </div>
          )}
        </div>
      </div>

      {/* Composer Bar */}
      <div className="shrink-0 px-3 sm:px-6 pb-3 sm:pb-5 pt-2 bg-gradient-to-t from-[#ffffff] via-[#ffffff] to-transparent dark:from-[#000000] dark:via-[#000000]">
        <div className="max-w-3xl mx-auto">
          {attachment && (
            <div className="mb-2 inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#121212] text-xs">
              {attachment.previewUrl ? (
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  className="w-8 h-8 rounded-md object-cover border border-black/10 dark:border-white/10"
                />
              ) : attachment.kind === 'video' ? (
                <Video className="w-4 h-4 text-black dark:text-white shrink-0" />
              ) : (
                <FileText className="w-4 h-4 text-black dark:text-white shrink-0" />
              )}
              <span className="max-w-[200px] truncate">{attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label={isEn ? 'Remove attachment' : 'Remover ficheiro'}
                className="p-0.5 rounded hover:bg-neutral-200 dark:hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="rounded-[24px] border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] shadow-sm px-2.5 py-2 flex items-end gap-1.5 focus-within:border-black dark:focus-within:border-white transition-colors">
            {/* + Attachment Button & Floating Menu */}
            <div ref={attachMenuWrapRef} className="relative shrink-0">
              {attachMenuOpen && (
                <div
                  role="menu"
                  aria-label={isEn ? 'Add attachment' : 'Adicionar'}
                  className="absolute left-0 bottom-13 z-40 w-48 rounded-2xl border border-neutral-200 dark:border-white/15 bg-white dark:bg-[#121212] p-1.5 shadow-xl space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      photoInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                  >
                    <ImageIcon className="w-[18px] h-[18px] shrink-0" />
                    <span>{isEn ? 'Photo' : 'Foto'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      videoInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                  >
                    <Video className="w-[18px] h-[18px] shrink-0" />
                    <span>{isEn ? 'Video' : 'Vídeo'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                  >
                    <FileText className="w-[18px] h-[18px] shrink-0" />
                    <span>{isEn ? 'File' : 'Arquivo'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setCameraOpen(true);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm text-black dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
                  >
                    <Camera className="w-[18px] h-[18px] shrink-0" />
                    <span>{isEn ? 'Camera' : 'Câmara'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setAttachMenuOpen((prev) => !prev)}
                aria-label={isEn ? 'Add attachment' : 'Adicionar'}
                aria-expanded={attachMenuOpen}
                aria-haspopup="menu"
                className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center transition-all ${
                  attachMenuOpen
                    ? 'bg-black text-white dark:bg-white dark:text-black rotate-45'
                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10'
                }`}
              >
                <Plus className="w-5 h-5" />
              </button>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleFileChange}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.cs,.mp3,.wav,.m4a,.ogg,.flac,.aac,audio/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            <textarea
              ref={textareaRef}
              rows={1}
              value={draftPrompt}
              onChange={(e) => onDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                listening
                  ? isEn
                    ? 'Listening...'
                    : 'A ouvir...'
                  : isEn
                    ? 'Ask TechAI anything'
                    : 'Escreve à TechAI'
              }
              aria-label={isEn ? 'Message' : 'Mensagem'}
              className="flex-1 min-w-0 max-h-40 py-2 px-1 bg-transparent resize-none border-0 focus:outline-none text-[15px] leading-snug placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
            />

            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={isEn ? 'Dictate message' : 'Ditar mensagem'}
              title={isEn ? 'Voice dictation' : 'Ditar por voz'}
              className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center transition-colors ${
                listening
                  ? 'bg-red-500/15 text-red-500'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
              }`}
            >
              {listening ? <MicOff className="w-[18px] h-[18px]" /> : <Mic className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-label={isEn ? 'Toggle web search' : 'Ativar ou desativar pesquisa web'}
              aria-pressed={webSearchEnabled}
              title={
                webSearchEnabled
                  ? isEn
                    ? 'Web search on'
                    : 'Pesquisa web ativa'
                  : isEn
                    ? 'Web search off'
                    : 'Ativar pesquisa web'
              }
              className={`w-10 h-10 rounded-full shrink-0 hidden sm:flex items-center justify-center transition-colors ${
                webSearchEnabled
                  ? 'bg-black/10 text-black dark:bg-white/15 dark:text-white'
                  : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10'
              }`}
            >
              <AudioLines className="w-[18px] h-[18px]" />
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label={isEn ? 'Stop generating' : 'Parar geração'}
                className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-black dark:bg-white text-white dark:text-black hover:opacity-90 transition-all"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTriggerSend}
                disabled={!draftPrompt.trim() && !attachment}
                aria-label={isEn ? 'Send message' : 'Enviar mensagem'}
                className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed transition-all"
              >
                <ArrowUp className="w-[18px] h-[18px]" />
              </button>
            )}
          </div>
          <p className="mt-2 text-center text-[11px] text-neutral-500 dark:text-neutral-500">
            {isEn
              ? 'TechAI can make mistakes. Verify important details.'
              : 'A TechAI pode cometer erros. Confirma sempre informação importante.'}
            {webSearchEnabled && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-black dark:text-white">
                  {isEn ? 'Web search active' : 'Pesquisa web ativa'}
                </span>
              </>
            )}
          </p>
        </div>
      </div>

      {/* Floating In-App Camera Sheet */}
      <CameraSheet
        open={cameraOpen}
        language={language}
        onClose={() => setCameraOpen(false)}
        onCapture={(captured) => {
          setAttachment(captured);
          setCameraOpen(false);
          textareaRef.current?.focus();
        }}
        onFallbackGallery={() => photoInputRef.current?.click()}
        onMicClick={handleToggleMic}
      />

      {/* Full-Screen HTML Preview Artifact Modal */}
      <HtmlPreviewModal
        open={Boolean(previewHtml)}
        html={previewHtml?.code || ''}
        filename={previewHtml?.filename || 'pagina-techai.html'}
        language={language}
        onClose={() => setPreviewHtml(null)}
        onRequestEdit={(editInstruction) =>
          onSend(
            isEn
              ? `In the previous HTML, edit ONLY this part (keep everything else unchanged): ${editInstruction}`
              : `No HTML anterior, edita APENAS esta parte (mantém todo o resto exatamente igual): ${editInstruction}`
          )
        }
        onSaveToLibrary={(title, content, cat) => onSaveToLibrary(title, content, cat)}
        onNotify={onNotify}
      />
    </div>
  );
}
