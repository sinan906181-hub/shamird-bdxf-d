/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CustomCursor } from './components/CustomCursor';
import { PageTransitionCurtain } from './components/PageTransitionCurtain';
import { ScrollChrome } from './components/ScrollChrome';
import { SocialLinksBar } from './components/SocialLinksBar';
import { FALLBACK_PORTFOLIO_DATA } from './data/fallbackPortfolio';
import { AdminPage } from './pages/AdminPage';
import { PortfolioHomePage } from './pages/PortfolioHomePage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import type { PublicPortfolioData, SiteSettings } from './types/portfolio';
import { applyAppearanceToDocument, applySeoToDocument } from './utils/appearance';

interface ErrorBoundaryState {
  hasError: boolean;
}

class PortfolioErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== 'undefined') {
      console.error('Portfolio render boundary caught error:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#020202] text-[#FFFFFF] flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="font-mono-tabular text-xs uppercase tracking-[0.24em] text-[#00F6AC] mb-3">
            SHAMIR.VK
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mb-3">
            Graphic Designer &amp; Visual Creator
          </h1>
          <p className="text-sm text-[#8A8A8A] max-w-md mb-6">
            Something interrupted rendering on this view. Reload to restore the full portfolio experience.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] bg-[#00F6AC] text-[#020202] rounded-lg cursor-pointer"
          >
            Reload Portfolio
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function MaintenanceView({ settings }: { settings: SiteSettings }) {
  return (
    <div className="min-h-screen bg-[#020202] text-[#FFFFFF] flex flex-col items-center justify-center px-6 py-16 text-center relative overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-editorial-grid opacity-70" />
      <div className="relative z-10 max-w-xl space-y-6">
        <div
          className="mx-auto w-16 h-16 inline-flex items-center justify-center border border-[#00F6AC]/60 bg-[#0B0B0B] font-editorial text-4xl font-extrabold text-[#00F6AC]"
          style={{ borderRadius: 'var(--svk-btn-radius)' }}
        >
          {settings.logoMark || 'S'}
        </div>
        <p className="font-mono-tabular text-xs uppercase tracking-[0.26em] text-[#00F6AC]">
          Studio Maintenance
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-bold tracking-tight text-[#FFFFFF]">
          {settings.siteName}
        </h1>
        <p className="text-base leading-relaxed text-[#8A8A8A]">
          {settings.maintenanceMessage ||
            'Shamir VK Studio is currently undergoing scheduled maintenance. Check back shortly.'}
        </p>
        <div className="pt-2 flex flex-col items-center gap-5">
          <a
            href={`mailto:${settings.email}`}
            className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] bg-[#00F6AC] text-[#020202] hover:bg-[#00D696] shadow-[0_0_20px_rgba(0,246,172,0.2)] transition-all"
            style={{ borderRadius: 'var(--svk-btn-radius)' }}
          >
            <Mail className="w-4 h-4" />
            <span>{settings.email}</span>
          </a>
          <SocialLinksBar links={settings.socialLinks} />
        </div>
      </div>
    </div>
  );
}

function AppRoutes({
  publicData,
  refreshPublicData,
}: {
  publicData: PublicPortfolioData;
  refreshPublicData: () => void;
}) {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isAdmin) {
      document.documentElement.classList.add('dark');
      document.title = 'Admin Panel — Shamir.vk';
    } else {
      applyAppearanceToDocument(publicData.settings.appearance);
      applySeoToDocument(publicData.settings.seo, publicData.settings);
    }
  }, [publicData, isAdmin]);

  useEffect(() => {
    if (isAdmin || typeof window === 'undefined') return;
    try {
      const key = 'svk_viewed_session';
      if (!window.sessionStorage.getItem(key)) {
        window.sessionStorage.setItem(key, '1');
        fetch('/api/analytics/view', { method: 'POST', keepalive: true }).catch(() => {});
      }
    } catch {
      // Ignore storage or optional analytics errors silently
    }
  }, [isAdmin]);

  const maintenanceActive = Boolean(publicData.settings.maintenanceMode) && !isAdmin;

  return (
    <>
      {!isAdmin && !maintenanceActive && (
        <>
          <CustomCursor />
          <ScrollChrome />
          <PageTransitionCurtain />
        </>
      )}

      {maintenanceActive ? (
        <MaintenanceView settings={publicData.settings} />
      ) : (
        <Routes>
          <Route path="/" element={<PortfolioHomePage data={publicData} />} />
          <Route path="/work/:slug" element={<ProjectDetailPage data={publicData} />} />
          <Route path="/admin/*" element={<AdminPage onPublicDataChanged={refreshPublicData} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </>
  );
}

export default function App() {
  // Always initialize with complete static fallback data so UI never renders a black/blank screen
  const [publicData, setPublicData] = useState<PublicPortfolioData>(FALLBACK_PORTFOLIO_DATA);

  const refreshPublicData = useCallback(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);

    fetch('/api/portfolio', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return null;
        return (await res.json()) as Partial<PublicPortfolioData>;
      })
      .then((data) => {
        if (data && data.settings && Array.isArray(data.projects)) {
          setPublicData({
            settings: { ...FALLBACK_PORTFOLIO_DATA.settings, ...data.settings },
            projects: data.projects.length > 0 ? data.projects : FALLBACK_PORTFOLIO_DATA.projects,
            services: Array.isArray(data.services) ? data.services : FALLBACK_PORTFOLIO_DATA.services,
            skills: Array.isArray(data.skills) ? data.skills : FALLBACK_PORTFOLIO_DATA.skills,
            testimonials: Array.isArray(data.testimonials)
              ? data.testimonials
              : FALLBACK_PORTFOLIO_DATA.testimonials,
            resumeEntries: Array.isArray(data.resumeEntries)
              ? data.resumeEntries
              : FALLBACK_PORTFOLIO_DATA.resumeEntries,
          });
        }
      })
      .catch(() => {
        // Keep static fallback portfolio data silently if API is unavailable
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  return (
    <PortfolioErrorBoundary>
      <BrowserRouter>
        <AppRoutes publicData={publicData} refreshPublicData={refreshPublicData} />
      </BrowserRouter>
    </PortfolioErrorBoundary>
  );
}
