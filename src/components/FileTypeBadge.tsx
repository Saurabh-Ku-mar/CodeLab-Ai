import React from 'react';
import {
  Braces,
  Coffee,
  Cpu,
  FileCode2,
  FileText,
  Globe,
  Palette,
  Server,
  Terminal,
} from 'lucide-react';
import type { SupportedLanguage } from '../types/ide';

interface FileTypeBadgeProps {
  language: SupportedLanguage;
  compact?: boolean;
}

const BADGE_STYLE: Record<
  SupportedLanguage,
  { color: string; tag: string; icon: React.ComponentType<{ className?: string }> }
> = {
  python: { color: 'text-sky-500 dark:text-sky-400', tag: 'PY', icon: Terminal },
  javascript: { color: 'text-amber-500 dark:text-amber-400', tag: 'JS', icon: Braces },
  typescript: { color: 'text-cyan-600 dark:text-cyan-400', tag: 'TS', icon: FileCode2 },
  html: { color: 'text-orange-500 dark:text-orange-400', tag: 'HTML', icon: Globe },
  css: { color: 'text-blue-500 dark:text-blue-400', tag: 'CSS', icon: Palette },
  c: { color: 'text-indigo-500 dark:text-indigo-400', tag: 'C', icon: Cpu },
  cpp: { color: 'text-violet-500 dark:text-violet-400', tag: 'C++', icon: Cpu },
  java: { color: 'text-rose-500 dark:text-rose-400', tag: 'JAVA', icon: Coffee },
  php: { color: 'text-purple-500 dark:text-purple-400', tag: 'PHP', icon: Server },
  scss: { color: 'text-pink-500 dark:text-pink-400', tag: 'SCSS', icon: Palette },
  jsx: { color: 'text-cyan-500 dark:text-cyan-300', tag: 'JSX', icon: FileCode2 },
  tsx: { color: 'text-cyan-600 dark:text-cyan-300', tag: 'TSX', icon: FileCode2 },
  json: { color: 'text-emerald-500 dark:text-emerald-400', tag: 'JSON', icon: Braces },
  xml: { color: 'text-amber-600 dark:text-amber-300', tag: 'XML', icon: FileCode2 },
  markdown: { color: 'text-slate-500 dark:text-slate-300', tag: 'MD', icon: FileText },
  sql: { color: 'text-teal-500 dark:text-teal-400', tag: 'SQL', icon: FileCode2 },
  go: { color: 'text-cyan-500 dark:text-cyan-300', tag: 'GO', icon: FileCode2 },
  rust: { color: 'text-orange-600 dark:text-orange-400', tag: 'RS', icon: Cpu },
  bash: { color: 'text-emerald-500 dark:text-emerald-300', tag: 'SH', icon: Terminal },
  plaintext: { color: 'text-slate-400 dark:text-slate-500', tag: 'TXT', icon: FileText },
};

export const FileTypeBadge: React.FC<FileTypeBadgeProps> = ({ language, compact = false }) => {
  const entry = BADGE_STYLE[language] || BADGE_STYLE.plaintext;
  const Icon = entry.icon;

  return (
    <span className="inline-flex shrink-0 items-center gap-1" title={entry.tag}>
      <Icon className={`h-3.5 w-3.5 shrink-0 ${entry.color}`} />
      {!compact && (
        <span className={`font-mono text-[9px] font-bold tracking-tight ${entry.color}`}>
          {entry.tag}
        </span>
      )}
    </span>
  );
};
