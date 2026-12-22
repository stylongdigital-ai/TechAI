import { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  Check,
  Code2,
  Copy,
  FolderPlus,
  HardDrive,
  Mail,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CodeLangOption,
  Conversation,
  LanguageOption,
  LibraryCategory,
  LibraryItem,
  Project,
} from '../types/techai';

interface SearchViewProps {
  conversations: Conversation[];
  language: LanguageOption;
  onOpen: (conv: Conversation) => void;
  onTogglePin: (conv: Conversation) => void;
  onDelete: (conv: Conversation) => void;
  onNewChat: () => void;
}

export function SearchView({
  conversations,
  language,
  onOpen,
  onTogglePin,
  onDelete,
  onNewChat,
}: SearchViewProps) {
  const isEn = language === 'English';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'pinned'>('all');

  const filtered = conversations.filter((c) => {
    if (filter === 'pinned' && !c.pinned) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) || c.lastMessagePreview.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {isEn ? 'Search conversations' : 'Procurar conversas'}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {conversations.length}{' '}
            {conversations.length === 1
              ? isEn
                ? 'conversation saved'
                : 'conversa guardada'
              : isEn
                ? 'conversations saved'
                : 'conversas guardadas'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-neutral-200/70 dark:bg-white/[0.06] self-start">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              filter === 'all'
                ? 'bg-white dark:bg-[#171717] text-[#000000] dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {isEn ? 'All' : 'Todas'}
          </button>
          <button
            type="button"
            onClick={() => setFilter('pinned')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              filter === 'pinned'
                ? 'bg-white dark:bg-[#171717] text-[#000000] dark:text-white shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            {isEn ? 'Pinned' : 'Fixadas'}
          </button>
        </div>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isEn ? 'Search by title or message...' : 'Procurar por título ou mensagem...'}
          className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/10 text-sm focus:border-black dark:focus:border-white focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-white/15 p-10 text-center">
          <MessageSquare className="w-7 h-7 mx-auto mb-3 text-neutral-400" />
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4">
            {isEn ? 'No conversations found.' : 'Sem conversas para mostrar.'}
          </p>
          <button
            type="button"
            onClick={onNewChat}
            className="px-4 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
          >
            {isEn ? 'Start a conversation' : 'Iniciar uma conversa'}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-t border-b border-neutral-200 dark:border-white/[0.08]">
          {filtered.map((conv) => (
            <div
              key={conv.id}
              className="py-3.5 flex items-center justify-between gap-3 group"
            >
              <button
                type="button"
                onClick={() => onOpen(conv)}
                className="flex-1 min-w-0 text-left py-1"
              >
                <div className="text-sm font-medium truncate group-hover:opacity-75 transition-colors">
                  {conv.title}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5 tabular-nums">
                  {conv.messageCount} {conv.messageCount === 1 ? 'msg' : 'msgs'}
                  {conv.lastMessagePreview ? ` · ${conv.lastMessagePreview}` : ''}
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onTogglePin(conv)}
                  aria-label={conv.pinned ? 'Desafixar conversa' : 'Fixar conversa'}
                  className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center transition-colors ${
                    conv.pinned
                      ? 'text-black dark:text-white bg-black/10 dark:bg-white/15'
                      : 'text-neutral-400 hover:text-[#000000] dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(conv)}
                  aria-label="Apagar conversa"
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-neutral-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ProjectsViewProps {
  projects: Project[];
  conversations: Conversation[];
  language: LanguageOption;
  onCreateProject: (name: string, description: string) => void;
  onDeleteProject: (id: string) => void;
  onStartProjectChat: (project: Project) => void;
}

export function ProjectsView({
  projects,
  conversations,
  language,
  onCreateProject,
  onDeleteProject,
  onStartProjectChat,
}: ProjectsViewProps) {
  const isEn = language === 'English';
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProject(name.trim(), desc.trim());
    setName('');
    setDesc('');
  };

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {isEn ? 'Projects' : 'Projetos'}
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {isEn
            ? 'Organize chats by client, course, or idea.'
            : 'Organiza as tuas conversas por cliente, disciplina ou ideia.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] p-4 sm:p-5 space-y-3"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isEn ? 'Project name' : 'Nome do projeto'}
          maxLength={80}
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-sm focus:border-black dark:focus:border-white focus:outline-none"
        />
        <input
          type="text"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder={isEn ? 'Short description (optional)' : 'Descrição breve (opcional)'}
          maxLength={300}
          className="w-full min-h-[42px] px-3.5 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-sm focus:border-black dark:focus:border-white focus:outline-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[40px] px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium inline-flex items-center gap-2 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-40 transition-colors"
          >
            <FolderPlus className="w-4 h-4" />
            {isEn ? 'Create project' : 'Criar projeto'}
          </button>
        </div>
      </form>

      {projects.length === 0 ? (
        <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center py-8">
          {isEn
            ? 'You have no projects yet. Create the first one above.'
            : 'Ainda não tens projetos. Cria o primeiro acima.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {projects.map((p) => {
            const count = conversations.filter((c) => c.projectId === p.id).length;
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <h2 className="font-display text-base font-semibold truncate">{p.name}</h2>
                  {p.description && (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2">
                      {p.description}
                    </p>
                  )}
                  <div className="text-xs text-neutral-400 mt-2 tabular-nums">
                    {count} {count === 1 ? 'conversa' : 'conversas'}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => onStartProjectChat(p)}
                    className="text-xs font-medium text-black dark:text-white hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isEn ? 'New chat' : 'Nova conversa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(p.id)}
                    aria-label="Eliminar projeto"
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface LibraryViewProps {
  items: LibraryItem[];
  language: LanguageOption;
  onDelete: (id: string) => void;
  onCreateManual: (title: string, content: string, category: LibraryCategory) => void;
}

export function LibraryView({ items, language, onDelete, onCreateManual }: LibraryViewProps) {
  const isEn = language === 'English';
  const [catFilter, setCatFilter] = useState<'Todas' | LibraryCategory>('Todas');
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<LibraryCategory>('Nota');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories: Array<'Todas' | LibraryCategory> = [
    'Todas',
    'Documento',
    'Código',
    'Anúncio',
    'Plano',
    'Nota',
  ];

  const filtered =
    catFilter === 'Todas' ? items : items.filter((item) => item.category === catFilter);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onCreateManual(title.trim(), content.trim(), category);
    setTitle('');
    setContent('');
    setAdding(false);
  };

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {isEn ? 'Library' : 'Sua biblioteca'}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {isEn
              ? 'Saved responses, notes, plans, and code snippets.'
              : 'Respostas guardadas, notas, planos e blocos de código.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="self-start min-h-[40px] px-4 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium inline-flex items-center gap-2 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {isEn ? 'New note' : 'Nova nota'}
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] p-4 space-y-3"
        >
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isEn ? 'Title' : 'Título'}
              className="sm:col-span-2 min-h-[42px] px-3.5 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-sm focus:border-black dark:focus:border-white focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as LibraryCategory)}
              className="min-h-[42px] px-3 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-sm"
            >
              {(['Nota', 'Documento', 'Código', 'Anúncio', 'Plano'] as LibraryCategory[]).map((c) => (
                <option key={c} value={c} className="bg-white dark:bg-[#0d0d0d]">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isEn ? 'Write or paste content...' : 'Escreve ou cola o conteúdo...'}
            className="w-full p-3.5 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-sm focus:border-black dark:focus:border-white focus:outline-none resize-y"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-4 py-2 rounded-xl text-sm text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/60 dark:hover:bg-white/10"
            >
              {isEn ? 'Cancel' : 'Cancelar'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-medium hover:bg-neutral-800 dark:hover:bg-neutral-200"
            >
              {isEn ? 'Save' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              catFilter === cat
                ? 'border-black dark:border-white bg-black/10 text-black dark:bg-white/15 dark:text-white'
                : 'border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 hover:text-[#000000] dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-white/15 p-10 text-center">
          <Bookmark className="w-7 h-7 mx-auto mb-3 text-neutral-400" />
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {isEn
              ? 'Content you save from chats will appear here.'
              : 'Os ficheiros e notas que guardares vão aparecer aqui.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-semibold truncate">{item.title}</h2>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {item.category}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(item.content).catch(() => {});
                      setCopiedId(item.id);
                      window.setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-[#000000] dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-white/10"
                    aria-label="Copiar conteúdo"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-4 h-4 text-black dark:text-white" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-500 hover:bg-red-500/10"
                    aria-label="Apagar item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <pre className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-wrap break-words font-sans max-h-40 overflow-y-auto techai-scroll">
                {item.content}
              </pre>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

interface CodeViewProps {
  preferredLang: CodeLangOption;
  language: LanguageOption;
  onChangeLang: (lang: CodeLangOption) => void;
  onUsePrompt: (prompt: string) => void;
}

export function CodeView({ preferredLang, language, onChangeLang, onUsePrompt }: CodeViewProps) {
  const isEn = language === 'English';
  const langs: CodeLangOption[] = ['Python', 'JavaScript', 'TypeScript', 'C#', 'HTML'];

  const tasks = [
    {
      title: isEn ? 'Build a complete function' : 'Criar uma função completa',
      prompt: `Escreve uma função limpa e bem comentada em ${preferredLang} para validar um formulário de contacto com nome, e-mail e mensagem.`,
    },
    {
      title: isEn ? 'Explain and fix a bug' : 'Explicar e corrigir um erro',
      prompt: `Quero colar um trecho de código em ${preferredLang} para encontrares o erro, explicares a causa e mostrares a versão corrigida.`,
    },
    {
      title: isEn ? 'Responsive landing page' : 'Página web responsiva',
      prompt: 'Cria um ficheiro HTML + Tailwind limpo e responsivo para apresentar um pequeno negócio digital.',
    },
    {
      title: isEn ? 'Refactor for clarity' : 'Melhorar e organizar código',
      prompt: `Vou enviar um código em ${preferredLang}. Reorganiza-o para ficar mais legível, modular e rápido.`,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Code</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {isEn
            ? 'Choose your preferred language and start coding with TechAI.'
            : 'Escolhe a tua linguagem preferida e começa a programar com a TechAI.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {langs.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => onChangeLang(l)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
              preferredLang === l
                ? 'border-black dark:border-white bg-black text-white dark:bg-white dark:text-black'
                : 'border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] text-neutral-700 dark:text-neutral-300 hover:border-black/60 dark:hover:border-white/60'
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-t border-b border-neutral-200 dark:border-white/[0.08]">
        {tasks.map((task) => (
          <div key={task.title} className="py-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <Code2 className="w-5 h-5 text-black dark:text-white shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-sm font-medium">{task.title}</div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">
                  {task.prompt}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUsePrompt(task.prompt)}
              className="shrink-0 min-h-[36px] px-3.5 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] hover:border-black dark:hover:border-white text-xs font-medium transition-colors"
            >
              {isEn ? 'Use' : 'Usar'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface ExploreViewProps {
  language: LanguageOption;
  onUsePrompt: (prompt: string) => void;
}

export function ExploreView({ language, onUsePrompt }: ExploreViewProps) {
  const isEn = language === 'English';
  const templates = [
    {
      title: 'Plano de negócio',
      desc: 'Estrutura simples para validar uma ideia, público-alvo, preço e primeiros passos.',
      prompt: 'Ajuda-me a criar um plano de negócio simples e prático para lançar uma nova ideia.',
    },
    {
      title: 'Anúncio para redes sociais',
      desc: 'Texto persuasivo para Instagram, TikTok, Facebook ou WhatsApp Business.',
      prompt: 'Escreve 3 variações de anúncio para redes sociais com título forte, benefício claro e chamada para ação.',
    },
    {
      title: 'Explicar uma matéria',
      desc: 'Resumo acessível com analogias simples e perguntas de revisão.',
      prompt: 'Explica-me uma matéria escolar passo a passo, usando exemplos do dia a dia e um mini-teste no final.',
    },
    {
      title: 'Criar um site',
      desc: 'Secções, textos e estrutura inicial para um site de apresentação ou loja.',
      prompt: 'Planeia a estrutura completa e os textos principais de um site moderno para o meu negócio.',
    },
    {
      title: 'E-mail profissional',
      desc: 'Mensagens claras para clientes, propostas comerciais ou candidatura a emprego.',
      prompt: 'Ajuda-me a redigir um e-mail profissional, claro e cordial para enviar a um cliente.',
    },
    {
      title: 'Roteiro de vídeo curto',
      desc: 'Gancho inicial, desenvolvimento dinâmico e fecho direto para Reels ou Shorts.',
      prompt: 'Cria um roteiro de 45 segundos para um vídeo curto educativo com gancho inicial forte.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {isEn ? 'Explore templates' : 'Explorar'}
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {isEn
            ? 'Ready-made prompts to get faster results.'
            : 'Modelos prontos para começares mais depressa.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {templates.map((tpl) => (
          <div
            key={tpl.title}
            className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0d0d0d] p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <h2 className="font-display text-base font-semibold">{tpl.title}</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 leading-relaxed">
                {tpl.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUsePrompt(tpl.prompt)}
              className="self-start text-xs font-medium text-black dark:text-white hover:underline inline-flex items-center gap-1"
            >
              {isEn ? 'Use template' : 'Usar'}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PluginsView({
  language,
  onNotify,
}: {
  language: LanguageOption;
  onNotify: (msg: string) => void;
}) {
  const isEn = language === 'English';
  const items = [
    {
      icon: Calendar,
      name: isEn ? 'Calendar' : 'Calendário',
      desc: isEn ? 'View and schedule appointments.' : 'Ver e marcar compromissos.',
    },
    {
      icon: Mail,
      name: isEn ? 'Email' : 'E-mail',
      desc: isEn ? 'Read and draft messages.' : 'Ler e preparar mensagens.',
    },
    {
      icon: HardDrive,
      name: isEn ? 'Cloud Storage' : 'Armazenamento',
      desc: isEn ? 'Access your files on the cloud.' : 'Usar os teus ficheiros na nuvem.',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Plugins</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
          {isEn
            ? 'External connections planned for the TechAI workspace.'
            : 'Ligações externas previstas para o espaço de trabalho da TechAI.'}
        </p>
      </div>

      <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-t border-b border-neutral-200 dark:border-white/[0.08]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.name} className="py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-neutral-200/70 dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-neutral-700 dark:text-neutral-200" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{item.name}</div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">{item.desc}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNotify(
                    isEn
                      ? `${item.name} integration will be available in an upcoming update.`
                      : `A ligação ao ${item.name} estará disponível numa próxima atualização.`
                  )
                }
                className="shrink-0 min-h-[38px] px-4 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] text-xs font-medium hover:border-black dark:hover:border-white transition-colors"
              >
                {isEn ? 'Connect' : 'Ligar'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AboutView() {
  return (
    <div className="max-w-2xl mx-auto w-full py-8 sm:py-12 px-4 sm:px-6 space-y-6">
      <div className="space-y-3">
        <div className="text-xs font-medium text-black dark:text-white">
          Stylong Digital
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight leading-tight [text-wrap:balance]">
          Tecnologia que fala a tua língua
        </h1>
      </div>
      <p className="text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300">
        A TechAI é o assistente de inteligência artificial criado pela Stylong Digital. Nasceu
        para quem estuda, vende, cria e quer avançar sem precisar de ser especialista em tecnologia.
      </p>
      <p className="text-[15px] leading-relaxed text-neutral-700 dark:text-neutral-300">
        Queremos que escrever uma ideia chegue para começar: um plano de negócio, um anúncio, uma
        explicação da matéria ou um pedaço de código.
      </p>

      <div className="pt-4 border-t border-neutral-200 dark:border-white/10 space-y-2">
        <h2 className="font-display text-lg font-semibold">O que defendemos</h2>
        <p className="text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-400">
          Respostas claras, honestidade quando há dúvidas e controlo teu sobre os teus dados.
        </p>
      </div>

      <div className="pt-4 border-t border-neutral-200 dark:border-white/10 space-y-2">
        <h2 className="font-display text-lg font-semibold">Stylong Digital</h2>
        <p className="text-[15px] leading-relaxed text-neutral-600 dark:text-neutral-400">
          A empresa por trás da TechAI, dedicada a ajudar pessoas e negócios a crescer no mundo
          digital.
        </p>
      </div>
    </div>
  );
}

export function AppsView({ language }: { language: LanguageOption }) {
  const isEn = language === 'English';
  return (
    <div className="max-w-2xl mx-auto w-full py-8 sm:py-12 px-4 sm:px-6 space-y-4">
      <h1 className="font-display text-2xl font-semibold tracking-tight">
        {isEn ? 'Apps & extensions' : 'Apps e extensões'}
      </h1>
      <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
        {isEn
          ? 'You can already use TechAI directly in your phone or desktop browser with your Google account synced across devices. Dedicated native apps and browser extensions are not yet available.'
          : 'Já podes usar a TechAI diretamente no navegador do telemóvel ou computador com a tua conta Google sincronizada entre dispositivos. As aplicações nativas e extensões de navegador ainda não estão disponíveis.'}
      </p>
    </div>
  );
}
