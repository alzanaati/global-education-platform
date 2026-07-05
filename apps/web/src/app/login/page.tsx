'use client';

import type { LoginResponse } from '@gep/types';
import { Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApiClientError, apiFetch } from '@/lib/api-client';
import { setStoredToken } from '@/lib/auth-store';

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setStoredToken(res.tokens.accessToken);
      router.push(next);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'تعذّر تسجيل الدخول، تحقّق من بياناتك.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="border-border bg-card w-full max-w-sm space-y-4 rounded-xl border p-6 shadow-sm"
    >
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">تسجيل الدخول</h1>
        <p className="text-muted-foreground text-sm">ادخل للانضمام إلى الفصول المباشرة.</p>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="email">
          البريد الإلكتروني
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium" htmlFor="password">
          كلمة المرور
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />}
        دخول
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4" dir="rtl">
      <Suspense fallback={<Loader2 className="text-muted-foreground size-6 animate-spin" />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
