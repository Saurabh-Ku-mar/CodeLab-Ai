import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  Bug,
  CheckCircle2,
  ChevronDown,
  Code2,
  Database,
  FlaskConical,
  FolderGit2,
  FolderKanban,
  Globe,
  GraduationCap,
  Home,
  Keyboard,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Menu,
  Moon,
  Rocket,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Terminal,
  Trophy,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { AcademyHomeView } from './components/academy/AcademyHomeView';
import { AcademyPracticeView } from './components/academy/AcademyPracticeView';
import { AcademyProgressView } from './components/academy/AcademyProgressView';
import { AcademyProjectsView } from './components/academy/AcademyProjectsView';
import { CourseLessonView } from './components/academy/CourseLessonView';
import { AdminProjectsView } from './components/AdminProjectsView';
import { AiWebsiteBuilderView } from './components/AiWebsiteBuilderView';
import { ApiPlaygroundView } from './components/ApiPlaygroundView';
import { DocsView, HomeView, ProjectsView, SettingsView } from './components/AppViews';
import { AuthModal } from './components/AuthModal';
import { ComponentLibraryView } from './components/ComponentLibraryView';
import { DatabaseStudioView } from './components/DatabaseStudioView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AnalyticsView, DeploymentsView, GitHubIntegrationsView } from './components/GitHubAndDeployViews';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { PlaygroundWorkspace } from './components/PlaygroundWorkspace';
import { ProjectDetailsView } from './components/ProjectDetailsView';
import { ProjectLivePreviewView } from './components/ProjectLivePreviewView';
import { PublishedTemplatesView } from './components/PublishedTemplatesView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PerformanceStudioView, SecurityCenterView, SeoStudioView } from './components/QualityStudios';
import { VisualBuilderView } from './components/VisualBuilderView';
import { CodeQualitySecurityView } from './components/workspaces/CodeQualitySecurityView';
import { DailyRemindersView } from './components/workspaces/DailyRemindersView';
import { DebuggingLabView } from './components/workspaces/DebuggingLabView';
import { DeveloperUtilitiesView } from './components/workspaces/DeveloperUtilitiesView';
import { TerminalPackageWorkspace } from './components/workspaces/TerminalPackageWorkspace';
import { TestingLabView } from './components/workspaces/TestingLabView';
import { isAcademyLanguageId } from './data/academy';
import { applyRouteSeo } from './lib/seoHead';
import { useAcademyStore } from './store/useAcademyStore';
import { useAdminStore } from './store/useAdminStore';
import { useAuthStore } from './store/useAuthStore';
import { useIdeStore } from './store/useIdeStore';
import type { AcademyLanguageId } from './types/academy';
import type { AppSection } from './types/ide';
import type { PublishedProject } from './types/templates';

const PRIMARY_NAV: Array<{ id: AppSection; label: string }> = [
  { id: 'home', label: 'Workspaces' },
  { id: 'academy', label: 'Python Academy' },
  { id: 'playground', label: 'Python IDE' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'debug-lab', label: 'Debug Lab' },
  { id: 'testing-lab', label: 'Testing Lab' },
  { id: 'database', label: 'Database' },
  { id: 'quality', label: 'Quality' },
];

function parseLocationRoute(): {
  section: AppSection | null;
  slug: string | null;
  academyMode?: 'hub' | 'course';
  academyLang?: AcademyLanguageId;
  academyLessonSlug?: string | null;
} {
  if (typeof window === 'undefined') return { section: null, slug: null };
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/academy') {
    return { section: 'academy', slug: null, academyMode: 'hub' };
  }
  if (p === '/academy/practice') {
    return { section: 'academy-practice', slug: null };
  }
  if (p === '/academy/projects') {
    return { section: 'academy-projects', slug: null };
  }
  if (p === '/academy/progress') {
    return { section: 'academy-progress', slug: null };
  }
  if (p.startsWith('/academy/')) {
    const rest = p.slice('/academy/'.length).split('/').filter(Boolean);
    const maybeLang = rest[0] ? decodeURIComponent(rest[0]) : '';
    if (maybeLang && isAcademyLanguageId(maybeLang)) {
      const lessonSlug = rest[1] ? decodeURIComponent(rest[1]) : null;
      return {
        section: 'academy',
        slug: null,
        academyMode: 'course',
        academyLang: maybeLang,
        academyLessonSlug: lessonSlug,
      };
    }
  }
  if (p === '/templates') return { section: 'templates', slug: null };
  if (p.startsWith('/templates/')) {
    const rest = p.slice('/templates/'.length).split('/').filter(Boolean);
    const slug = rest[0] ? decodeURIComponent(rest[0]) : '';
    if (slug && rest[1] === 'preview') {
      return { section: 'template-preview', slug };
    }
    if (slug) return { section: 'template-detail', slug };
  }
  if (p === '/ide') return { section: 'playground', slug: null };
  if (p === '/terminal') return { section: 'terminal', slug: null };
  if (p === '/debug') return { section: 'debug-lab', slug: null };
  if (p === '/testing') return { section: 'testing-lab', slug: null };
  if (p === '/quality') return { section: 'quality', slug: null };
  if (p === '/utilities') return { section: 'devtools', slug: null };
  if (p === '/reminders') return { section: 'reminders', slug: null };
  if (p === '/admin/projects' || p === '/admin') {
    return { section: 'admin-projects', slug: null };
  }
  return { section: null, slug: null };
}

const ALL_STUDIOS_MENU: Array<{
  group: string;
  items: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    group: 'Learn Python (Bilingual EN / हिंदी)',
    items: [
      { id: 'academy', label: '1. Python Academy (40 Chapters)', icon: GraduationCap },
      { id: 'academy-practice', label: 'Practice & Daily Challenge', icon: Target },
      { id: 'academy-projects', label: 'Guided Python Projects', icon: FolderKanban },
      { id: 'academy-progress', label: 'Weekly Report & Streaks', icon: Trophy },
      { id: 'reminders', label: 'Daily Reminders & Goals', icon: Bell },
    ],
  },
  {
    group: 'Code, Run & Debug',
    items: [
      { id: 'home', label: 'All 14 Workspaces Dashboard', icon: Home },
      { id: 'playground', label: '2. Python IDE (Monaco + Pyodide)', icon: Code2 },
      { id: 'projects', label: '3. Project Lab (Multi-File)', icon: FolderKanban },
      { id: 'terminal', label: '4. Terminal & Package Manager', icon: Terminal },
      { id: 'debug-lab', label: '5. Debugging Lab (Tracebacks)', icon: Bug },
      { id: 'testing-lab', label: '6. Testing Lab (unittest)', icon: FlaskConical },
    ],
  },
  {
    group: 'Backend, Security & Quality',
    items: [
      { id: 'api-playground', label: '7. API Studio (HTTP + httpx)', icon: Send },
      { id: 'database', label: '8. Database Studio (SQLite + Supabase)', icon: Database },
      { id: 'integrations', label: '9. Git & GitHub Studio', icon: FolderGit2 },
      { id: 'quality', label: '10. Code Quality & Security', icon: ShieldCheck },
    ],
  },
  {
    group: 'Deploy, AI & Utilities',
    items: [
      { id: 'deployments', label: '11. Build & Deploy Studio', icon: Rocket },
      { id: 'ai-builder', label: '12. AI Coding Assistant', icon: Sparkles },
      { id: 'devtools', label: '13. Developer Utilities', icon: Wrench },
      { id: 'templates', label: '14. Project Templates', icon: LayoutGrid },
      { id: 'docs', label: 'Documentation', icon: BookOpen },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function App() {
  const initialized = useIdeStore((s) => s.initialized);
  const init = useIdeStore((s) => s.init);
  const activeSection = useIdeStore((s) => s.activeSection);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const settings = useIdeStore((s) => s.settings);
  const updateSettings = useIdeStore((s) => s.updateSettings);

  const authUser = useAuthStore((s) => s.user);
  const authProfile = useAuthStore((s) => s.profile);
  const authError = useAuthStore((s) => s.error);
  const oauthNotice = useAuthStore((s) => s.oauthNotice);
  const clearAuthError = useAuthStore((s) => s.clearError);
  const clearOAuthNotice = useAuthStore((s) => s.clearOAuthNotice);
  const refreshConnection = useAuthStore((s) => s.refreshConnection);
  const adminAuthenticated = useAdminStore((s) => s.authenticated);
  const refreshAdminStatus = useAdminStore((s) => s.refreshStatus);

  const activeAcademyLang = useAcademyStore((s) => s.activeLanguageId);
  const activeAcademyLessonSlug = useAcademyStore((s) => s.activeLessonSlug);
  const setActiveCourseLesson = useAcademyStore((s) => s.setActiveCourseLesson);
  const syncAcademyWithCloud = useAcademyStore((s) => s.syncWithCloud);

  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => parseLocationRoute().slug);
  const [academyViewMode, setAcademyViewMode] = useState<'hub' | 'course'>(
    () => parseLocationRoute().academyMode ?? 'hub'
  );
  const [cachedProject, setCachedProject] = useState<PublishedProject | null>(null);
  const [detailFocusTab, setDetailFocusTab] = useState<'split' | 'preview' | 'source'>('split');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [studioMenuOpen, setStudioMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const openAcademyCourse = (languageId: AcademyLanguageId, lessonSlug?: string) => {
    setActiveCourseLesson(languageId, lessonSlug);
    const resolvedSlug = useAcademyStore.getState().activeLessonSlug;
    setAcademyViewMode('course');
    setActiveSection('academy');
    const targetPath = `/academy/${encodeURIComponent(languageId)}/${encodeURIComponent(resolvedSlug)}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  };

  const navigate = (
    section: AppSection,
    slug?: string,
    projectCache?: PublishedProject | null,
    focusTab: 'split' | 'preview' | 'source' = 'split'
  ) => {
    setActiveSection(section);
    if (projectCache !== undefined) {
      setCachedProject(projectCache);
    } else if (section !== 'template-detail' && section !== 'template-preview') {
      setCachedProject(null);
    }

    if (section === 'academy') {
      setSelectedSlug(null);
      setAcademyViewMode('hub');
      if (window.location.pathname !== '/academy') {
        window.history.pushState(null, '', '/academy');
      }
    } else if (section === 'academy-practice') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/academy/practice') {
        window.history.pushState(null, '', '/academy/practice');
      }
    } else if (section === 'academy-projects') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/academy/projects') {
        window.history.pushState(null, '', '/academy/projects');
      }
    } else if (section === 'academy-progress') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/academy/progress') {
        window.history.pushState(null, '', '/academy/progress');
      }
    } else if (section === 'template-preview' && slug) {
      setSelectedSlug(slug);
      const targetPath = `/templates/${slug}/preview`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    } else if (section === 'template-detail' && slug) {
      setSelectedSlug(slug);
      setDetailFocusTab(focusTab);
      const targetPath = `/templates/${slug}`;
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    } else if (section === 'templates') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/templates') {
        window.history.pushState(null, '', '/templates');
      }
    } else if (section === 'admin-projects') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/admin/projects') {
        window.history.pushState(null, '', '/admin/projects');
      }
    } else if (section === 'playground') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/ide') window.history.pushState(null, '', '/ide');
    } else if (section === 'terminal') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/terminal') window.history.pushState(null, '', '/terminal');
    } else if (section === 'debug-lab') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/debug') window.history.pushState(null, '', '/debug');
    } else if (section === 'testing-lab') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/testing') window.history.pushState(null, '', '/testing');
    } else if (section === 'quality') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/quality') window.history.pushState(null, '', '/quality');
    } else if (section === 'devtools') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/utilities') window.history.pushState(null, '', '/utilities');
    } else if (section === 'reminders') {
      setSelectedSlug(null);
      if (window.location.pathname !== '/reminders') window.history.pushState(null, '', '/reminders');
    } else {
      setSelectedSlug(null);
      if (
        window.location.pathname !== '/' &&
        !window.location.pathname.startsWith('/templates')
      ) {
        window.history.pushState(null, '', '/');
      }
    }
  };

  useEffect(() => {
    const syncFromUrl = () => {
      const route = parseLocationRoute();
      if (route.section) {
        setActiveSection(route.section);
        setSelectedSlug(route.slug);
        if (route.section === 'academy') {
          if (route.academyMode === 'course' && route.academyLang) {
            setActiveCourseLesson(route.academyLang, route.academyLessonSlug ?? undefined);
            setAcademyViewMode('course');
          } else {
            setAcademyViewMode('hub');
          }
        }
      }
    };
    void init().then(syncFromUrl);
    void refreshConnection();
    void refreshAdminStatus();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [init, refreshConnection, refreshAdminStatus, setActiveCourseLesson, setActiveSection]);

  useEffect(() => {
    if (authUser?.id) {
      void syncAcademyWithCloud();
    }
  }, [authUser?.id, syncAcademyWithCloud]);

  useEffect(() => {
    if (activeSection === 'academy') {
      applyRouteSeo({
        title: 'CodeLab Academy — Learn Programming in English & Hinglish',
        description:
          'Interactive beginner-first courses in Python, JavaScript, TypeScript, HTML, CSS, C, C++, Java, and PHP with bilingual English & Hinglish explanations and hands-on coding.',
        canonicalPath: '/academy',
        robots: 'index, follow',
      });
    } else if (activeSection === 'academy-practice') {
      applyRouteSeo({
        title: 'Practice Arena — CodeLab Academy',
        description:
          'Sharpen coding fundamentals with MCQs, output prediction, debugging drills, and guided coding challenges across 9 languages.',
        canonicalPath: '/academy/practice',
        robots: 'index, follow',
      });
    } else if (activeSection === 'academy-projects') {
      applyRouteSeo({
        title: 'Guided Projects — CodeLab Academy',
        description:
          'Build 27 step-by-step beginner and intermediate coding projects across 9 programming languages and open them in the CodeLab IDE.',
        canonicalPath: '/academy/projects',
        robots: 'index, follow',
      });
    } else if (activeSection === 'academy-progress') {
      applyRouteSeo({
        title: 'My Progress & Streaks — CodeLab Academy',
        description:
          'Track lesson mastery, daily coding streaks, earned achievements, and printable non-accredited learning summaries.',
        canonicalPath: '/academy/progress',
        robots: 'index, follow',
      });
    } else if (activeSection === 'admin-projects') {
      applyRouteSeo({
        title: 'Admin Dashboard — CodeLab AI',
        description: 'Protected administrator publishing dashboard for CodeLab AI.',
        canonicalPath: '/admin/projects',
        robots: 'noindex, nofollow',
      });
    } else if (activeSection === 'templates') {
      applyRouteSeo({
        title: 'Project Templates Library — CodeLab AI',
        description:
          'Browse published coding projects, inspect live sandboxed previews, and copy or download HTML, CSS, and JavaScript source code.',
        canonicalPath: '/templates',
        robots: 'index, follow',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'CodeLab AI Project Templates Library',
          description:
            'Published HTML, CSS, JavaScript, and React projects with interactive previews and copyable source code.',
        },
      });
    } else if (activeSection !== 'template-detail' && activeSection !== 'template-preview') {
      applyRouteSeo({
        title: 'CodeLab AI — Build. Design. Code. Secure. Manage. Deploy.',
        description:
          'Full-stack AI website development platform with visual drag-and-drop builder, CodeMirror & Monaco IDE, sandboxed React/TS/Python execution, and CodeLab Academy.',
        canonicalPath: '/',
        robots: 'index, follow',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: 'CodeLab AI',
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'All',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        },
      });
    }
  }, [activeSection]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable ||
            target.closest('.cm-editor') ||
            target.closest('.monaco-editor'))
      );

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (!isTextInput && e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < PRIMARY_NAV.length) {
          e.preventDefault();
          navigate(PRIMARY_NAV[idx].id);
          setMobileMenuOpen(false);
          setStudioMenuOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.theme, updateSettings]);

  if (!initialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#050B16] text-sm text-[#A8B6C8]">
        Initializing CodeLab AI workspace...
      </div>
    );
  }

  const visiblePrimaryNav = adminAuthenticated
    ? [...PRIMARY_NAV, { id: 'admin-projects' as AppSection, label: 'Admin Dashboard' }]
    : PRIMARY_NAV;

  const renderSection = () => {
    switch (activeSection) {
      case 'academy':
        return academyViewMode === 'course' ? (
          <CourseLessonView
            languageId="python"
            lessonSlug={activeAcademyLessonSlug}
            onNavigateLesson={(lang, slug) => openAcademyCourse(lang, slug)}
            onBack={() => navigate('academy')}
          />
        ) : (
          <AcademyHomeView
            onOpenLesson={(lang, slug) => openAcademyCourse(lang, slug)}
          />
        );
      case 'academy-practice':
        return <AcademyPracticeView onBack={() => navigate('academy')} />;
      case 'academy-projects':
        return <AcademyProjectsView onBack={() => navigate('academy')} />;
      case 'academy-progress':
        return <AcademyProgressView onBack={() => navigate('academy')} />;
      case 'playground':
        return <PlaygroundWorkspace />;
      case 'terminal':
        return <TerminalPackageWorkspace />;
      case 'debug-lab':
        return <DebuggingLabView />;
      case 'testing-lab':
        return <TestingLabView />;
      case 'quality':
        return <CodeQualitySecurityView />;
      case 'reminders':
        return <DailyRemindersView />;
      case 'visual-builder':
        return <VisualBuilderView />;
      case 'ai':
      case 'ai-builder':
        return <AiWebsiteBuilderView />;
      case 'home':
      case 'dashboard':
        return <HomeView />;
      case 'projects':
        return <ProjectsView />;
      case 'templates':
        return (
          <PublishedTemplatesView
            onViewProject={(slug) => navigate('template-detail', slug, null, 'split')}
            onLivePreview={(slug) => navigate('template-preview', slug, null)}
            isAdmin={adminAuthenticated}
            onOpenAdmin={() => navigate('admin-projects')}
          />
        );
      case 'template-detail':
        return (
          <ProjectDetailsView
            slug={selectedSlug || ''}
            initialProject={cachedProject}
            initialViewMode={detailFocusTab}
            onOpenLivePreview={(proj) => navigate('template-preview', proj.slug, proj)}
            onBackToTemplates={() => navigate('templates')}
          />
        );
      case 'template-preview':
        return (
          <ProjectLivePreviewView
            slug={selectedSlug || ''}
            initialProject={cachedProject}
            onBackToDetails={(proj) =>
              navigate('template-detail', selectedSlug || proj?.slug || '', proj ?? null, 'split')
            }
            onViewSourceCode={(proj) =>
              navigate('template-detail', selectedSlug || proj?.slug || '', proj ?? null, 'source')
            }
            onBackToTemplates={() => navigate('templates')}
          />
        );
      case 'admin-projects':
        return (
          <AdminProjectsView
            onViewPublicProject={(slug) => navigate('template-detail', slug, null, 'split')}
          />
        );
      case 'components':
        return <ComponentLibraryView />;
      case 'database':
        return <DatabaseStudioView onOpenAuthModal={() => setAuthModalOpen(true)} />;
      case 'api-playground':
        return <ApiPlaygroundView />;
      case 'seo':
        return <SeoStudioView />;
      case 'security':
        return <SecurityCenterView />;
      case 'performance':
        return <PerformanceStudioView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'integrations':
        return <GitHubIntegrationsView />;
      case 'deployments':
        return <DeploymentsView />;
      case 'devtools':
        return <DeveloperUtilitiesView />;
      case 'docs':
        return <DocsView onOpenShortcuts={() => setShortcutsOpen(true)} />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <ErrorBoundary>
      <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A] dark:bg-[#050B16] dark:text-[#F1F5F9]">
        {/* Primary Top Navigation Header */}
        <header className="relative flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                navigate('home');
                setStudioMenuOpen(false);
              }}
              className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0 text-slate-900 dark:text-[#F1F5F9]"
            >
              CodeLab AI
            </button>

            <div className="relative hidden lg:block">
              <button
                type="button"
                onClick={() => setStudioMenuOpen((o) => !o)}
                className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              >
                <span>Studios</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {studioMenuOpen && (
                <div className="fixed inset-x-4 top-14 z-50 mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]">
                  <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                    {ALL_STUDIOS_MENU.map((grp) => (
                      <div key={grp.group}>
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                          {grp.group}
                        </div>
                        <div className="space-y-1">
                          {grp.items.map((item) => {
                            const Icon = item.icon;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  navigate(item.id);
                                  setStudioMenuOpen(false);
                                }}
                                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs ${
                                  activeSection === item.id
                                    ? 'bg-cyan-500/15 font-semibold text-cyan-700 dark:text-cyan-300'
                                    : 'text-slate-700 hover:bg-slate-100 dark:text-[#A8B6C8] dark:hover:bg-[#101D30]'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span>{item.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Desktop Quick Nav Links */}
          <nav className="hidden items-center gap-4 overflow-x-auto md:flex" aria-label="Primary">
            {visiblePrimaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigate(item.id);
                  setStudioMenuOpen(false);
                }}
                className={`whitespace-nowrap shrink-0 border-b-2 py-3 text-xs font-medium transition-colors ${
                  activeSection === item.id ||
                  (item.id === 'home' && activeSection === 'dashboard') ||
                  (item.id === 'ai-builder' && activeSection === 'ai') ||
                  (item.id === 'templates' &&
                    (activeSection === 'template-detail' || activeSection === 'template-preview'))
                    ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
              title="Cloud Account & Supabase Sync"
            >
              {authProfile?.avatar_url ? (
                <img
                  src={authProfile.avatar_url}
                  alt={authProfile.full_name || 'Account avatar'}
                  className="h-4 w-4 rounded-full border border-cyan-500/40 object-cover"
                />
              ) : (
                <User className="h-3.5 w-3.5 text-cyan-500" />
              )}
              <span className="hidden max-w-[110px] truncate sm:inline">
                {authUser
                  ? authProfile?.username ||
                    authProfile?.full_name ||
                    authUser.email?.split('@')[0] ||
                    'Account'
                  : 'Account'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Open keyboard shortcuts"
              title="Keyboard shortcuts (Alt + K)"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              <Keyboard className="h-4 w-4" />
            </button>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() =>
                void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle color theme"
              title="Toggle color theme (Alt + T)"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden dark:border-[#1E2D45] dark:text-[#A8B6C8]"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile / Tablet Full Studio Drawer */}
        {mobileMenuOpen && (
          <nav className="max-h-[70vh] overflow-y-auto border-b border-slate-200 bg-white p-3 lg:hidden dark:border-[#1E2D45] dark:bg-[#091426]">
            <div className="space-y-4">
              {ALL_STUDIOS_MENU.map((grp) => (
                <div key={grp.group}>
                  <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    {grp.group}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {grp.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            navigate(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`flex min-h-[40px] items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium ${
                            activeSection === item.id
                              ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                              : 'text-slate-700 dark:text-[#A8B6C8]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {adminAuthenticated && (
                <div>
                  <div className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    Administration
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('admin-projects');
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium ${
                      activeSection === 'admin-projects'
                        ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                        : 'text-slate-700 dark:text-[#A8B6C8]'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Admin Dashboard</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}

        {/* Main Content Viewport */}
        <main className="min-h-0 flex-1 overflow-y-auto" onClick={() => studioMenuOpen && setStudioMenuOpen(false)}>
          {renderSection()}
        </main>

        <KeyboardShortcutsModal
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

        {!authModalOpen && (oauthNotice || (authError && authError.startsWith('GitHub sign-in failed:'))) && (
          <div
            role={authError ? 'alert' : 'status'}
            className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border border-cyan-500/35 bg-white/95 p-3.5 text-xs shadow-2xl backdrop-blur-md dark:bg-[#091426]/95"
          >
            {authError ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900 dark:text-[#F1F5F9]">
                {authError ? 'Authentication Error' : 'GitHub Connected'}
              </div>
              <p className="mt-0.5 text-slate-600 dark:text-[#A8B6C8]">
                {authError || oauthNotice}
              </p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="mt-1.5 font-medium text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Open Account
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                clearOAuthNotice();
                clearAuthError();
              }}
              aria-label="Dismiss notification"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#101D30]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
