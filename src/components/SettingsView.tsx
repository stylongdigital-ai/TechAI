import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  KeyRound,
  LogOut,
  Trash2,
} from 'lucide-react';
import type {
  AppPage,
  BreakReminderOption,
  CodeLangOption,
  FontSizeOption,
  ResponseStyleOption,
  ThemeOption,
  UserFeatures,
  UserProfile,
} from '../types/techai';

interface SettingsViewProps {
  page: AppPage;
  profile: UserProfile;
  onNavigate: (page: AppPage) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onResetPassword: () => Promise<void>;
  onExportData: () => void;
  onClearHistory: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => void;
}

const SECTIONS: Array<{ id: AppPage; label: string; desc: string }> = [
  { id: 'Conta', label: 'Conta', desc: 'Nome, e-mail, palavra-passe e sessão' },
  { id: 'Aparência', label: 'Aparência', desc: 'Tema escuro/claro e tamanho do texto' },
  { id: 'A tua TechAI', label: 'A tua TechAI', desc: 'Estilo das respostas, idioma e contexto' },
  { id: 'Recursos', label: 'Recursos', desc: 'Pesquisa web, ficheiros, memória e voz' },
  { id: 'Notificações', label: 'Notificações', desc: 'Avisos de tarefas, novidades e e-mail' },
  { id: 'Privacidade', label: 'Privacidade', desc: 'Exportar dados e apagar histórico' },
  { id: 'Bem-estar', label: 'Bem-estar', desc: 'Lembrete de pausa e horas de silêncio' },
  { id: 'PluginsConfig', label: 'Plugins', desc: 'Preferências de integrações' },
  { id: 'CodeConfig', label: 'Code', desc: 'Linguagem preferida e destaque de sintaxe' },
  { id: 'Sobre nós', label: 'Sobre nós', desc: 'TechAI e Stylong Digital' },
];

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
        checked ? 'bg-black dark:bg-white' : 'bg-neutral-300 dark:bg-white/15'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full shadow-xs transition-transform ${
          checked
            ? 'translate-x-5 bg-white dark:bg-black'
            : 'translate-x-0 bg-white dark:bg-neutral-300'
        }`}
      />
    </button>
  );
}

function SettingRow({
  title,
  desc,
  control,
}: {
  title: string;
  desc: string;
  control: React.ReactNode;
}) {
  return (
    <div className="py-4 flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-white/[0.08]">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{desc}</div>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

export function SettingsView({
  page,
  profile,
  onNavigate,
  onUpdateProfile,
  onResetPassword,
  onExportData,
  onClearHistory,
  onDeleteAccount,
  onLogout,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(profile.displayName);
  const [aboutDraft, setAboutDraft] = useState(profile.aboutUser);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleFeature = (key: keyof UserFeatures, val: boolean) => {
    void onUpdateProfile({
      features: {
        ...profile.features,
        [key]: val,
      },
    });
  };

  if (page === 'Configurações') {
    return (
      <div className="max-w-2xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight mb-6">
          Configurações
        </h1>
        <div className="divide-y divide-neutral-200 dark:divide-white/[0.08] border-t border-b border-neutral-200 dark:border-white/[0.08]">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onNavigate(s.id)}
              className="w-full py-4 flex items-center justify-between gap-4 text-left hover:opacity-85 transition-opacity"
            >
              <div>
                <div className="text-sm font-medium">{s.label}</div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{s.desc}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const titleMap: Record<string, string> = {
    Conta: 'Conta',
    Aparência: 'Aparência',
    'A tua TechAI': 'A tua TechAI',
    Recursos: 'Recursos',
    Notificações: 'Notificações',
    Privacidade: 'Privacidade',
    'Bem-estar': 'Bem-estar',
    PluginsConfig: 'Plugins',
    CodeConfig: 'Code',
  };

  return (
    <div className="max-w-2xl mx-auto w-full py-6 sm:py-8 px-4 sm:px-6">
      <button
        type="button"
        onClick={() => onNavigate('Configurações')}
        className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-[#000000] dark:hover:text-white mb-4"
      >
        <ChevronLeft className="w-4 h-4" />
        Configurações
      </button>
      <h1 className="font-display text-2xl font-semibold tracking-tight mb-4">
        {titleMap[page] || page}
      </h1>

      <div className="border-t border-neutral-200 dark:border-white/[0.08]">
        {page === 'Conta' && (
          <>
            <div className="py-4 border-b border-neutral-200 dark:border-white/[0.08] space-y-2">
              <label htmlFor="set-name" className="block text-sm font-medium">
                Nome
              </label>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Como a TechAI te chama
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  id="set-name"
                  type="text"
                  maxLength={80}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={saving || !nameDraft.trim()}
                  onClick={async () => {
                    setSaving(true);
                    await onUpdateProfile({ displayName: nameDraft.trim() });
                    setSaving(false);
                  }}
                  className="px-4 min-h-[40px] rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-medium hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-40"
                >
                  Guardar
                </button>
              </div>
            </div>

            <SettingRow
              title="E-mail"
              desc="O e-mail de entrada na conta"
              control={
                <span className="text-xs text-neutral-600 dark:text-neutral-300 max-w-[180px] truncate block">
                  {profile.email}
                </span>
              }
            />

            <SettingRow
              title="Palavra-passe"
              desc="Enviar link de alteração por e-mail"
              control={
                <button
                  type="button"
                  onClick={() => void onResetPassword()}
                  className="min-h-[36px] px-3.5 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] text-xs font-medium inline-flex items-center gap-1.5 hover:border-black dark:hover:border-white"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Alterar
                </button>
              }
            />

            <SettingRow
              title="Terminar sessão"
              desc="Sair da conta neste dispositivo"
              control={
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[36px] px-3.5 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] text-xs font-medium inline-flex items-center gap-1.5 hover:border-neutral-500"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              }
            />

            <SettingRow
              title="Eliminar conta"
              desc="Apaga os teus dados e conversas"
              control={
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[36px] px-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-red-500/20"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              }
            />
          </>
        )}

        {page === 'Aparência' && (
          <>
            <SettingRow
              title="Tema"
              desc="Claro ou escuro"
              control={
                <select
                  aria-label="Tema"
                  value={profile.theme}
                  onChange={(e) => void onUpdateProfile({ theme: e.target.value as ThemeOption })}
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  <option value="Escuro" className="bg-white dark:bg-[#0d0d0d]">
                    Escuro
                  </option>
                  <option value="Claro" className="bg-white dark:bg-[#0d0d0d]">
                    Claro
                  </option>
                </select>
              }
            />
            <SettingRow
              title="Tamanho do texto"
              desc="Letra em toda a aplicação"
              control={
                <select
                  aria-label="Tamanho do texto"
                  value={profile.fontSize}
                  onChange={(e) =>
                    void onUpdateProfile({ fontSize: e.target.value as FontSizeOption })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  <option value="Pequeno" className="bg-white dark:bg-[#0d0d0d]">
                    Pequeno
                  </option>
                  <option value="Normal" className="bg-white dark:bg-[#0d0d0d]">
                    Normal
                  </option>
                  <option value="Grande" className="bg-white dark:bg-[#0d0d0d]">
                    Grande
                  </option>
                </select>
              }
            />
          </>
        )}

        {page === 'A tua TechAI' && (
          <>
            <SettingRow
              title="Estilo das respostas"
              desc="Como preferes que a TechAI responda"
              control={
                <select
                  aria-label="Estilo das respostas"
                  value={profile.responseStyle}
                  onChange={(e) =>
                    void onUpdateProfile({
                      responseStyle: e.target.value as ResponseStyleOption,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  {(['Equilibrado', 'Curto', 'Detalhado', 'Formal'] as ResponseStyleOption[]).map(
                    (s) => (
                      <option key={s} value={s} className="bg-white dark:bg-[#0d0d0d]">
                        {s}
                      </option>
                    )
                  )}
                </select>
              }
            />
            <SettingRow
              title="Idioma"
              desc="Idioma da interface e das respostas"
              control={
                <select
                  aria-label="Idioma"
                  value={profile.language}
                  onChange={(e) =>
                    void onUpdateProfile({
                      language: e.target.value as 'Português' | 'English',
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  <option value="Português" className="bg-white dark:bg-[#0d0d0d]">
                    Português
                  </option>
                  <option value="English" className="bg-white dark:bg-[#0d0d0d]">
                    English
                  </option>
                </select>
              }
            />
            <div className="py-4 border-b border-neutral-200 dark:border-white/[0.08] space-y-2">
              <label htmlFor="set-about" className="block text-sm font-medium">
                Sobre ti
              </label>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                O que a TechAI deve saber para personalizar respostas
              </div>
              <textarea
                id="set-about"
                rows={3}
                maxLength={500}
                value={aboutDraft}
                onChange={(e) => setAboutDraft(e.target.value)}
                placeholder="Ex.: Sou empreendedor digital e prefiro explicações com exemplos práticos."
                className="w-full p-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void onUpdateProfile({ aboutUser: aboutDraft })}
                  className="px-4 min-h-[36px] rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-medium hover:bg-neutral-800 dark:hover:bg-neutral-200"
                >
                  Guardar contexto
                </button>
              </div>
            </div>
          </>
        )}

        {page === 'Recursos' && (
          <>
            <SettingRow
              title="Pesquisa na web"
              desc="Procurar informação recente quando responder"
              control={
                <Toggle
                  label="Pesquisa na web"
                  checked={profile.features.webSearch}
                  onChange={(v) => toggleFeature('webSearch', v)}
                />
              }
            />
            <SettingRow
              title="Criar ficheiros"
              desc="Permitir guardar documentos e código na biblioteca"
              control={
                <Toggle
                  label="Criar ficheiros"
                  checked={profile.features.createFiles}
                  onChange={(v) => toggleFeature('createFiles', v)}
                />
              }
            />
            <SettingRow
              title="Memória"
              desc="Usar as notas de 'Sobre ti' nas conversas"
              control={
                <Toggle
                  label="Memória"
                  checked={profile.features.memory}
                  onChange={(v) => toggleFeature('memory', v)}
                />
              }
            />
            <SettingRow
              title="Voz"
              desc="Ativar ditado por microfone e leitura das respostas"
              control={
                <Toggle
                  label="Voz"
                  checked={profile.features.voice}
                  onChange={(v) => toggleFeature('voice', v)}
                />
              }
            />
          </>
        )}

        {page === 'Notificações' && (
          <>
            <SettingRow
              title="Respostas prontas"
              desc="Avisar quando uma tarefa longa terminar"
              control={
                <Toggle
                  label="Respostas prontas"
                  checked={profile.features.notifReady}
                  onChange={(v) => toggleFeature('notifReady', v)}
                />
              }
            />
            <SettingRow
              title="Novidades"
              desc="Novas funções da TechAI"
              control={
                <Toggle
                  label="Novidades"
                  checked={profile.features.notifNews}
                  onChange={(v) => toggleFeature('notifNews', v)}
                />
              }
            />
            <SettingRow
              title="E-mail"
              desc="Receber avisos por e-mail"
              control={
                <Toggle
                  label="E-mail"
                  checked={profile.features.notifEmail}
                  onChange={(v) => toggleFeature('notifEmail', v)}
                />
              }
            />
          </>
        )}

        {page === 'Privacidade' && (
          <>
            <SettingRow
              title="Melhorar a TechAI"
              desc="Preferência de partilha para melhoria do serviço"
              control={
                <Toggle
                  label="Melhorar a TechAI"
                  checked={profile.features.improveAI}
                  onChange={(v) => toggleFeature('improveAI', v)}
                />
              }
            />
            <SettingRow
              title="Exportar dados"
              desc="Descarregar uma cópia em JSON do teu perfil e conversas"
              control={
                <button
                  type="button"
                  onClick={onExportData}
                  className="min-h-[36px] px-3.5 rounded-xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#0d0d0d] text-xs font-medium inline-flex items-center gap-1.5 hover:border-black dark:hover:border-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar
                </button>
              }
            />
            <SettingRow
              title="Apagar histórico"
              desc="Remove todas as conversas guardadas na tua conta"
              control={
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[36px] px-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/20"
                >
                  Apagar
                </button>
              }
            />
          </>
        )}

        {page === 'Bem-estar' && (
          <>
            <SettingRow
              title="Lembrete de pausa"
              desc="Sugere fazer uma pausa após uso contínuo"
              control={
                <select
                  aria-label="Lembrete de pausa"
                  value={profile.breakReminder}
                  onChange={(e) =>
                    void onUpdateProfile({
                      breakReminder: e.target.value as BreakReminderOption,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  {(['Desligado', 'A cada 30 min', 'A cada hora'] as BreakReminderOption[]).map(
                    (b) => (
                      <option key={b} value={b} className="bg-white dark:bg-[#0d0d0d]">
                        {b}
                      </option>
                    )
                  )}
                </select>
              }
            />
            <SettingRow
              title="Horas de silêncio"
              desc="Sem avisos das 22h às 7h"
              control={
                <Toggle
                  label="Horas de silêncio"
                  checked={profile.features.quietHours}
                  onChange={(v) => toggleFeature('quietHours', v)}
                />
              }
            />
          </>
        )}

        {page === 'PluginsConfig' && (
          <div className="py-6 text-sm text-neutral-600 dark:text-neutral-400 flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-black dark:text-white" />
            <span>
              As ligações externas (Calendário, E-mail e Armazenamento) ainda estão em preparação.
              Podes acompanhá-las na secção Plugins.
            </span>
          </div>
        )}

        {page === 'CodeConfig' && (
          <>
            <SettingRow
              title="Blocos de código"
              desc="Destaque visual na sintaxe"
              control={
                <Toggle
                  label="Blocos de código"
                  checked={profile.features.codeHighlight}
                  onChange={(v) => toggleFeature('codeHighlight', v)}
                />
              }
            />
            <SettingRow
              title="Linguagem preferida"
              desc="Usada por omissão nos exemplos de código"
              control={
                <select
                  aria-label="Linguagem preferida"
                  value={profile.preferredCodeLang}
                  onChange={(e) =>
                    void onUpdateProfile({
                      preferredCodeLang: e.target.value as CodeLangOption,
                    })
                  }
                  className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-200 dark:border-white/12 text-xs"
                >
                  {(['Python', 'JavaScript', 'TypeScript', 'C#', 'HTML'] as CodeLangOption[]).map(
                    (l) => (
                      <option key={l} value={l} className="bg-white dark:bg-[#0d0d0d]">
                        {l}
                      </option>
                    )
                  )}
                </select>
              }
            />
          </>
        )}
      </div>

      {/* Inline Confirmation Modals */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="max-w-sm w-full rounded-2xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#000000] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Apagar todo o histórico?</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Esta ação remove todas as tuas conversas guardadas na Firebase e não pode ser desfeita.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-4 py-2 rounded-xl text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClear(false);
                  await onClearHistory();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                Apagar tudo
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="max-w-sm w-full rounded-2xl border border-neutral-200 dark:border-white/12 bg-white dark:bg-[#000000] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Eliminar a tua conta?</h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Todas as conversas e o perfil serão removidos permanentemente da TechAI.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl text-sm text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmDelete(false);
                  await onDeleteAccount();
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                Eliminar conta
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
