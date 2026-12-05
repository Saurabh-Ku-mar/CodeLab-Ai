import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Search, X } from 'lucide-react';
import {
  KEYBOARD_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  type ShortcutCategory,
} from '../lib/shortcuts';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

function detectIsMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ShortcutCategory>('All');
  const [platformMode, setPlatformMode] = useState<'auto' | 'win' | 'mac'>('auto');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isMac = useMemo(() => {
    if (platformMode === 'mac') return true;
    if (platformMode === 'win') return false;
    return detectIsMac();
  }, [platformMode]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const filteredShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KEYBOARD_SHORTCUTS.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const keysText = (isMac && item.macKeys ? item.macKeys : item.keys).join(' ').toLowerCase();
      return (
        item.action.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        keysText.includes(q)
      );
    });
  }, [query, selectedCategory, isMac]);

  const groupedShortcuts = useMemo(() => {
    const groups: Array<{ category: ShortcutCategory; items: typeof filteredShortcuts }> = [];
    for (const cat of SHORTCUT_CATEGORIES) {
      const items = filteredShortcuts.filter((i) => i.category === cat);
      if (items.length > 0) {
        groups.push({ category: cat, items });
      }
    }
    return groups;
  }, [filteredShortcuts]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#1E2D45] dark:bg-[#091426]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-[#1E2D45]">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            <div>
              <h2
                id="shortcuts-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-[#F1F5F9]"
              >
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#718096]">
                CodeMirror 6 editor commands, workspace actions, and global navigation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="hidden items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs sm:flex dark:border-[#1E2D45] dark:bg-[#050B16]"
              role="group"
              aria-label="Keybinding layout"
            >
              <button
                type="button"
                onClick={() => setPlatformMode('win')}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  !isMac
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8]'
                }`}
              >
                Win / Linux
              </button>
              <button
                type="button"
                onClick={() => setPlatformMode('mac')}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  isMac
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#101D30] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B6C8]'
                }`}
              >
                macOS
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close keyboard shortcuts modal"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-cyan-500 dark:text-[#A8B6C8] dark:hover:bg-[#101D30] dark:hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Category Filters */}
        <div className="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#1E2D45] dark:bg-[#050B16]">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 focus-within:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#091426]">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shortcuts by action or key (e.g. Fold, Find, Alt, Save)..."
              aria-label="Filter keyboard shortcuts"
              className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#718096]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['All', ...SHORTCUT_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-cyan-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900 dark:bg-[#091426] dark:text-[#A8B6C8] dark:ring-[#1E2D45] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Shortcuts List */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {groupedShortcuts.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-[#718096]">
              No shortcuts match &quot;{query}&quot;.
            </div>
          ) : (
            <div className="space-y-6">
              {groupedShortcuts.map((group) => (
                <section key={group.category}>
                  <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-cyan-700 dark:text-cyan-400">
                    {group.category}
                  </h3>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white dark:divide-[#152339] dark:border-[#1E2D45] dark:bg-[#050B16]">
                    {group.items.map((item) => {
                      const activeKeys = isMac && item.macKeys ? item.macKeys : item.keys;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-900 dark:text-[#F1F5F9]">
                              {item.action}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#718096]">
                              {item.description}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1" aria-label={activeKeys.join(' + ')}>
                            {activeKeys.map((keyLabel, idx) => (
                              <React.Fragment key={`${item.id}_k_${idx}`}>
                                {idx > 0 && (
                                  <span className="text-[10px] text-slate-400 dark:text-[#718096]">+</span>
                                )}
                                <kbd className="inline-flex min-w-[24px] items-center justify-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-800 dark:border-[#243856] dark:bg-[#101D30] dark:text-[#F1F5F9]">
                                  {keyLabel}
                                </kbd>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-500 dark:border-[#1E2D45] dark:bg-[#091426] dark:text-[#718096]">
          <span>{filteredShortcuts.length} shortcuts shown</span>
          <span>Press Esc to close</span>
        </div>
      </div>
    </div>
  );
};
