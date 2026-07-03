import { GraduationCap, Globe2, Radio, ShieldCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ApiStatusBadge } from '@/features/system/api-status-badge';
import { env } from '@/lib/env';

const FEATURES = [
  {
    icon: Globe2,
    title: 'Global by design',
    description: 'Multi-language, multi-timezone catalog built to serve millions of learners.',
  },
  {
    icon: Radio,
    title: 'Live classrooms',
    description: 'Real-time audio/video and chat powered by LiveKit and WebSockets.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure & compliant',
    description: 'JWT + refresh rotation, OTP, and fine-grained RBAC throughout.',
  },
] as const;

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="border-border border-b">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <GraduationCap className="text-primary size-6" />
            {env.appName}
          </div>
          <ApiStatusBadge />
        </div>
      </header>

      <section className="container py-24">
        <div className="mx-auto max-w-3xl text-center">
          <span className="bg-secondary text-secondary-foreground inline-block rounded-full px-4 py-1.5 text-sm font-medium">
            Phase 1 · Foundation
          </span>
          <h1 className="mt-6 text-balance text-5xl font-bold tracking-tight sm:text-6xl">
            Learn anything, from anywhere, at global scale.
          </h1>
          <p className="text-muted-foreground mt-6 text-pretty text-lg">
            An enterprise education platform engineered for reliability, security, and millions of
            concurrent learners — built on Next.js, NestJS, PostgreSQL, and Redis.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Button size="lg">Explore courses</Button>
            <Button size="lg" variant="outline">
              Become an instructor
            </Button>
          </div>
        </div>

        <div className="mx-auto mt-24 grid max-w-5xl gap-6 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="border-border bg-card rounded-xl border p-6 text-left">
              <Icon className="text-primary size-8" />
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="text-muted-foreground mt-2 text-sm">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-border border-t py-8">
        <div className="text-muted-foreground container text-center text-sm">
          © {new Date().getFullYear()} {env.appName}. Built for scale.
        </div>
      </footer>
    </main>
  );
}
