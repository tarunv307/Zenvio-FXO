import React, { useState } from 'react';
import { CheckCircle2, Loader2, Star, X } from 'lucide-react';

type FeedbackPayload = {
  rating: number;
  experience: string;
  section: string;
  recommend: string;
  message: string;
  email: string;
  website: string;
};

const initialForm: FeedbackPayload = {
  rating: 5,
  experience: 'Excellent',
  section: 'PDF Tools',
  recommend: 'Yes',
  message: '',
  email: '',
  website: '',
};

export function FeedbackForm() {
  const [form, setForm] = useState<FeedbackPayload>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [thankYouOpen, setThankYouOpen] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');

  const update = <K extends keyof FeedbackPayload>(key: K, value: FeedbackPayload[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setSubmitting(true);

    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'We could not submit your feedback. Please try again.');
      }

      setEmailSent(Boolean(result.emailSent));
      setSubmittedEmail(form.email);
      setThankYouOpen(true);
      setForm(initialForm);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-100 px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
            Zenvio FXO feedback
          </span>
          <h2 className="mt-3 text-xl font-bold text-[#0F172A]">Share your experience</h2>
          <p className="mt-1 text-sm text-[#64748B]">Your review helps us make Zenvio FXO better for everyone.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-2">How would you rate Zenvio FXO?</label>
            <div className="flex items-center gap-2" role="radiogroup" aria-label="Website rating">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  role="radio"
                  aria-checked={form.rating === rating}
                  aria-label={`${rating} out of 5 stars`}
                  onClick={() => update('rating', rating)}
                  className={`size-11 rounded-xl border flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2 ${
                    form.rating >= rating
                      ? 'bg-[#EFF6FF] border-blue-200 text-[#2563EB]'
                      : 'bg-white border-[#E2E8F0] text-[#94A3B8]'
                  }`}
                >
                  <Star className={`size-5 ${form.rating >= rating ? 'fill-current' : ''}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="feedback-experience" className="block text-sm font-semibold text-[#0F172A] mb-2">Overall experience</label>
              <select id="feedback-experience" value={form.experience} onChange={(e) => update('experience', e.target.value)} className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100">
                <option>Excellent</option><option>Good</option><option>Average</option><option>Needs improvement</option>
              </select>
            </div>
            <div>
              <label htmlFor="feedback-section" className="block text-sm font-semibold text-[#0F172A] mb-2">Which section did you use?</label>
              <select id="feedback-section" value={form.section} onChange={(e) => update('section', e.target.value)} className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100">
                <option>PDF Tools</option><option>Image Tools</option><option>Government Jobs Portal</option><option>Converters</option><option>Developer Tools</option><option>Other Tools</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="feedback-recommend" className="block text-sm font-semibold text-[#0F172A] mb-2">Would you recommend Zenvio FXO?</label>
            <select id="feedback-recommend" value={form.recommend} onChange={(e) => update('recommend', e.target.value)} className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100">
              <option>Yes</option><option>Maybe</option><option>No</option>
            </select>
          </div>

          <div>
            <label htmlFor="feedback-message" className="block text-sm font-semibold text-[#0F172A] mb-2">Your feedback or suggestions</label>
            <textarea id="feedback-message" required minLength={5} maxLength={2000} value={form.message} onChange={(e) => update('message', e.target.value)} rows={4} placeholder="What worked well? What should we improve?" className="w-full resize-y rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100" />
            <p className="mt-1 text-right text-xs text-[#94A3B8]">{form.message.length}/2000</p>
          </div>

          <div>
            <label htmlFor="feedback-email" className="block text-sm font-semibold text-[#0F172A] mb-2">Email for your thank-you note <span className="font-normal text-[#64748B]">(optional)</span></label>
            <input id="feedback-email" type="email" maxLength={254} value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100" />
            <p className="mt-1 text-xs text-[#64748B]">If you add your email, we’ll send a confirmation message after submission.</p>
          </div>

          <div className="hidden" aria-hidden="true">
            <label htmlFor="feedback-website">Leave this field empty</label>
            <input id="feedback-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => update('website', e.target.value)} />
          </div>

          {notice && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{notice}</p>}

          <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? <><Loader2 className="size-4 animate-spin" /> Submitting…</> : 'Submit feedback'}
          </button>
          <p className="text-center text-xs text-[#94A3B8]">Please don’t include passwords or other sensitive information.</p>
        </form>
      </section>

      {thankYouOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setThankYouOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="feedback-thanks-title" className="relative w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-7 text-center shadow-2xl">
            <button type="button" aria-label="Close thank-you message" onClick={() => setThankYouOpen(false)} className="absolute right-4 top-4 rounded-lg p-2 text-[#64748B] hover:bg-slate-100"><X className="size-4" /></button>
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="size-8" /></div>
            <h2 id="feedback-thanks-title" className="mt-4 text-2xl font-black text-[#0F172A]">Thank you!</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">Your feedback has been received. It helps us improve Zenvio FXO for everyone.</p>
            {submittedEmail && emailSent && <p className="mt-3 text-sm font-medium text-[#1D4ED8]">A thank-you email has been sent to {submittedEmail}.</p>}
            <button type="button" onClick={() => setThankYouOpen(false)} className="mt-6 w-full rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8]">Done</button>
            <p className="mt-3 text-xs text-[#94A3B8]">— Team Zenvio FXO</p>
          </div>
        </div>
      )}
    </>
  );
}
