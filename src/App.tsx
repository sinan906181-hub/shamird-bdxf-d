/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CustomCursor } from './components/CustomCursor';
import { PageTransitionCurtain } from './components/PageTransitionCurtain';
import { ScrollChrome } from './components/ScrollChrome';
import { SocialLinksBar } from './components/SocialLinksBar';
import { AdminPage } from './pages/AdminPage';
import { PortfolioHomePage } from './pages/PortfolioHomePage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import type { PublicPortfolioData, SiteSettings } from './types/portfolio';
import { applyAppearanceToDocument, applySeoToDocument } from './utils/appearance';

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
  publicData: PublicPortfolioData | null;
  refreshPublicData: () => void;
}) {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (!publicData) return;
    if (isAdmin) {
      document.documentElement.classList.add('dark');
      document.title = 'Admin Panel — Shamir.vk';
    } else {
      applyAppearanceToDocument(publicData.settings.appearance);
      applySeoToDocument(publicData.settings.seo, publicData.settings);
    }
  }, [publicData, isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      const key = 'svk_viewed_session';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        fetch('/api/analytics/view', { method: 'POST' }).catch(() => {});
      }
    }
  }, [isAdmin]);

  if (!publicData) {
    // Seamless pure black #020202 canvas before data resolves so the 0.0s intro begins on black without text flash
    return <div className="min-h-screen bg-[#020202]" aria-label="Loading portfolio" />;
  }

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
  const [publicData, setPublicData] = useState<PublicPortfolioData | null>(null);

  const refreshPublicData = useCallback(() => {
    fetch('/api/portfolio')
      .then((r) => r.json())
      .then((data: PublicPortfolioData) => {
        setPublicData(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  return (
    <BrowserRouter>
      <AppRoutes publicData={publicData} refreshPublicData={refreshPublicData} />
    </BrowserRouter>
  );
}
