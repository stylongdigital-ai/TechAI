import { useState, useRef, type FormEvent, type ChangeEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { BrandLogo } from './BrandLogo';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthViewProps {
  onAuthComplete: (user: User, preferredName?: string, localPhotoDataUrl?: string) => void;
  initialMode?: 'login' | 'signup';
}

function mapFirebaseAuthError(error: unknown): { message: string; isProviderDisabled?: boolean } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return { message: 'A janela de seleção de conta Google foi fechada antes de concluir.' };
    case 'auth/cancelled-popup-request':
      return { message: 'Pedido de início de sessão cancelado. Tenta novamente.' };
    case 'auth/popup-blocked':
      return {
        message:
          'O navegador bloqueou a janela do Google. Permite pop-ups para este site e tenta novamente.',
      };
    case 'auth/operation-not-allowed':
      return {
        message:
          'O método de e-mail e palavra-passe ainda não está ativado na Consola Firebase. Podes usar "Continuar com Google" já disponível, ou ativar E-mail/Palavra-passe em Authentication > Sign-in method.',
        isProviderDisabled: true,
      };
    case 'auth/invalid-email':
      return { message: 'O endereço de e-mail não é válido.' };
    case 'auth/email-already-in-use':
      return { message: 'Este e-mail já tem conta criada. Muda para o separador "Iniciar sessão".' };
    case 'auth/weak-password':
      return { message: 'A palavra-passe é demasiado fraca. Usa pelo menos 6 caracteres.' };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { message: 'E-mail ou palavra-passe incorretos. Verifica os dados e tenta novamente.' };
    case 'auth/too-many-requests':
      return {
        message: 'Demasiadas tentativas seguidas. Aguarda alguns minutos antes de tentar novamente.',
      };
    case 'auth/network-request-failed':
      return { message: 'Sem ligação à rede. Verifica a tua internet e tenta novamente.' };
    default:
      return {
        message: 'Não foi possível concluir a autenticação. Tenta novamente.',
      };
  }
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  if (!password) return { score: 0, label: '', color: '' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Fraca', color: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Razoável', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Boa', color: 'bg-neutral-500 dark:bg-neutral-300' };
  return { score: 4, label: 'Forte', color: 'bg-black dark:bg-white' };
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthView({ onAuthComplete, initialMode = 'login' }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [photoPreview, setPhotoPreview] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [visualFailed, setVisualFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = loadingGoogle || loadingSubmit;
  const strength = getPasswordStrength(password);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Escolhe uma imagem até 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoadingGoogle(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      onAuthComplete(result.user);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setErrorMsg(mapped.message);
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (mode === 'reset') {
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMsg('Introduz um e-mail válido para recuperar a palavra-passe.');
        return;
      }
      setLoadingSubmit(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfoMsg(
          'Enviámos um e-mail com instruções para redefinir a tua palavra-passe. Verifica também a pasta de spam.'
        );
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err).message);
      } finally {
        setLoadingSubmit(false);
      }
      return;
    }

    if (mode === 'signup' && cleanName.length < 2) {
      setErrorMsg('Escreve o teu nome completo ou como queres que a TechAI te chame.');
      return;
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Introduz um endereço de e-mail válido.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('A palavra-passe deve ter pelo menos 6 caracteres.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg('As palavras-passe não coincidem.');
      return;
    }

    setLoadingSubmit(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification email optional fallback
        }
        onAuthComplete(cred.user, cleanName, photoPreview || undefined);
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        onAuthComplete(cred.user);
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err).message);
    } finally {
      setLoadingSubmit(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-[#ffffff] dark:bg-[#000000] text-[#000000] dark:text-[#ffffff]">
      {/* Desktop Showcase Panel */}
      <aside className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#000000] flex-col justify-between p-12">
        {!visualFailed ? (
          <img
            src="/src/assets/images/techai_auth_visual_1797895385321.jpg"
            alt="Prismas de vidro escuro refletindo luz azul e índigo"
            referrerPolicy="no-referrer"
            onError={() => setVisualFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-75 grayscale contrast-115"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 28% 24%, rgba(255,255,255,0.18), transparent 55%), radial-gradient(circle at 75% 78%, rgba(255,255,255,0.08), transparent 60%), #000000',
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/45 to-[#000000]/55" />

        <div className="relative z-10">
          <BrandLogo size="lg" inverted />
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <h2 className="font-display text-4xl font-semibold leading-[1.15] tracking-tight text-white [text-wrap:balance]">
            Tecnologia que fala a tua língua
          </h2>
          <p className="text-base leading-relaxed text-neutral-300">
            Tira dúvidas, estuda, escreve, explora ideias e programa com o assistente da Stylong
            Digital — sincronizado na tua conta Google em qualquer dispositivo.
          </p>
          <div className="pt-4 border-t border-white/15 flex items-center gap-4 text-xs text-neutral-300">
            <span>Stylong Digital</span>
            <span aria-hidden="true">·</span>
            <span>Conversas sincronizadas</span>
            <span aria-hidden="true">·</span>
            <span>IA em tempo real</span>
          </div>
        </div>
      </aside>

      {/* Auth Form Panel */}
      <section className="lg:col-span-6 flex items-center justify-center p-5 sm:p-10 overflow-y-auto">
        <div className="w-full max-w-[420px] py-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex justify-center mb-7">
            <BrandLogo size="lg" />
          </div>

          <div className="mb-7 text-center lg:text-left">
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-tight mb-2">
              {mode === 'login'
                ? 'Bem-vindo de volta'
                : mode === 'signup'
                  ? 'Cria a tua conta TechAI'
                  : 'Recuperar palavra-passe'}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {mode === 'login'
                ? 'Escolhe a tua conta Google ou entra com o teu e-mail.'
                : mode === 'signup'
                  ? 'Entra em segundos com Google ou regista um e-mail.'
                  : 'Enviamos um link seguro para redefinires o teu acesso.'}
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label="Modo de autenticação"
              className="grid grid-cols-2 p-1 rounded-xl bg-neutral-200/75 dark:bg-white/[0.06] border border-neutral-200/80 dark:border-white/10 mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[42px] rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#171717] text-[#000000] dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#000000] dark:hover:text-white'
                }`}
              >
                Iniciar sessão
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`min-h-[42px] rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#171717] text-[#000000] dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#000000] dark:hover:text-white'
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          {/* Google Sign-In (Primary Recommended Option with Account Picker) */}
          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isBusy}
                className="w-full min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#0f0f0f] text-[#000000] dark:text-[#ffffff] border border-neutral-300 dark:border-white/15 hover:bg-neutral-50 dark:hover:bg-[#1a1a1a] active:scale-[0.99] transition-all flex items-center justify-center gap-3 font-medium text-sm shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loadingGoogle ? (
                  <Loader2 className="w-5 h-5 animate-spin text-black dark:text-white" />
                ) : (
                  <GoogleIcon />
                )}
                <span>{loadingGoogle ? 'A abrir contas Google...' : 'Continuar com Google'}</span>
              </button>
              <p className="mt-2 text-center text-xs text-neutral-500 dark:text-neutral-400">
                Mostra as contas Google disponíveis no teu telemóvel ou navegador.
              </p>

              <div className="my-6 flex items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                <div className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
                <span>ou com e-mail</span>
                <div className="h-px flex-1 bg-neutral-200 dark:bg-white/10" />
              </div>
            </>
          )}

          {/* Back link from Reset */}
          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="mb-5 inline-flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-400 hover:text-[#000000] dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar ao início de sessão
            </button>
          )}

          {/* Auth Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <>
                {/* Optional Profile Photo Picker */}
                <div className="flex items-center gap-4 pb-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-14 h-14 rounded-full border border-dashed border-neutral-300 dark:border-white/20 bg-neutral-100 dark:bg-white/[0.04] hover:border-black dark:hover:border-white transition-colors flex items-center justify-center overflow-hidden shrink-0"
                    aria-label="Escolher foto de perfil"
                  >
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Pré-visualização do perfil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Camera className="w-5 h-5 text-neutral-500 dark:text-neutral-400" />
                    )}
                  </button>
                  <div className="text-left">
                    <div className="text-sm font-medium">Foto de perfil (opcional)</div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs text-black dark:text-white hover:underline mt-0.5"
                    >
                      {photoPreview ? 'Alterar imagem' : 'Carregar do dispositivo'}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePhotoChange}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Nome
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Ana Silva"
                      className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-300 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@exemplo.com"
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-300 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Palavra-passe
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs text-black dark:text-white hover:underline"
                    >
                      Esqueceste a palavra-passe?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full min-h-[46px] pl-10 pr-11 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-300 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {mode === 'signup' && password.length > 0 && (
                  <div className="pt-1 flex items-center gap-2">
                    <div className="flex-1 grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-full transition-colors ${
                            step <= strength.score
                              ? strength.color
                              : 'bg-neutral-200 dark:bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 min-w-[54px] text-right">
                      {strength.label}
                    </span>
                  </div>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-confirm" className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Confirmar palavra-passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repete a palavra-passe"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#0d0d0d] border border-neutral-300 dark:border-white/12 text-sm focus:border-black dark:focus:border-white focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-300 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/15 dark:border-white/20 text-black dark:text-white text-xs leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full min-h-[48px] px-4 rounded-xl bg-black hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 active:scale-[0.99] text-white dark:text-black text-sm font-medium transition-all flex items-center justify-center gap-2 shadow-sm shadow-black/20 dark:shadow-white/10 disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {loadingSubmit && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login'
                ? 'Iniciar sessão'
                : mode === 'signup'
                  ? 'Criar conta'
                  : 'Enviar link de recuperação'}
            </button>
          </form>

          {/* Footer Switch Link */}
          {mode !== 'reset' && (
            <p className="mt-6 text-center text-xs text-neutral-600 dark:text-neutral-400">
              {mode === 'login' ? 'Ainda não tens conta? ' : 'Já tens uma conta? '}
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                className="font-medium text-black dark:text-white hover:underline"
              >
                {mode === 'login' ? 'Criar conta agora' : 'Iniciar sessão'}
              </button>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
