import { ExternalLink, Loader2, LogOut, MailCheck, RefreshCw, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth, useToast } from '../hooks/useAppContext';
import { getAuthErrorMessage, resendVerificationEmail } from '../services/authService';

/** Pantalla que bloquea el acceso hasta que el correo de una cuenta con contraseña esté verificado. */
export default function VerifyEmailGate() {
  const { user, refreshUser, logout } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const isGmail = /@(gmail|googlemail)\.com$/i.test(user.email ?? '');

  // Detecta solo que ya hiciste clic en el enlace del correo (revisa cada 4 segundos).
  useEffect(() => {
    const id = setInterval(() => {
      refreshUser().catch(() => {});
    }, 4000);
    return () => clearInterval(id);
  }, [refreshUser]);

  const run = async (action, onOk) => {
    setBusy(true);
    try {
      await action();
      onOk?.();
    } catch (error) {
      toast.error('No se pudo completar', getAuthErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = () => run(resendVerificationEmail, () => toast.info('Correo enviado', `Revisa la bandeja de ${user.email} (y la carpeta de spam).`));
  const handleRefresh = () =>
    run(refreshUser, () => {
      if (!user.emailVerified) toast.info('Aún sin verificar', 'Abre el enlace del correo y vuelve a intentarlo.');
    });

  return (
    <div className="flex min-h-svh items-center justify-center bg-paper px-5">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-8 shadow-[var(--shadow-soft)]">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-paper"><MailCheck className="h-6 w-6" /></span>
        <h1 className="mt-5 text-3xl font-semibold text-ink">Verifica tu correo</h1>
        <p className="mt-2 text-ink-soft">
          Enviamos un enlace de verificación a <strong className="text-ink">{user.email}</strong>. Debes confirmarlo para acceder a la biblioteca.
        </p>
        <p className="mt-3 text-sm text-ink-muted">Abre el correo y pulsa el enlace <b>Verify email</b>. Si no lo ves, revisa Spam. Esta pantalla avanza sola al verificarlo.</p>
        <div className="mt-6 flex flex-col gap-2">
          {isGmail && (
            <a href="https://mail.google.com" target="_blank" rel="noopener noreferrer" className="btn-accent w-full !py-2.5">
              <ExternalLink className="h-4 w-4" /> Abrir Gmail
            </a>
          )}
          <button type="button" onClick={handleRefresh} disabled={busy} className="btn-primary w-full !py-2.5">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Ya verifiqué mi correo
          </button>
          <button type="button" onClick={handleResend} disabled={busy} className="btn-ghost w-full !py-2.5">
            <Send className="h-4 w-4" /> Reenviar correo
          </button>
          <button type="button" onClick={logout} className="mt-1 flex items-center justify-center gap-2 text-sm font-medium text-ink-soft hover:text-ink">
            <LogOut className="h-4 w-4" /> Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
