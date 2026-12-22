import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const CONSENT_KEY = 'pp_analytics_consent';

export const AnalyticsConsentBanner = () => {
  const { pathname, hash } = useLocation();
  const [consent, setConsent] = useState(() => {
    try {
      return localStorage.getItem(CONSENT_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (consent !== 'accepted') return;
    const sb = getSupabase();
    if (!sb) return;
    const fullPath = `${pathname}${hash || ''}`;
    sb.from('analytics_events')
      .insert({
        path: fullPath,
        referrer: document.referrer ? new URL(document.referrer).hostname : null,
      })
      .then(() => {});
  }, [consent, pathname, hash]);

  if (consent === 'accepted' || consent === 'declined') return null;

  const choose = (val) => {
    try {
      localStorage.setItem(CONSENT_KEY, val);
    } catch {
      // ignore storage errors
    }
    setConsent(val);
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[150] mx-auto max-w-2xl rounded-2xl border border-white/15 bg-[#0a0d16]/95 px-5 py-3.5 shadow-2xl backdrop-blur-md font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-[11px] text-zinc-300 leading-relaxed">
        Help improve <strong className="text-white">Pixel Palace 2.0</strong>? Opt in to anonymous page-view counts (no IP addresses, location, or personal data stored).
      </p>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => choose('declined')}
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[10px] font-bold uppercase text-zinc-300 hover:bg-white/10 transition"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => choose('accepted')}
          className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-1.5 text-[10px] font-black uppercase text-black hover:brightness-110 transition"
        >
          Accept
        </button>
      </div>
    </div>
  );
};
