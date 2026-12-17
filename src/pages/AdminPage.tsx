import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  Compass,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquareQuote,
  Palette,
  Settings,
  Share2,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AdminAboutTab, AdminResumeTab } from '../components/admin/AdminAboutResumeTab';
import { AdminAuthScreen, type AuthUser } from '../components/admin/AdminAuthScreen';
import { AdminMediaTab } from '../components/admin/AdminMediaTab';
import { AdminMessagesTab } from '../components/admin/AdminMessagesTab';
import { AdminProjectsTab } from '../components/admin/AdminProjectsTab';
import {
  AdminServicesTab,
  AdminSkillsTab,
  AdminTestimonialsTab,
} from '../components/admin/AdminServicesSkillsTestimonials';
import {
  AdminAccountTab,
  AdminAppearanceTab,
  AdminNavigationTab,
  AdminSeoTab,
  AdminSiteSettingsTab,
  AdminSocialTab,
} from '../components/admin/AdminSettingsTabs';
import type { AdminBootstrapData } from '../types/portfolio';

type AdminTab =
  | 'dashboard'
  | 'projects'
  | 'services'
  | 'skills'
  | 'testimonials'
  | 'about'
  | 'resume'
  | 'messages'
  | 'social'
  | 'navigation'
  | 'settings'
  | 'appearance'
  | 'media'
  | 'seo'
  | 'account';

const SIDEBAR_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'services', label: 'Services', icon: Briefcase },
  { id: 'skills', label: 'Skills', icon: Award },
  { id: 'testimonials', label: 'Testimonials', icon: MessageSquareQuote },
  { id: 'about', label: 'About', icon: UserCheck },
  { id: 'resume', label: 'Resume', icon: FileText },
  { id: 'messages', label: 'Contact Messages', icon: Mail },
  { id: 'social', label: 'Social Links', icon: Share2 },
  { id: 'navigation', label: 'Navigation', icon: Compass },
  { id: 'settings', label: 'Site Settings', icon: Settings },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'media', label: 'Media Library', icon: ImageIcon },
  { id: 'seo', label: 'SEO Settings', icon: Globe },
  { id: 'account', label: 'Admin Account', icon: Shield },
];

const VALID_TABS = new Set<string>(SIDEBAR_ITEMS.map((i) => i.id));

export function AdminPage({ onPublicDataChanged }: { onPublicDataChanged: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [authChecking, setAuthChecking] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const subSegment = location.pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'dashboard';
  const activeTab: AdminTab = VALID_TABS.has(subSegment) ? (subSegment as AdminTab) : 'dashboard';
  const setActiveTab = useCallback(
    (tab: AdminTab) => {
      navigate(tab === 'dashboard' ? '/admin/dashboard' : `/admin/${tab}`);
    },
    [navigate],
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bootstrap, setBootstrap] = useState<AdminBootstrapData | null>(null);

  const sessionTokenRef = useRef<string | null>(null);
  const bootstrapInFlightRef = useRef(false);
  const pingInFlightRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());

  const authFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('X-Requested-With', 'XMLHttpRequest');
    const token = sessionTokenRef.current;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const res = await fetch(url, {
      ...init,
      credentials: 'include',
      headers,
    });
    if (res.status === 401) {
      sessionTokenRef.current = null;
      setAuthenticated(false);
      setBootstrap(null);
      setSessionMessage('Session expired or unauthorized. Please log in again.');
    }
    return res;
  }, []);

  const loadBootstrap = useCallback(async () => {
    if (bootstrapInFlightRef.current) return;
    bootstrapInFlightRef.current = true;
    try {
      const res = await authFetch('/api/admin/bootstrap', {
        headers: { Accept: 'application/json' },
      });
      if (res.status === 429) {
        setSessionMessage('Too many attempts. Please wait a moment and try again.');
        return;
      }
      const isJson = (res.headers.get('content-type') || '').includes('application/json');
      if (res.ok && isJson) {
        const data = (await res.json()) as AdminBootstrapData;
        setBootstrap(data);
      } else if (res.status !== 401) {
        setSessionMessage('Unable to connect to the server. Please try again.');
      }
    } catch {
      setSessionMessage('Unable to connect to the server. Please try again.');
    } finally {
      bootstrapInFlightRef.current = false;
    }
  }, [authFetch]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch('/api/admin/status', {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (r.status === 429) {
          return { rateLimited: true as const };
        }
        const isJson = (r.headers.get('content-type') || '').includes('application/json');
        if (!r.ok || !isJson) return null;
        return (await r.json()) as { initialized?: boolean; authenticated?: boolean };
      })
      .then((data) => {
        if (!active) return;
        if (!data) {
          setAuthenticated(false);
          setSessionMessage('Unable to connect to the server. Please try again.');
          return;
        }
        if ('rateLimited' in data) {
          setAuthenticated(false);
          setSessionMessage('Too many attempts. Please wait a moment and try again.');
          return;
        }
        setInitialized(Boolean(data.initialized));
        setAuthenticated(Boolean(data.authenticated));
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setAuthenticated(false);
        setSessionMessage('Unable to connect to the server. Please try again.');
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadBootstrap();
    }
  }, [authenticated, loadBootstrap]);

  const handleLogout = useCallback(
    async (reason?: string) => {
      try {
        await authFetch('/api/admin/logout', { method: 'POST' });
      } catch {
        // Ignore logout network issues
      }
      sessionTokenRef.current = null;
      setAuthenticated(false);
      setBootstrap(null);
      setSessionMessage(reason || null);
      if (location.pathname !== '/admin') {
        navigate('/admin', { replace: true });
      }
    },
    [authFetch, location.pathname, navigate],
  );

  // Idle session timeout enforcement
  useEffect(() => {
    if (!authenticated || !bootstrap) return;
    const timeoutMs = Math.max(5, bootstrap.account.sessionTimeoutMinutes || 60) * 60 * 1000;

    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current > timeoutMs) {
        handleLogout('You were logged out due to session inactivity timeout.');
      } else if (Date.now() - lastActivityRef.current < 5 * 60 * 1000 && !pingInFlightRef.current) {
        pingInFlightRef.current = true;
        authFetch('/api/admin/ping', { method: 'POST' })
          .catch(() => {})
          .finally(() => {
            pingInFlightRef.current = false;
          });
      }
    }, 60 * 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(timer);
    };
  }, [authenticated, bootstrap, authFetch, handleLogout]);

  const handleAuthenticated = (token: string, _user: AuthUser) => {
    sessionTokenRef.current = token;
    setInitialized(true);
    setAuthenticated(true);
    setSessionMessage(null);
    lastActivityRef.current = Date.now();
  };

  const refreshStatsAndPublic = useCallback(() => {
    onPublicDataChanged();
    loadBootstrap();
  }, [onPublicDataChanged, loadBootstrap]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#020202] text-[#8A8A8A] flex items-center justify-center text-sm">
        Verifying session...
      </div>
    );
  }

  if (!authenticated) {
    if (location.pathname !== '/admin') {
      return <Navigate to="/admin" replace />;
    }
    return (
      <AdminAuthScreen
        initialized={initialized}
        sessionMessage={sessionMessage}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen bg-[#020202] text-[#8A8A8A] flex items-center justify-center text-sm">
        Loading workspace...
      </div>
    );
  }

  const { stats, settings, projects, services, skills, testimonials, resumeEntries, messages, media, account } =
    bootstrap;

  const activeLabel = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  const SidebarNav = (
    <div className="flex flex-col h-full bg-[#0B0B0B] border-r border-[#1E1E1E]">
      <div className="px-5 py-5 border-b border-[#1E1E1E] flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[#FFFFFF]">{settings.siteName}</p>
          <p className="text-[11px] text-[#00F6AC]">Studio Admin</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#8A8A8A] hover:text-[#FFFFFF] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00F6AC] text-[#020202]'
                  : 'text-[#8A8A8A] hover:text-[#FFFFFF] hover:bg-[#141414]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'messages' && stats.unreadMessages > 0 && (
                <span
                  className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded ${
                    active ? 'bg-[#020202]/20 text-[#020202]' : 'bg-[#00F6AC]/15 text-[#00F6AC]'
                  }`}
                >
                  {stats.unreadMessages}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#1E1E1E]">
        <button
          type="button"
          onClick={() => handleLogout()}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#8A8A8A] hover:text-[#FFFFFF] hover:bg-[#141414] rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#020202] text-[#FFFFFF] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarNav}</aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{SidebarNav}</div>
          <div className="flex-1 bg-[#020202]/80" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-5 sm:px-8 border-b border-[#1E1E1E] bg-[#020202]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 border border-[#1E1E1E] rounded-lg text-[#FFFFFF] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-[#8A8A8A] truncate">
              <span>Admin</span>
              <span>/</span>
              <span className="text-[#FFFFFF] font-medium">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#1E1E1E] rounded-lg text-[#FFFFFF] hover:border-[#00F6AC] hover:text-[#00F6AC] transition-colors whitespace-nowrap"
            >
              <span>View Public Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1200px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#00F6AC] mb-1">Studio Control Center</p>
                  <h1 className="text-2xl sm:text-3xl font-semibold text-[#FFFFFF]">
                    Welcome, {account.displayName}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await authFetch('/api/admin/settings', {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ maintenanceMode: !settings.maintenanceMode }),
                    });
                    if (res.ok) {
                      const d = await res.json();
                      setBootstrap({ ...bootstrap, settings: d.settings });
                      onPublicDataChanged();
                    }
                  }}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer w-fit ${
                    settings.maintenanceMode
                      ? 'border-[#00F6AC] bg-[#00F6AC]/15 text-[#00F6AC]'
                      : 'border-[#1E1E1E] bg-[#0B0B0B] text-[#FFFFFF]/85 hover:border-[#00F6AC]'
                  }`}
                >
                  Maintenance Mode: {settings.maintenanceMode ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Projects', value: stats.totalProjects, tab: 'projects' as AdminTab },
                  { label: 'Published Projects', value: stats.publishedProjects, tab: 'projects' as AdminTab },
                  { label: 'Draft Projects', value: stats.draftProjects, tab: 'projects' as AdminTab },
                  { label: 'Services', value: stats.totalServices, tab: 'services' as AdminTab },
                  { label: 'Messages', value: stats.totalMessages, tab: 'messages' as AdminTab },
                  { label: 'Testimonials', value: stats.totalTestimonials, tab: 'testimonials' as AdminTab },
                  { label: 'Skills', value: stats.totalSkills, tab: 'skills' as AdminTab },
                  { label: 'Page Views', value: stats.pageViews, tab: 'dashboard' as AdminTab },
                ].map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => setActiveTab(card.tab)}
                    className="p-5 text-left border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl hover:border-[#00F6AC]/60 transition-colors cursor-pointer"
                  >
                    <p className="text-xs text-[#8A8A8A]">{card.label}</p>
                    <p className="mt-2 text-2xl sm:text-3xl font-semibold text-[#FFFFFF] font-mono-tabular">
                      {card.value}
                    </p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#FFFFFF] flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#00F6AC]" />
                      <span>Recent Contact Messages</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('messages')}
                      className="text-xs text-[#00F6AC] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {messages.length === 0 ? (
                    <p className="text-xs text-[#8A8A8A]">No messages received yet.</p>
                  ) : (
                    <div className="divide-y divide-[#1E1E1E]">
                      {messages.slice(0, 4).map((m) => (
                        <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#FFFFFF] truncate">
                              {m.name} {!m.isRead && <span className="text-[#00F6AC]">· Unread</span>}
                            </p>
                            <p className="text-xs text-[#8A8A8A] truncate">{m.subject}</p>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#8A8A8A] shrink-0">
                            {new Date(m.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-6 border border-[#1E1E1E] bg-[#0B0B0B] rounded-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#FFFFFF] flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-[#00F6AC]" />
                      <span>Quick Actions</span>
                    </h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {[
                      { label: 'Manage Projects', tab: 'projects' as AdminTab },
                      { label: 'Edit Hero & About', tab: 'about' as AdminTab },
                      { label: 'Upload / Replace CV', tab: 'resume' as AdminTab },
                      { label: 'Appearance Presets', tab: 'appearance' as AdminTab },
                      { label: 'Media Library', tab: 'media' as AdminTab },
                      { label: 'SEO & Sitemap', tab: 'seo' as AdminTab },
                    ].map((qa) => (
                      <button
                        key={qa.label}
                        type="button"
                        onClick={() => setActiveTab(qa.tab)}
                        className="p-3 text-left border border-[#1E1E1E] bg-[#020202] rounded-lg text-[#FFFFFF] hover:border-[#00F6AC] hover:text-[#00F6AC] transition-colors cursor-pointer"
                      >
                        {qa.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'projects' && (
            <AdminProjectsTab
              projects={projects}
              media={media}
              authFetch={authFetch}
              onProjectsChange={(next) => setBootstrap({ ...bootstrap, projects: next })}
              onMediaChange={(next) => setBootstrap({ ...bootstrap, media: next })}
              onStatsRefresh={refreshStatsAndPublic}
            />
          )}

          {activeTab === 'services' && (
            <AdminServicesTab
              services={services}
              authFetch={authFetch}
              onChange={(next) => setBootstrap({ ...bootstrap, services: next })}
              onStatsRefresh={refreshStatsAndPublic}
            />
          )}

          {activeTab === 'skills' && (
            <AdminSkillsTab
              skills={skills}
              authFetch={authFetch}
              onChange={(next) => setBootstrap({ ...bootstrap, skills: next })}
              onStatsRefresh={refreshStatsAndPublic}
            />
          )}

          {activeTab === 'testimonials' && (
            <AdminTestimonialsTab
              testimonials={testimonials}
              media={media}
              authFetch={authFetch}
              onChange={(next) => setBootstrap({ ...bootstrap, testimonials: next })}
              onMediaChange={(next) => setBootstrap({ ...bootstrap, media: next })}
              onStatsRefresh={refreshStatsAndPublic}
            />
          )}

          {activeTab === 'about' && (
            <AdminAboutTab
              settings={settings}
              media={media}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
              onMediaChange={(next) => setBootstrap({ ...bootstrap, media: next })}
            />
          )}

          {activeTab === 'resume' && (
            <AdminResumeTab
              settings={settings}
              entries={resumeEntries}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
              onEntriesChange={(next) => {
                setBootstrap({ ...bootstrap, resumeEntries: next });
                onPublicDataChanged();
              }}
            />
          )}

          {activeTab === 'messages' && (
            <AdminMessagesTab
              messages={messages}
              smtpConfigured={Boolean(bootstrap.smtpConfigured)}
              authFetch={authFetch}
              onChange={(next) => setBootstrap({ ...bootstrap, messages: next })}
              onStatsRefresh={refreshStatsAndPublic}
            />
          )}

          {activeTab === 'social' && (
            <AdminSocialTab
              settings={settings}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
            />
          )}

          {activeTab === 'navigation' && (
            <AdminNavigationTab
              settings={settings}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSiteSettingsTab
              settings={settings}
              media={media}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
              onMediaChange={(next) => setBootstrap({ ...bootstrap, media: next })}
            />
          )}

          {activeTab === 'appearance' && (
            <AdminAppearanceTab
              settings={settings}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
            />
          )}

          {activeTab === 'media' && (
            <AdminMediaTab
              media={media}
              authFetch={authFetch}
              onChange={(next) => setBootstrap({ ...bootstrap, media: next })}
            />
          )}

          {activeTab === 'seo' && (
            <AdminSeoTab
              settings={settings}
              media={media}
              authFetch={authFetch}
              onSettingsChange={(next) => {
                setBootstrap({ ...bootstrap, settings: next });
                onPublicDataChanged();
              }}
              onMediaChange={(next) => setBootstrap({ ...bootstrap, media: next })}
            />
          )}

          {activeTab === 'account' && (
            <AdminAccountTab
              account={account}
              authFetch={authFetch}
              onAccountChange={(next) => setBootstrap({ ...bootstrap, account: next })}
            />
          )}
        </main>
      </div>
    </div>
  );
}
