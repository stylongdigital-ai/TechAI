import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { BookmarkPlus, Check, Copy, ExternalLink, Eye } from 'lucide-react';
import type { SourceCitation } from '../types/techai';

interface MarkdownMessageProps {
  content: string;
  codeHighlight?: boolean;
  sources?: SourceCitation[];
  onSaveSnippet?: (code: string, lang: string) => void;
  onPreviewHtml?: (code: string, filename: string) => void;
}

interface CodeBlockProps {
  code: string;
  language: string;
  codeHighlight: boolean;
  onSaveSnippet?: (code: string, lang: string) => void;
  onPreviewHtml?: (code: string, filename: string) => void;
}

function isHtmlCode(language: string, code: string): boolean {
  const lang = language.toLowerCase();
  if (lang === 'html' || lang === 'htm') return true;
  const trimmed = code.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html');
}

function deriveHtmlFilename(code: string): string {
  const titleMatch = code.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch?.[1]) {
    const slug = titleMatch[1]
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42);
    if (slug.length >= 2) return `${slug}.html`;
  }
  return 'pagina-techai.html';
}

const CodeBlock = memo(function CodeBlock({
  code,
  language,
  codeHighlight,
  onSaveSnippet,
  onPreviewHtml,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const canPreview = Boolean(onPreviewHtml && isHtmlCode(language, code));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-neutral-200 dark:border-white/10 bg-neutral-950 text-neutral-100">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-white/10 bg-white/[0.03] text-xs text-neutral-300">
        <span className="font-mono lowercase">{language || 'código'}</span>
        <div className="flex items-center gap-1 flex-wrap justify-end">
          {onSaveSnippet && (
            <button
              type="button"
              onClick={() => onSaveSnippet(code, language || 'código')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
              title="Guardar código na biblioteca"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Guardar
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-white" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </>
            )}
          </button>
          {canPreview && onPreviewHtml && (
            <button
              type="button"
              onClick={() => onPreviewHtml(code, deriveHtmlFilename(code))}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black font-medium hover:bg-neutral-200 transition-colors whitespace-nowrap"
              title="Pré-visualizar HTML"
            >
              <Eye className="w-3.5 h-3.5" />
              Pré-visualizar
            </button>
          )}
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto max-h-[520px] overflow-y-auto text-[13px] leading-relaxed font-mono techai-scroll">
        <code className={codeHighlight ? 'text-neutral-100' : 'text-neutral-200'}>{code}</code>
      </pre>
    </div>
  );
});

export const MarkdownMessage = memo(function MarkdownMessage({
  content,
  codeHighlight = true,
  sources,
  onSaveSnippet,
  onPreviewHtml,
}: MarkdownMessageProps) {
  return (
    <div className="techai-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-black dark:text-white underline underline-offset-2 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          code({ className, children }) {
            const match = /language-([\w#+.-]+)/.exec(className || '');
            const raw = String(children).replace(/\n$/, '');
            const isBlock = Boolean(match) || raw.includes('\n');

            if (isBlock) {
              return (
                <CodeBlock
                  code={raw}
                  language={match?.[1] || 'texto'}
                  codeHighlight={codeHighlight}
                  onSaveSnippet={onSaveSnippet}
                  onPreviewHtml={onPreviewHtml}
                />
              );
            }

            return (
              <code className="px-1.5 py-0.5 rounded-md bg-neutral-200/70 dark:bg-white/10 text-[0.9em] font-mono">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>

      {sources && sources.length > 0 && (
        <div className="mt-3 pt-3 border-t border-neutral-200/80 dark:border-white/10">
          <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
            Fontes consultadas
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {sources.map((src) => {
              let host = src.url;
              try {
                host = new URL(src.url).hostname.replace(/^www\./, '');
              } catch {
                // Keep raw
              }
              return (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-black dark:text-white hover:underline max-w-[260px]"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span className="truncate">{src.title || host}</span>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
