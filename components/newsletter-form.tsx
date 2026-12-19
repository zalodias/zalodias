'use client';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import Script from 'next/script';
import { useRef, useState } from 'react';

interface Turnstile {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      appearance: 'interaction-only';
      callback: (token: string) => void;
      'expired-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile: Turnstile;
  }
}

type Status = 'idle' | 'loading' | 'success' | 'error';

export function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [token, setToken] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string>(null);

  function handleTurnstileReady() {
    if (widgetRef.current) window.turnstile.remove(widgetRef.current);
    widgetRef.current = window.turnstile.render(containerRef.current!, {
      sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
      appearance: 'interaction-only',
      callback: setToken,
      'expired-callback': () => setToken(''),
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('loading');
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, token }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? 'Something went wrong.');
      }

      setStatus('success');
      setSuccessMessage("You're subscribed. Talk soon!");
      setEmail('');
    } catch (error) {
      setStatus('error');
      setErrorMessage(
        error instanceof Error ? error.message : 'Something went wrong.',
      );
      setToken('');
      window.turnstile.reset(widgetRef.current!);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-title-medium-strong">Newsletter</h2>
      <p className="text-foreground-neutral-faded">
        {status === 'success'
          ? successMessage
          : "I share what I'm working on, new posts, and resources — once a month."}
      </p>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={handleTurnstileReady}
      />
      {status !== 'success' && (
        <div className="mt-4 flex flex-col gap-3">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => status === 'error' && setStatus('idle')}
              placeholder="your@email.com"
              disabled={status === 'loading'}
              className={cn(
                status === 'error' && 'border-border-negative-default',
              )}
            />
            <button
              type="submit"
              disabled={status === 'loading' || !token}
              className="bg-background-neutral-inverse text-foreground-neutral-inverse text-body-large-subtle rounded-lg px-5 py-3 transition hover:opacity-90 disabled:opacity-50"
            >
              {status === 'loading' ? 'Subscribing…' : 'Subscribe'}
            </button>
          </form>
          <div ref={containerRef} />
          <div
            className={cn(
              'grid transition-all',
              status === 'error' ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
            )}
          >
            <p className="text-body-medium-subtle text-foreground-negative-default overflow-hidden ps-0.5">
              {errorMessage}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
