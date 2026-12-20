type FeedbackInput = {
  rating?: unknown;
  experience?: unknown;
  section?: unknown;
  recommend?: unknown;
  message?: unknown;
  email?: unknown;
  website?: unknown;
};

const requestCounts = new Map<string, { count: number; resetAt: number }>();

function textValue(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export async function submitFeedback(input: FeedbackInput, clientId: string) {
  const now = Date.now();
  const current = requestCounts.get(clientId);
  if (current && current.resetAt > now && current.count >= 5) {
    return { status: 429, body: { ok: false, error: 'Too many submissions. Please try again later.' } };
  }
  requestCounts.set(clientId, current && current.resetAt > now
    ? { count: current.count + 1, resetAt: current.resetAt }
    : { count: 1, resetAt: now + 10 * 60 * 1000 });

  // Honeypot: silently accept automated form fills without storing them.
  if (textValue(input.website, 200)) {
    return { status: 200, body: { ok: true, emailSent: false } };
  }

  const rating = Number(input.rating);
  const experience = textValue(input.experience, 40);
  const section = textValue(input.section, 80);
  const recommend = textValue(input.recommend, 20);
  const message = textValue(input.message, 2000);
  const email = textValue(input.email, 254).toLowerCase();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
      !['Excellent', 'Good', 'Average', 'Needs improvement'].includes(experience) ||
      !['PDF Tools', 'Image Tools', 'Government Jobs Portal', 'Converters', 'Developer Tools', 'Other Tools'].includes(section) ||
      !['Yes', 'Maybe', 'No'].includes(recommend) || message.length < 5) {
    return { status: 400, body: { ok: false, error: 'Please complete the feedback form with valid details.' } };
  }
  if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    return { status: 400, body: { ok: false, error: 'Please enter a valid email address.' } };
  }

  const sheetsUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const sheetsSecret = process.env.GOOGLE_SHEETS_WEBHOOK_SECRET;
  if (!sheetsUrl || !sheetsSecret) {
    return { status: 503, body: { ok: false, error: 'Feedback is not connected yet. Please try again later.' } };
  }

  let sheetResponse: Response;
  try {
    sheetResponse = await fetch(sheetsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: sheetsSecret,
        feedback: {
          submittedAt: new Date().toISOString(),
          rating,
          experience,
          section,
          recommend,
          message,
          email: email || '',
        },
      }),
    });
  } catch (error) {
    console.error('Google Sheets request failed:', error);
    return { status: 502, body: { ok: false, error: 'We could not save your feedback right now. Please try again.' } };
  }

  const sheetResult = await sheetResponse.json().catch(() => ({})) as { ok?: boolean };
  if (!sheetResponse.ok || !sheetResult.ok) {
    console.error('Google Sheets insert failed:', sheetResponse.status);
    return { status: 502, body: { ok: false, error: 'We could not save your feedback right now. Please try again.' } };
  }

  let emailSent = false;
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (email && resendKey && fromEmail) {
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: 'Thank you for your feedback – Zenvio FXO',
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a;line-height:1.6"><div style="padding:28px;border:1px solid #e2e8f0;border-radius:16px"><p style="font-size:13px;font-weight:700;letter-spacing:1px;color:#2563eb">ZENVIO FXO</p><h1 style="font-size:24px;margin:12px 0">Thank you for your feedback!</h1><p>We’ve received your review and appreciate you taking the time to help us improve Zenvio FXO.</p><p>Your suggestions help us make our tools and experience better for everyone.</p><p style="margin-top:28px">Best regards,<br><strong>Team Zenvio FXO</strong></p><a href="https://zenvio-fxo.vercel.app/" style="display:inline-block;margin-top:12px;padding:11px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:9px">Explore Zenvio FXO</a></div></div>`,
      }),
    });
    emailSent = emailResponse.ok;
    if (!emailSent) {
      const detail = await emailResponse.text().catch(() => '');
      console.error('Feedback thank-you email failed:', emailResponse.status, detail.slice(0, 300));
    }
  }

  return { status: 200, body: { ok: true, emailSent } };
}
