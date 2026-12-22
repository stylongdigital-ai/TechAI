import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Code2,
  Compass,
  FolderKanban,
  Globe,
  HelpCircle,
  LogOut,
  MoreHorizontal,
  Pin,
  PinOff,
  Plug,
  Plus,
  Search,
  Settings,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { AppPage, Conversation, LanguageOption } from '../types/techai';
import { BrandLogo, UserAvatar } from './BrandLogo';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activePage: AppPage;
  activeConversationId: string | null;
  conversations: Conversation[];
  userName: string;
  userEmail: string;
  userPhoto?: string;
  language: LanguageOption;
  onNavigate: (page: AppPage) => void;
  onNewChat: () => void;
  onOpenConversation: (conv: Conversation) => void;
  onTogglePin: (conv: Conversation) => void;
  onDeleteConversation: (conv: Conversation) => void;
  onLogout: () => void;
}

export function Sidebar({
  open,
  onClose,
  activePage,
  activeConversationId,
  conversations,
  userName,
  userEmail,
  userPhoto,
  language,
  onNavigate,
  onNewChat,
  onOpenConversation,
  onTogglePin,
  onDeleteConversation,
  onLogout,
}: SidebarProps) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [activeMenuConvId, setActiveMenuConvId] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const isEn = language === 'English';

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  useEffect(() => {
    if (!activeMenuConvId) return;
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMenuConvId(null);
    };
    window.addEventListener('keydown', onDocKey);
    return () => window.removeEventListener('keydown', onDocKey);
  }, [activeMenuConvId]);

  useEffect(() => {
    if (!open) setActiveMenuConvId(null);
  }, [open]);

  useEffect(() => () => clearLongPress(), []);

  const pinned = conversations.filter((c) => c.pinned);
  const recent = conversations.filter((c) => !c.pinned).slice(0, 60);

  const spaces: Array<{ id: AppPage; label: string; icon: typeof Search }> = [
    { id: 'Procurar', label: isEn ? 'Search' : 'Procurar', icon: Search },
    { id: 'Projetos', label: isEn ? 'Projects' : 'Projetos', icon: FolderKanban },
    { id: 'Biblioteca', label: isEn ? 'Library' : 'Biblioteca', icon: BookOpen },
  ];

  const tools: Array<{ id: AppPage; label: string; icon: typeof Code2 }> = [
    { id: 'Code', label: 'Code', icon: Code2 },
    { id: 'Explorar', label: isEn ? 'Explore' : 'Explorar', icon: Compass },
    { id: 'Plugins', label: 'Plugins', icon: Plug },
  ];

  const handleNav = (page: AppPage) => {
    setAccountMenuOpen(false);
    setHelpOpen(false);
    setActiveMenuConvId(null);
    onNavigate(page);
    onClose();
  };

  const renderConversationRow = (conv: Conversation, showPinIcon: boolean) => {
    const isSelected = activePage === 'Conversa' && activeConversationId === conv.id;
    const isMenuOpen = activeMenuConvId === conv.id;

    return (
      <div
        key={conv.id}
        className="relative group"
        onContextMenu={(e) => {
          e.preventDefault();
          setActiveMenuConvId(conv.id);
        }}
      >
        <div
          className={`w-full min-h-[38px] rounded-lg flex items-center gap-1 transition-colors select-none ${
            isSelected || isMenuOpen
              ? 'bg-white dark:bg-white/10 text-[#000000] dark:text-white font-medium'
              : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-white/[0.06]'
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              longPressTriggeredRef.current = false;
              pointerStartRef.current = { x: e.clientX, y: e.clientY };
              clearLongPress();
              longPressTimerRef.current = window.setTimeout(() => {
                longPressTriggeredRef.current = true;
                setActiveMenuConvId(conv.id);
                if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                  navigator.vibrate(15);
                }
              }, 450);
            }}
            onPointerMove={(e) => {
              if (!pointerStartRef.current) return;
              const dx = Math.abs(e.clientX - pointerStartRef.current.x);
              const dy = Math.abs(e.clientY - pointerStartRef.current.y);
              if (dx > 8 || dy > 8) {
                clearLongPress();
              }
            }}
            onPointerUp={clearLongPress}
            onPointerLeave={clearLongPress}
            onPointerCancel={clearLongPress}
            onClick={() => {
              if (longPressTriggeredRef.current) {
                longPressTriggeredRef.current = false;
                return;
              }
              if (isMenuOpen) {
                setActiveMenuConvId(null);
                return;
              }
              setActiveMenuConvId(null);
              onOpenConversation(conv);
              onClose();
            }}
            className="flex-1 min-w-0 min-h-[38px] px-2.5 flex items-center gap-2 text-xs text-left touch-manipulation"
          >
            {showPinIcon && <Pin className="w-3.5 h-3.5 shrink-0 text-black dark:text-white" />}
            <span className="truncate">{conv.title}</span>
          </button>

          <button
            type="button"
            aria-label={isEn ? 'Conversation options' : 'Opções da conversa'}
            onClick={(e) => {
              e.stopPropagation();
              setActiveMenuConvId((prev) => (prev === conv.id ? null : conv.id));
            }}
            className={`shrink-0 mr-1 min-w-[28px] min-h-[28px] rounded-md flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity ${
              isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {isMenuOpen && (
          <div
            role="menu"
            className="mt-1 mb-1.5 rounded-xl border border-neutral-200 dark:border-white/15 bg-white dark:bg-[#0d0d0d] p-1 shadow-lg flex items-center gap-1"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setActiveMenuConvId(null);
                onTogglePin(conv);
              }}
              className="flex-1 min-h-[34px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#000000] dark:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors"
            >
              {conv.pinned ? (
                <>
                  <PinOff className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Unpin' : 'Desafixar'}</span>
                </>
              ) : (
                <>
                  <Pin className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Pin' : 'Fixar'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setActiveMenuConvId(null);
                onDeleteConversation(conv);
              }}
              className="flex-1 min-h-[34px] px-2.5 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-medium text-neutral-900 dark:text-white border border-neutral-200 dark:border-white/15 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Delete' : 'Apagar'}</span>
            </button>

            <button
              type="button"
              aria-label={isEn ? 'Close' : 'Fechar'}
              onClick={() => setActiveMenuConvId(null)}
              className="shrink-0 min-w-[30px] min-h-[34px] rounded-lg flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navegação principal"
        className={`fixed md:static inset-y-0 left-0 z-40 w-[264px] shrink-0 flex flex-col border-r border-neutral-200 dark:border-white/[0.08] bg-[#f5f5f5] dark:bg-[#050505] transition-transform duration-200 ease-out md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3">
          <button
            type="button"
            onClick={() => handleNav('Conversa')}
            className="text-left focus-visible:rounded-lg"
          >
            <BrandLogo size="md" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close menu' : 'Fechar menu'}
            className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Action */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              setActiveMenuConvId(null);
              onNewChat();
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#000000] dark:bg-white text-white dark:text-[#050505] hover:opacity-90 active:scale-[0.99] transition-all flex items-center gap-2.5 text-sm font-medium"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="truncate">{isEn ? 'New chat' : 'Nova conversa'}</span>
          </button>
        </div>

        {/* Scrollable Navigation */}
        <div
          className="flex-1 overflow-y-auto px-3 pb-4 techai-scroll space-y-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveMenuConvId(null);
          }}
        >
          {/* Spaces */}
          <div className="space-y-0.5">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {isEn ? 'Your spaces' : 'Os teus espaços'}
            </div>
            {spaces.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-white dark:bg-white/10 text-[#000000] dark:text-white font-medium shadow-xs dark:shadow-none'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-80" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tools */}
          <div className="space-y-0.5">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {isEn ? 'Tools' : 'Ferramentas'}
            </div>
            {tools.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-white dark:bg-white/10 text-[#000000] dark:text-white font-medium shadow-xs dark:shadow-none'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-80" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Pinned Conversations */}
          <div className="space-y-0.5">
            <div className="px-2.5 pb-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              {isEn ? 'Pinned' : 'Fixados'}
            </div>
            {pinned.length === 0 ? (
              <p className="px-2.5 py-1 text-xs text-neutral-500 dark:text-neutral-500 leading-relaxed">
                {isEn
                  ? 'Hold a chat to pin or delete it.'
                  : 'Pressiona numa conversa para fixar ou apagar.'}
              </p>
            ) : (
              pinned.map((conv) => renderConversationRow(conv, true))
            )}
          </div>

          {/* Recent Conversations */}
          {recent.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {isEn ? 'Recent' : 'Recentes'}
              </div>
              {recent.map((conv) => renderConversationRow(conv, false))}
            </div>
          )}
        </div>

        {/* Bottom Account Popover + Trigger */}
        <div className="border-t border-neutral-200 dark:border-white/[0.08] p-2.5">
          {accountMenuOpen && (
            <div className="mb-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#121212] p-1.5 shadow-lg space-y-0.5">
              <div className="px-2.5 py-2 border-b border-neutral-100 dark:border-white/[0.08] mb-1">
                <div className="text-xs font-medium truncate">{userName}</div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {userEmail}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNav('Configurações')}
                className="w-full min-h-[36px] px-2.5 rounded-lg flex items-center gap-2.5 text-xs hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors"
              >
                <Settings className="w-3.5 h-3.5 opacity-75" />
                {isEn ? 'Settings' : 'Configurações'}
              </button>

              <button
                type="button"
                onClick={() => handleNav('A tua TechAI')}
                className="w-full min-h-[36px] px-2.5 rounded-lg flex items-center gap-2.5 text-xs hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors"
              >
                <Globe className="w-3.5 h-3.5 opacity-75" />
                {isEn ? 'Language' : 'Idioma'}
              </button>

              <button
                type="button"
                onClick={() => setHelpOpen((prev) => !prev)}
                className="w-full min-h-[36px] px-2.5 rounded-lg flex items-center justify-between text-xs hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <HelpCircle className="w-3.5 h-3.5 opacity-75" />
                  {isEn ? 'Help' : 'Ajuda'}
                </span>
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${helpOpen ? 'rotate-90' : ''}`}
                />
              </button>

              {helpOpen && (
                <div className="pl-6 space-y-0.5 py-0.5">
                  <button
                    type="button"
                    onClick={() => handleNav('Sobre nós')}
                    className="w-full min-h-[32px] px-2 rounded-md text-left text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-[#000000] dark:hover:text-white"
                  >
                    {isEn ? 'About us' : 'Sobre nós'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav('Privacidade')}
                    className="w-full min-h-[32px] px-2 rounded-md text-left text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/[0.06] hover:text-[#000000] dark:hover:text-white"
                  >
                    {isEn ? 'Privacy' : 'Privacidade'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleNav('Apps e extensões')}
                className="w-full min-h-[36px] px-2.5 rounded-lg flex items-center gap-2.5 text-xs hover:bg-neutral-100 dark:hover:bg-white/[0.07] transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5 opacity-75" />
                {isEn ? 'Apps & extensions' : 'Apps e extensões'}
              </button>

              <div className="h-px bg-neutral-100 dark:bg-white/[0.08] my-1" />

              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[36px] px-2.5 rounded-lg flex items-center gap-2.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                {isEn ? 'Sign out' : 'Terminar sessão'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAccountMenuOpen((prev) => !prev)}
            className="w-full min-h-[48px] px-2 py-1.5 rounded-xl flex items-center gap-2.5 hover:bg-neutral-200/70 dark:hover:bg-white/[0.07] transition-colors text-left"
          >
            <UserAvatar name={userName} photoURL={userPhoto} size="md" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{userName}</div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                {userEmail}
              </div>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
