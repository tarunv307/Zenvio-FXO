import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { Header } from '../components/layout/Header';
import { CurvedVideoCarousel } from '../components/home/CurvedVideoCarousel';
import { AuthProvider } from '../context/AuthContext';

describe('HomePage — Reelmark-Inspired Zenvio Hero Redesign', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ok: true,
            jobs: [],
            sources: [],
            lastSyncedAt: '2026-12-05T12:00:00Z',
            dataMode: 'unavailable',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Header with Logo, nav links, and Sign In / Sign Up links', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <Header />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('link', { name: /Zenvio FXO — Home/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Tools$/i })).toHaveAttribute('href', '/tools');
    expect(screen.getByRole('link', { name: /Government Jobs/i })).toHaveAttribute('href', '/jobs');
    expect(screen.getAllByRole('link', { name: /Sign Up/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: /Sign In/i })).toHaveAttribute('href', '/auth/sign-in');
  });

  it('renders Zenvio blue hero badge, Inter Tight headline, supporting text, carousel, and Explore All Tools CTA', () => {
    render(
      <AuthProvider>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByText(/Your All-in-One Digital Toolkit/i)).toBeInTheDocument();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/Every Tool\./i);
    expect(h1).toHaveTextContent(/One Platform\./i);
    expect(h1.className).toContain('font-display');
    expect(h1.className).toContain('text-[42px]');

    expect(
      screen.getByText(/Powerful tools for PDFs, images, AI, documents, and more/i)
    ).toBeInTheDocument();

    const ctaLink = screen.getByRole('link', { name: /Explore All Tools/i });
    expect(ctaLink).toHaveAttribute('href', '/tools');
    expect(ctaLink.className).toContain('bg-[#2563EB]');

    // Hand-drawn Zenvio blue annotations
    expect(screen.getByText('One platform')).toBeInTheDocument();
    expect(screen.getByText('Create more')).toBeInTheDocument();
    expect(screen.getByText('Explore tools')).toBeInTheDocument();

    // Preserved homepage sections
    expect(screen.getByRole('heading', { name: /Document Studio/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /AI Image Tools/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Government Jobs & Notifications/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Browse by Category/i })).toBeInTheDocument();
  });

  it('renders 10 curved carousel cards, auto-scrolls via RAF, and handles pointer drag + momentum', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    render(
      <MemoryRouter>
        <CurvedVideoCarousel />
      </MemoryRouter>
    );

    const region = screen.getByRole('region', { name: /Zenvio FXO featured tools showcase/i });
    expect(region.className).toContain('h-[236px]');

    const cards = region.querySelectorAll('a');
    expect(cards.length).toBe(10);

    // Centering uses negative margins so inline transform never pushes cards downward
    expect(cards[0].style.marginLeft).toBeTruthy();
    expect(cards[0].style.marginTop).toBeTruthy();

    const initialTransform = cards[0].style.transform;
    expect(initialTransform).toContain('rotateY(');
    expect(initialTransform).toContain('scale(');

    // Trigger two RAF ticks -> auto-scroll moves card transform smoothly right-to-left
    if (rafCallbacks[0]) rafCallbacks[0](performance.now() + 30);
    if (rafCallbacks[1]) rafCallbacks[1](performance.now() + 60);
    expect(cards[0].style.transform).not.toBe(initialTransform);

    const track = screen.getByTestId('curved-carousel-track');
    expect(track.style.cursor).toBe('grab');

    // Dragging (> 6px) switches cursor to grabbing and triggers momentum
    const downEvt = new MouseEvent('pointerdown', { bubbles: true, clientX: 400, button: 0 });
    Object.assign(downEvt, { pointerId: 1, pointerType: 'mouse' });
    fireEvent(track, downEvt);

    const moveEvt = new MouseEvent('pointermove', { bubbles: true, clientX: 280 });
    Object.assign(moveEvt, { pointerId: 1, pointerType: 'mouse' });
    fireEvent(track, moveEvt);
    expect(track.style.cursor).toBe('grabbing');

    const upEvt = new MouseEvent('pointerup', { bubbles: true, clientX: 280 });
    Object.assign(upEvt, { pointerId: 1, pointerType: 'mouse' });
    fireEvent(track, upEvt);
    expect(track.style.cursor).toBe('grab');

    // Step momentum decay frame
    const afterDragTransform = cards[0].style.transform;
    const latestCb = rafCallbacks[rafCallbacks.length - 1];
    if (latestCb) latestCb(performance.now() + 90);
    expect(cards[0].style.transform).not.toBe(afterDragTransform);
  });

  it('navigates directly to the tool page when a scrolling card is clicked', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<CurvedVideoCarousel />} />
          <Route path="/tools/compress-pdf" element={<div>PDF Compressor Destination</div>} />
        </Routes>
      </MemoryRouter>
    );

    const cardLink = screen.getByRole('link', { name: /PDF Compressor/i });
    fireEvent.pointerDown(cardLink, { clientX: 200, button: 0, pointerId: 2, pointerType: 'mouse' });
    fireEvent.pointerUp(cardLink, { clientX: 201, button: 0, pointerId: 2, pointerType: 'mouse' });
    fireEvent.click(cardLink);

    expect(screen.getByText('PDF Compressor Destination')).toBeInTheDocument();
  });

  it('respects prefers-reduced-motion without starting auto-scroll RAF loop', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame');

    render(
      <AuthProvider>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.getByRole('region', { name: /Zenvio FXO featured tools showcase/i })).toBeVisible();
    expect(rafSpy).not.toHaveBeenCalled();

    window.matchMedia = originalMatchMedia;
  });
});
