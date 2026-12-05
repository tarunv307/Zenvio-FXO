import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

interface HealthIndicatorState {
  status: 'checking' | 'healthy' | 'local-only';
  checkedAt?: string;
  aiTextConfigured?: boolean;
  aiImageConfigured?: boolean;
}

export function Footer() {
  const currentYear = new Date().getFullYear();
  const [health, setHealth] = useState<HealthIndicatorState>({ status: 'checking' });

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data && data.ok) {
          setHealth({
            status: 'healthy',
            checkedAt: data.checkedAt,
            aiTextConfigured: Boolean(data.services?.aiText?.configured),
            aiImageConfigured: Boolean(data.services?.aiImage?.configured),
          });
        } else {
          setHealth({ status: 'local-only' });
        }
      })
      .catch(() => {
        if (active) setHealth({ status: 'local-only' });
      });
    return () => {
      active = false;
    };
  }, []);

  const links = {
    Tools: [
      { label: 'All Tools Directory', to: '/tools' },
      { label: 'PDF Tools', to: '/category/pdfkit' },
      { label: 'Image Tools', to: '/category/imagekit' },
      { label: 'Document Studio', to: '/document-studio' },
      { label: 'AI Tools', to: '/category/aikit' },
      { label: 'Developer Tools', to: '/category/devkit' },
      { label: 'QR Studio', to: '/tools/qr-studio' },
    ],
    'Govt Jobs': [
      { label: 'All Government Jobs', to: '/jobs' },
      { label: 'Central Government', to: '/jobs/central-government' },
      { label: 'Tamil Nadu Jobs', to: '/jobs/tamil-nadu' },
      { label: 'Railway Recruitment', to: '/jobs/railway' },
      { label: 'SSC Recruitment', to: '/jobs/ssc' },
      { label: 'UPSC Recruitment', to: '/jobs/upsc' },
      { label: 'Admit Cards & Results', to: '/jobs/admit-cards' },
    ],
    Company: [
      { label: 'About', to: '/about' },
      { label: 'Contact', to: '/contact' },
      { label: 'FAQ', to: '/faq' },
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Use', to: '/terms' },
    ],
  };

  return (
    <footer className="mt-auto bg-white border-t border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        {/* Top section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <circle cx="16" cy="16" r="15" fill="#2563EB"/>
                <path d="M9 10h14l-10 12h10" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span className="text-base font-black text-[#0F172A]">
                Zenvio <span className="text-[#2563EB]">FXO</span>
              </span>
            </div>
            <p className="text-sm text-[#64748B] leading-relaxed max-w-xs">
              A free collection of browser-based tools for images, PDFs, documents, development, and productivity.
              Your files never leave your device.
            </p>
          </div>

          {/* Links */}
          {Object.entries(links).map(([section, items]) => (
            <div key={section}>
              <h3 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-3">{section}</h3>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sm text-[#475569] hover:text-[#2563EB] transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Privacy & Live Health statement */}
        <div className="border-t border-[#E2E8F0] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
            <span>© {currentYear} Zenvio FXO. All rights reserved.</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-[#E2E8F0] text-[11px]">
              <span
                className={`size-2 rounded-full ${
                  health.status === 'healthy'
                    ? 'bg-emerald-500'
                    : health.status === 'checking'
                    ? 'bg-blue-400 animate-pulse'
                    : 'bg-amber-500'
                }`}
              />
              {health.status === 'healthy' && health.checkedAt
                ? `System Online • Checked ${new Date(health.checkedAt).toLocaleTimeString('en-IN')}`
                : health.status === 'checking'
                ? 'Checking backend health…'
                : 'Client-Side Browser Mode (API Offline)'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#1D4ED8] bg-[#EFF6FF] border border-blue-100 rounded-full px-3 py-1 font-medium">
            <svg className="size-3 text-[#2563EB]" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944A11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Files processed in your browser — never uploaded
          </div>
        </div>
      </div>
    </footer>
  );
}
