export type ShortcutCategory =
  | 'Global Navigation'
  | 'Workspace & Execution'
  | 'Editor & Selection'
  | 'Search & Code Folding';

export interface KeyboardShortcutItem {
  id: string;
  category: ShortcutCategory;
  action: string;
  description: string;
  keys: string[];
  macKeys?: string[];
}

export const KEYBOARD_SHORTCUTS: KeyboardShortcutItem[] = [
  // Global Navigation
  {
    id: 'nav-shortcuts-modal',
    category: 'Global Navigation',
    action: 'Open Keyboard Shortcuts',
    description: 'Open or toggle this keyboard shortcuts reference modal',
    keys: ['Alt', 'K'],
  },
  {
    id: 'nav-shortcuts-question',
    category: 'Global Navigation',
    action: 'Quick Shortcuts Help',
    description: 'Open shortcuts modal when focus is outside text inputs',
    keys: ['Shift', '?'],
  },
  {
    id: 'nav-theme',
    category: 'Global Navigation',
    action: 'Toggle Color Theme',
    description: 'Switch between Dark Navy and Light theme',
    keys: ['Alt', 'T'],
  },
  {
    id: 'nav-home',
    category: 'Global Navigation',
    action: 'Go to Home',
    description: 'Navigate to the Home overview',
    keys: ['Alt', '1'],
  },
  {
    id: 'nav-academy',
    category: 'Global Navigation',
    action: 'Go to CodeLab Academy',
    description: 'Browse all 9 beginner programming courses in English & Hinglish',
    keys: ['Alt', '2'],
  },
  {
    id: 'nav-practice',
    category: 'Global Navigation',
    action: 'Go to Practice Arena',
    description: 'Solve coding drills, output prediction, and debugging exercises',
    keys: ['Alt', '3'],
  },
  {
    id: 'nav-projects-track',
    category: 'Global Navigation',
    action: 'Go to Guided Projects',
    description: 'Build 27 step-by-step guided coding projects across 9 languages',
    keys: ['Alt', '4'],
  },
  {
    id: 'nav-progress',
    category: 'Global Navigation',
    action: 'Go to My Progress',
    description: 'Track streaks, completed lessons, badges, and daily challenges',
    keys: ['Alt', '5'],
  },
  {
    id: 'nav-playground',
    category: 'Global Navigation',
    action: 'Go to IDE',
    description: 'Navigate to the CodeLab AI IDE workspace',
    keys: ['Alt', '6'],
  },
  {
    id: 'nav-templates',
    category: 'Global Navigation',
    action: 'Go to Templates',
    description: 'Browse starter project templates and live previews',
    keys: ['Alt', '7'],
  },
  {
    id: 'nav-deploy',
    category: 'Global Navigation',
    action: 'Go to Deploy',
    description: 'Open Vercel deployment, Dockerfiles, and export options',
    keys: ['Alt', '8'],
  },
  {
    id: 'nav-close-modal',
    category: 'Global Navigation',
    action: 'Close Modal / Search Panel',
    description: 'Dismiss open dialogs or active search bar',
    keys: ['Esc'],
  },

  // Workspace & Execution
  {
    id: 'ws-save',
    category: 'Workspace & Execution',
    action: 'Save & Create Snapshot',
    description: 'Save project to IndexedDB and record a local restore point',
    keys: ['Ctrl', 'S'],
    macKeys: ['Cmd', 'S'],
  },
  {
    id: 'ws-run',
    category: 'Workspace & Execution',
    action: 'Run Project / Execute File',
    description: 'Refresh web preview or execute Python/JS in worker',
    keys: ['Ctrl', 'Enter'],
    macKeys: ['Cmd', 'Enter'],
  },

  // Editor & Selection (CodeMirror 6)
  {
    id: 'cm-undo',
    category: 'Editor & Selection',
    action: 'Undo',
    description: 'Revert the last edit in the active file',
    keys: ['Ctrl', 'Z'],
    macKeys: ['Cmd', 'Z'],
  },
  {
    id: 'cm-redo',
    category: 'Editor & Selection',
    action: 'Redo',
    description: 'Reapply the last undone edit',
    keys: ['Ctrl', 'Y'],
    macKeys: ['Cmd', 'Shift', 'Z'],
  },
  {
    id: 'cm-indent',
    category: 'Editor & Selection',
    action: 'Indent Selection / Line',
    description: 'Increase indentation by configured tab size',
    keys: ['Tab'],
  },
  {
    id: 'cm-outdent',
    category: 'Editor & Selection',
    action: 'Outdent Selection / Line',
    description: 'Decrease indentation by configured tab size',
    keys: ['Shift', 'Tab'],
  },
  {
    id: 'cm-comment',
    category: 'Editor & Selection',
    action: 'Toggle Line Comment',
    description: 'Comment or uncomment the current line or selection',
    keys: ['Ctrl', '/'],
    macKeys: ['Cmd', '/'],
  },
  {
    id: 'cm-move-line-up',
    category: 'Editor & Selection',
    action: 'Move Line Up',
    description: 'Swap the current line or selection with the line above',
    keys: ['Alt', '↑'],
  },
  {
    id: 'cm-move-line-down',
    category: 'Editor & Selection',
    action: 'Move Line Down',
    description: 'Swap the current line or selection with the line below',
    keys: ['Alt', '↓'],
  },
  {
    id: 'cm-copy-line-up',
    category: 'Editor & Selection',
    action: 'Duplicate Line Up',
    description: 'Copy the current line or selection above',
    keys: ['Shift', 'Alt', '↑'],
  },
  {
    id: 'cm-copy-line-down',
    category: 'Editor & Selection',
    action: 'Duplicate Line Down',
    description: 'Copy the current line or selection below',
    keys: ['Shift', 'Alt', '↓'],
  },
  {
    id: 'cm-delete-line',
    category: 'Editor & Selection',
    action: 'Delete Line',
    description: 'Remove the entire current line',
    keys: ['Ctrl', 'Shift', 'K'],
    macKeys: ['Cmd', 'Shift', 'K'],
  },
  {
    id: 'cm-select-line',
    category: 'Editor & Selection',
    action: 'Select Line',
    description: 'Expand selection to the full current line',
    keys: ['Ctrl', 'L'],
    macKeys: ['Cmd', 'L'],
  },
  {
    id: 'cm-select-all',
    category: 'Editor & Selection',
    action: 'Select All',
    description: 'Select all text in the active editor tab',
    keys: ['Ctrl', 'A'],
    macKeys: ['Cmd', 'A'],
  },
  {
    id: 'cm-matching-bracket',
    category: 'Editor & Selection',
    action: 'Jump to Matching Bracket',
    description: 'Move cursor to the paired opening or closing bracket',
    keys: ['Ctrl', 'Shift', '\\'],
    macKeys: ['Cmd', 'Shift', '\\'],
  },

  // Search & Code Folding (CodeMirror 6)
  {
    id: 'cm-find',
    category: 'Search & Code Folding',
    action: 'Find & Replace',
    description: 'Open the CodeMirror search and replace panel',
    keys: ['Ctrl', 'F'],
    macKeys: ['Cmd', 'F'],
  },
  {
    id: 'cm-find-next',
    category: 'Search & Code Folding',
    action: 'Find Next Match',
    description: 'Jump to the next search result',
    keys: ['F3'],
    macKeys: ['Cmd', 'G'],
  },
  {
    id: 'cm-find-prev',
    category: 'Search & Code Folding',
    action: 'Find Previous Match',
    description: 'Jump to the previous search result',
    keys: ['Shift', 'F3'],
    macKeys: ['Cmd', 'Shift', 'G'],
  },
  {
    id: 'cm-select-matches',
    category: 'Search & Code Folding',
    action: 'Select All Search Matches',
    description: 'Create cursors for every match in the current file',
    keys: ['Ctrl', 'Shift', 'L'],
    macKeys: ['Cmd', 'Shift', 'L'],
  },
  {
    id: 'cm-goto-line',
    category: 'Search & Code Folding',
    action: 'Go to Line',
    description: 'Jump directly to a specific line number',
    keys: ['Alt', 'G'],
  },
  {
    id: 'cm-fold',
    category: 'Search & Code Folding',
    action: 'Fold Code Block',
    description: 'Collapse the foldable block at the cursor',
    keys: ['Ctrl', 'Shift', '['],
    macKeys: ['Cmd', 'Alt', '['],
  },
  {
    id: 'cm-unfold',
    category: 'Search & Code Folding',
    action: 'Unfold Code Block',
    description: 'Expand the folded block at the cursor',
    keys: ['Ctrl', 'Shift', ']'],
    macKeys: ['Cmd', 'Alt', ']'],
  },
  {
    id: 'cm-fold-all',
    category: 'Search & Code Folding',
    action: 'Fold All Blocks',
    description: 'Collapse all top-level foldable blocks in the file',
    keys: ['Ctrl', 'Alt', '['],
  },
  {
    id: 'cm-unfold-all',
    category: 'Search & Code Folding',
    action: 'Unfold All Blocks',
    description: 'Expand all folded code blocks in the file',
    keys: ['Ctrl', 'Alt', ']'],
  },
];

export const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  'Global Navigation',
  'Workspace & Execution',
  'Editor & Selection',
  'Search & Code Folding',
];
