import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import Logo from '../components/layout/Logo';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/Form';
import { useAuth } from '../context/AuthContext';
import { useAction } from '../hooks/useAction';

export default function LoginPage() {
  const { user, login } = useAuth();
  const { busy, run } = useAction();
  const [form, setForm] = useState({ email: '', password: '' });

  if (user) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    await run(() => login(form));
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-sm rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={56} />
          <h1 className="mt-3 text-lg font-bold text-brand-800">Algérie Télécom</h1>
          <p className="text-sm text-gray-500">Système de gestion de stock</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Adresse e-mail" required>
            <Input
              type="email"
              autoComplete="username"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </Field>
          <Field label="Mot de passe" required>
            <Input
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Connexion…' : 'Se connecter'}
          </Button>
        </form>
      </div>
    </div>
  );
}
