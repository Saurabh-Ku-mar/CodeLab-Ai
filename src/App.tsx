import React, { useEffect, useState } from 'react';
import { Keyboard, Menu, Moon, Sun, X } from 'lucide-react';
import { AiAssistantPanel } from './components/AiAssistantPanel';
import { DocsView, HomeView, ProjectsView, SettingsView, TemplatesView } from './components/AppViews';
import { DevToolsView } from './components/DevToolsView';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { PlaygroundWorkspace } from './components/PlaygroundWorkspace';
import { useIdeStore } from './store/useIdeStore';
import type { AppSection } from './types/ide';

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'playground', label: 'Playground' },
  { id: 'projects', label: 'My Projects' },
  { id: 'templates', label: 'Templates' },
  { id: 'devtools', label: 'Tools' },
  { id: 'docs', label: 'Docs' },
  { id: 'settings', label: 'Settings' },
  { id: 'ai', label: 'AI Assistant' },
];

export default function App() {
  const initialized = useIdeStore((s) => s.initialized);
  const init = useIdeStore((s) => s.init);
  const activeSection = useIdeStore((s) => s.activeSection);
  const setActiveSection = useIdeStore((s) => s.setActiveSection);
  const settings = useIdeStore((s) => s.settings);
  const updateSettings = useIdeStore((s) => s.updateSettings);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable ||
            target.closest('.cm-editor'))
      );

      // Alt + K: Toggle Keyboard Shortcuts modal anywhere
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      // Shift + ? outside text inputs / CodeMirror editor
      if (!isTextInput && e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      // Alt + T: Toggle Dark / Light theme
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
        return;
      }

      // Alt + 1..8: Global section navigation
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < NAV_ITEMS.length) {
          e.preventDefault();
          setActiveSection(NAV_ITEMS[idx].id);
          setMobileMenuOpen(false);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [settings.theme, updateSettings, setActiveSection]);

  if (!initialized) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#050B16] text-sm text-[#A8B6C8]">
        Initializing CodeLab AI workspace...
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A] dark:bg-[#050B16] dark:text-[#F1F5F9]">
      {/* Primary Top Navigation Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 dark:border-[#1E2D45] dark:bg-[#091426]">
        <button
          type="button"
          onClick={() => setActiveSection('home')}
          className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0 text-slate-900 dark:text-[#F1F5F9]"
        >
          CodeLab AI
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden items-center gap-5 overflow-x-auto md:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`whitespace-nowrap shrink-0 border-b-2 py-3 text-xs font-medium transition-colors ${
                activeSection === item.id
                  ? 'border-cyan-500 text-cyan-600 dark:text-cyan-400'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Open keyboard shortcuts"
            title="Keyboard shortcuts (Alt + K)"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-[#1E2D45] dark:text-[#A8B6C8] dark:hover:bg-[#101D30]"
          >
            <Keyboard className="h-4 w-4" />
          </button>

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
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 md:hidden dark:border-[#1E2D45] dark:text-[#A8B6C8]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav className="border-b border-slate-200 bg-white p-2 md:hidden dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="grid grid-cols-2 gap-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`min-h-[40px] rounded-lg px-3 text-left text-xs font-medium ${
                  activeSection === item.id
                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-700 dark:text-[#A8B6C8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}

      {/* Main Content Viewport */}
      <main className="min-h-0 flex-1 overflow-y-auto">
        {activeSection === 'playground' ? (
          <PlaygroundWorkspace />
        ) : activeSection === 'home' ? (
          <HomeView />
        ) : activeSection === 'projects' ? (
          <ProjectsView />
        ) : activeSection === 'templates' ? (
          <TemplatesView />
        ) : activeSection === 'devtools' ? (
          <DevToolsView />
        ) : activeSection === 'docs' ? (
          <DocsView onOpenShortcuts={() => setShortcutsOpen(true)} />
        ) : activeSection === 'settings' ? (
          <SettingsView />
        ) : (
          <div className="mx-auto h-full max-w-5xl p-4 md:p-6">
            <div className="h-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#1E2D45]">
              <AiAssistantPanel />
            </div>
          </div>
        )}
      </main>

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
