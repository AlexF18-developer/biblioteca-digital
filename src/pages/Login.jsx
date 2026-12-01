import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Eye, EyeOff, Loader2, LogIn, UserPlus } from 'lucide-react';
import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import bannerUrl from '../assets/banner-editorial.svg';
import { AppleIcon, GithubIcon, GoogleIcon, MicrosoftIcon } from '../components/BrandIcons';
import { FullScreenLoader } from '../components/ProtectedRoute';
import { useAuth, useToast } from '../hooks/useAppContext';
import { IDLE_LOGOUT_FLAG } from '../hooks/useIdleLogout';
import {
  PROVIDER_IDS,
  getAuthErrorMessage,
  loginWithEmail,
  loginWithProvider,
  registerWithEmail,
  resetPassword,
} from '../services/authService';
import { EXTRA_PROVIDERS_ENABLED } from '../utils/featureFlags';
import { formatRemaining, loginGuard } from '../utils/loginGuard';
import { evaluatePassword } from '../utils/passwordPolicy';

const OAUTH_BUTTONS = [
  { id: PROVIDER_IDS.GITHUB, label: 'GitHub', icon: GithubIcon },
  { id: PROVIDER_IDS.MICROSOFT, label: 'Microsoft', icon: MicrosoftIcon },
  { id: PROVIDER_IDS.APPLE, label: 'Apple', icon: AppleIcon },
];

function PasswordChecklist({ password, context }) {
  const { results, score } = evaluatePassword(password, context);
  return (
    <div className="rounded-xl border border-line bg-paper/60 p-3" aria-live="polite">
      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${score * 100}%` }} />
      </div>
      <ul className="grid gap-1 text-xs sm:grid-cols-2">
        {results.map(({ id, label, ok }) => (
          <li key={id} className={`flex items-center gap-1.5 ${ok ? 'text-ink' : 'text-ink-muted'}`}>
            {ok ? <Check className="h-3.5 w-3.5 text-accent" /> : <X className="h-3.5 w-3.5" />} {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmailPanel({ busy, run }) {
  const toast = useToast();
  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ nombreCompleto: '', email: '', password: '' });
  const isRegister = mode === 'register';
  const [lockMs, setLockMs] = useState(0);

  // Cuenta regresiva del bloqueo temporal por intentos fallidos.
  useEffect(() => {
    if (isRegister || !form.email) return undefined;
    const tick = () => setLockMs(loginGuard.getLockRemainingMs(form.email));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [form.email, isRegister, busy]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    run(async () => {
      if (isRegister) {
        await registerWithEmail(form);
        toast.success('Cuenta creada', 'Te enviamos un correo para verificar tu dirección.');
      } else {
        await loginWithEmail(form);
      }
    });
  };

  const handleReset = () =>
    run(async () => {
      await resetPassword(form.email);
      toast.info('Revisa tu correo', `Enviamos un enlace de recuperación a ${form.email.trim()}.`);
    });

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <AnimatePresence initial={false}>
        {isRegister && (
          <motion.label initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="block overflow-hidden">
            <span className="label">Nombre completo</span>
            <input className="input" value={form.nombreCompleto} onChange={update('nombreCompleto')} placeholder="Ana Torres" autoComplete="name" />
          </motion.label>
        )}
      </AnimatePresence>
      <label className="block">
        <span className="label">Correo electrónico</span>
        <input className="input" type="email" value={form.email} onChange={update('email')} placeholder="tu@correo.com" autoComplete="email" />
      </label>
      <label className="block">
        <span className="label">Contraseña</span>
        <div className="relative">
          <input
            className="input !pr-10"
            type={showPassword ? 'text' : 'password'}
            value={form.password}
            onChange={update('password')}
            placeholder={isRegister ? 'Mínimo 12 caracteres' : '••••••••'}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1.5 text-ink-muted hover:text-ink" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </label>
      {isRegister && form.password && <PasswordChecklist password={form.password} context={{ email: form.email, nombreCompleto: form.nombreCompleto }} />}
      {!isRegister && lockMs > 0 && (
        <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          Acceso bloqueado por intentos fallidos. Disponible en {formatRemaining(lockMs)}.
        </p>
      )}
      {!isRegister && (
        <button type="button" onClick={handleReset} disabled={busy} className="self-end text-xs font-medium text-accent hover:underline">
          ¿Olvidaste tu contraseña?
        </button>
      )}
      <button type="submit" disabled={busy || (!isRegister && lockMs > 0)} className="btn-primary mt-1 w-full !py-2.5">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isRegister ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
        {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
      </button>
      <p className="text-center text-sm text-ink-soft">
        {isRegister ? '¿Ya tienes cuenta?' : '¿Eres nuevo?'}{' '}
        <button type="button" onClick={() => setMode(isRegister ? 'login' : 'register')} className="font-semibold text-accent hover:underline">
          {isRegister ? 'Inicia sesión' : 'Crea una cuenta'}
        </button>
      </p>
    </form>
  );
}

export default function Login() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Aviso si la sesión se cerró por inactividad.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(IDLE_LOGOUT_FLAG)) {
        sessionStorage.removeItem(IDLE_LOGOUT_FLAG);
        toast.info('Sesión cerrada por inactividad', 'Por seguridad cerramos tu sesión. Vuelve a ingresar.');
      }
    } catch {
      // sessionStorage no disponible
    }
  }, [toast]);

  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to={location.state?.from ?? '/catalogo'} replace />;

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleProvider = (providerId) => run(() => loginWithProvider(providerId));

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-paper-2 p-12 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-paper"><BookOpen className="h-5 w-5" /></span>
          <span className="font-serif text-2xl font-semibold text-ink">Books &amp; Pages</span>
        </div>
        <motion.img src={bannerUrl} alt="" aria-hidden="true" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="mx-auto w-full max-w-xl" />
        <motion.blockquote initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
          <p className="font-serif text-3xl leading-snug text-ink">
            Cada libro prestado es una historia que sigue viajando.
          </p>
          <footer className="mt-3 text-sm text-ink-muted">Catálogo, lectores y préstamos en un solo lugar.</footer>
        </motion.blockquote>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-paper"><BookOpen className="h-5 w-5" /></span>
          </div>
          <h1 className="text-4xl font-semibold text-ink">Bienvenido de vuelta</h1>
          <p className="mt-2 text-ink-soft">Ingresa para gestionar el catálogo, los lectores y los préstamos.</p>

          <button type="button" onClick={() => handleProvider(PROVIDER_IDS.GOOGLE)} disabled={busy} className="btn-ghost mt-8 w-full !py-3 !text-[15px] shadow-[var(--shadow-soft)]">
            <GoogleIcon className="h-5 w-5" /> Continuar con Google
          </button>
          {EXTRA_PROVIDERS_ENABLED && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {OAUTH_BUTTONS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => handleProvider(id)} disabled={busy} className="btn-ghost !rounded-xl !px-2 !py-2.5" title={`Continuar con ${label}`}>
                  <Icon className="h-4 w-4" /> <span className="text-xs sm:text-sm">{label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-ink-muted">
            <span className="h-px flex-1 bg-line" /> o con tu correo <span className="h-px flex-1 bg-line" />
          </div>

          <EmailPanel busy={busy} run={run} />

          <AnimatePresence>
            {error && (
              <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger" role="alert">
                {error}
              </motion.p>
            )}
          </AnimatePresence>

        </motion.div>
      </main>
    </div>
  );
}
