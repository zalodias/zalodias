import { checkBotId } from 'botid/server';
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function verifyTurnstile(token: string, ip: string | null) {
  const response = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    {
      method: 'POST',
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY!,
        response: token,
        ...(ip && { remoteip: ip }),
      }),
    },
  );
  const { success } = await response.json();
  return success === true;
}

export async function POST(request: NextRequest) {
  const { isBot } = await checkBotId();
  if (isBot) {
    return NextResponse.json({ error: 'Access denied.' }, { status: 403 });
  }

  const body = await request.json();

  if (
    typeof body.token !== 'string' ||
    !(await verifyTurnstile(
      body.token,
      request.headers.get('x-forwarded-for')?.split(',')[0] ?? null,
    ))
  ) {
    return NextResponse.json(
      { error: 'Verification failed. Please try again.' },
      { status: 403 },
    );
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { error: 'Please enter a valid email.' },
      { status: 400 },
    );
  }

  const audienceId = process.env.RESEND_AUDIENCE_ID;
  if (!audienceId) {
    return NextResponse.json(
      { error: 'Newsletter is not configured.' },
      { status: 500 },
    );
  }

  const { error: contactError } = await resend.contacts.create({
    email,
    audienceId,
    unsubscribed: false,
  });

  if (contactError) {
    return NextResponse.json(
      { error: 'Failed to subscribe. Please try again.' },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
