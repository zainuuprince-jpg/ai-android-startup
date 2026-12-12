import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck, Truck, AlertCircle } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';

const ONBOARDING_SLIDES = [
  {
    index: '01',
    title: 'Score Every COD Order Before Dispatch',
    summary:
      'Analyze phone number patterns, street address completeness, duplicate orders, and prior buyer history with explainable 0–100 risk signals.',
    metric: 'Up to 38% lower RTO shipping losses',
  },
  {
    index: '02',
    title: 'Automated Customer Verification Links',
    summary:
      'Generate unique confirmation links and 4-digit OTP codes so uncertain buyers confirm or cancel before TCS, Leopards, or Trax picks up the parcel.',
    metric: 'Saves Rs. 320+ per prevented fake parcel',
  },
  {
    index: '03',
    title: 'AI Business Advisor & Courier Analytics',
    summary:
      'Track city-level return rates across Karachi, Lahore, Islamabad, and Multan, and ask the AI assistant why cancellations happen in your store.',
    metric: 'Real-time PKR margin & confirmation tracking',
  },
];

export function AuthOnboarding() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed. Please allow popups and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activeSlide = ONBOARDING_SLIDES[slideIdx];

  return (
    <div className="min-h-screen bg-[#101827] text-white flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-white/[0.07]">
        <a
          href="/"
          className="text-xl font-bold font-display tracking-tight text-white whitespace-nowrap shrink-0"
        >
          OrderSure
        </a>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
          <button
            type="button"
            onClick={() => setSlideIdx(0)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Risk Scoring
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx(1)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Verification
          </button>
          <button
            type="button"
            onClick={() => setSlideIdx(2)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Courier Analytics
          </button>
        </nav>
        <div className="shrink-0">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Split Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#94A3B8]">
              <span>Pakistan E-Commerce</span>
              <span aria-hidden="true">·</span>
              <span>COD Verification & RTO Prevention</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold font-display tracking-tight leading-[1.1] max-w-2xl [text-wrap:balance]">
              Stop losing courier fees to unverified Cash on Delivery orders.
            </h1>
            <p className="text-base text-[#94A3B8] max-w-xl leading-relaxed">
              OrderSure scores incoming COD parcels in real time, confirms buyer intent before dispatch, and tracks return losses across Pakistan&apos;s major couriers.
            </p>
          </div>

          {/* Interactive 3-Step Onboarding Selector */}
          <div className="bg-[#192437] border border-white/[0.08] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-white/[0.07] pb-4">
              <div className="flex items-center gap-2">
                {ONBOARDING_SLIDES.map((s, idx) => (
                  <button
                    key={s.index}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      slideIdx === idx
                        ? 'bg-[#FF7A30] text-white'
                        : 'bg-[#202D40] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {s.index}. {idx === 0 ? 'Risk AI' : idx === 1 ? 'Verify' : 'Analytics'}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono text-[#FF7A30] tabular-nums hidden sm:inline">
                {activeSlide.index} / 03
              </span>
            </div>

            <div className="space-y-2.5 min-h-[112px]">
              <h2 className="text-lg font-semibold font-display text-white">
                {activeSlide.title}
              </h2>
              <p className="text-sm text-[#94A3B8] leading-relaxed">{activeSlide.summary}</p>
              <p className="text-xs font-medium text-[#22C55E] pt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{activeSlide.metric}</span>
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-sm text-[#EF4444]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#FF7A30] hover:bg-[#e86a22] text-white font-semibold text-sm transition-colors disabled:opacity-60 min-h-[48px]"
              >
                <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#94A3B8]">
                Includes 14-day Professional trial · No card required
              </span>
            </div>
          </div>
        </div>

        {/* Visual Showcase Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between bg-[#192437] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="relative h-64 lg:h-full min-h-[260px] bg-[#202D40]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/ordersure_hero_logistics_1797079255892.jpg"
                alt="Verified e-commerce COD parcels ready for dispatch"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#192437] to-[#202D40]">
                <ShieldCheck className="w-12 h-12 text-[#FF7A30] mb-3" />
                <p className="text-sm font-medium text-white">OrderSure Dispatch Control</p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#101827] via-[#101827]/40 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <Truck className="w-4 h-4 text-[#FF7A30]" />
                <span>TCS · Leopards · Trax · PostEx · M&amp;P</span>
              </div>
              <p className="text-base font-semibold font-display text-white">
                Built for Pakistani COD brands shipping nationwide
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
