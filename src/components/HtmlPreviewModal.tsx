import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  MoreVertical,
  Upload,
  X,
} from 'lucide-react';
import type { LanguageOption } from '../types/techai';

interface HtmlPreviewModalProps {
  open: boolean;
  html: string;
  filename: string;
  language: LanguageOption;
  onClose: () => void;
  onRequestEdit: (editInstruction: string) => void;
  onSaveToLibrary: (title: string, content: string, category: 'Código') => void;
  onNotify: (msg: string) => void;
}

export function HtmlPreviewModal({
  open,
  html,
  filename,
  language,
  onClose,
  onRequestEdit,
  onSaveToLibrary,
  onNotify,
}: HtmlPreviewModalProps) {
  const isEn = language === 'English';
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');
  const menuWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setMenuOpen(false);
      setEditPrompt('');
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, menuOpen, onClose]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  if (!open) return null;

  const safeFilename = filename.endsWith('.html') ? filename : `${filename || 'pagina-techai'}.html`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      onNotify(isEn ? 'HTML code copied.' : 'Código HTML copiado.');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify(isEn ? 'Could not copy HTML.' : 'Não foi possível copiar o HTML.');
    }
  };

  const handleShareWhatsApp = async () => {
    // Prefer native Web Share sheet on mobile (opens WhatsApp directly with full HTML text)
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: safeFilename,
          text: html,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    // Fallback: copy full HTML and open WhatsApp Web/app with text when short enough
    try {
      await navigator.clipboard.writeText(html);
    } catch {
      // Clipboard optional
    }
    const maxUrlText = 3500;
    if (html.length <= maxUrlText) {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(html)}`;
      const a = document.createElement('a');
      a.href = waUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(isEn ? 'HTML shared to WhatsApp.' : 'HTML pronto para partilhar no WhatsApp.');
    } else {
      onNotify(
        isEn
          ? 'Full HTML copied! Paste it directly into WhatsApp.'
          : 'HTML completo copiado! Cola diretamente no WhatsApp.'
      );
    }
  };

  const handleDownload = () => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(isEn ? `Downloaded ${safeFilename}` : `Ficheiro ${safeFilename} transferido.`);
  };

  const handleSendEdit = () => {
    const trimmed = editPrompt.trim();
    if (!trimmed) return;
    setEditPrompt('');
    onClose();
    onRequestEdit(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={safeFilename}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm"
    >
      {/* Full-height rounded artifact sheet */}
      <div className="flex-1 min-h-0 flex flex-col bg-[#0b0b0b] text-white sm:m-3 sm:rounded-3xl sm:border sm:border-white/15 overflow-hidden shadow-2xl">
        {/* Top bar matching reference screenshot: [X] | filename | [↑ Share] [↓ Download] [⋮ More] */}
        <header className="shrink-0 h-15 px-3 sm:px-4 bg-[#121212] border-b border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close preview' : 'Fechar pré-visualização'}
            className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 min-w-0 px-2 text-center">
            <div className="text-sm sm:text-[15px] font-medium text-white truncate">
              {safeFilename}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleShareWhatsApp()}
              aria-label={isEn ? 'Share HTML text' : 'Partilhar HTML no WhatsApp'}
              title={isEn ? 'Share HTML text' : 'Partilhar HTML (WhatsApp)'}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Upload className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              aria-label={isEn ? 'Download HTML file' : 'Baixar ficheiro HTML'}
              title={isEn ? 'Download HTML' : 'Baixar HTML'}
              className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Download className="w-[19px] h-[19px]" />
            </button>

            <div ref={menuWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label={isEn ? 'More options' : 'Mais opções'}
                aria-expanded={menuOpen}
                className="w-10 h-10 rounded-full flex items-center justify-center text-white/90 hover:text-white hover:bg-white/10 transition-colors"
              >
                <MoreVertical className="w-[19px] h-[19px]" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 w-52 rounded-2xl border border-white/15 bg-[#161616] p-1.5 shadow-xl space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      void handleCopy();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-white hover:bg-white/10 transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{isEn ? 'Copy HTML code' : 'Copiar código HTML'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onSaveToLibrary(safeFilename, `\`\`\`html\n${html}\n\`\`\``, 'Código');
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-white hover:bg-white/10 transition-colors"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>{isEn ? 'Save to library' : 'Guardar na biblioteca'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Live Sandboxed HTML Preview */}
        <div className="flex-1 min-h-0 bg-white relative">
          <iframe
            srcDoc={html}
            title={safeFilename}
            sandbox="allow-scripts allow-forms allow-modals"
            className="w-full h-full border-0 bg-white"
          />
        </div>

        {/* Bottom quick-edit pill bar */}
        <div className="shrink-0 px-3 py-2.5 bg-[#0e0e0e] border-t border-white/10">
          <div className="max-w-2xl mx-auto rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 flex items-center gap-2">
            <input
              type="text"
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSendEdit();
                }
              }}
              placeholder={
                isEn ? 'Edit only a part of this HTML...' : 'Pedir alteração só numa parte deste HTML...'
              }
              aria-label={isEn ? 'Edit HTML part' : 'Alterar parte do HTML'}
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-neutral-400 focus:outline-none py-1 px-1"
            />
            <button
              type="button"
              onClick={handleSendEdit}
              disabled={!editPrompt.trim()}
              aria-label={isEn ? 'Send edit' : 'Enviar alteração'}
              className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center bg-white text-black disabled:opacity-35 transition-opacity"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
