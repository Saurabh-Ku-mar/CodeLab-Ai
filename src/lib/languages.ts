import type { Extension } from '@codemirror/state';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { sass } from '@codemirror/lang-sass';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { xml } from '@codemirror/lang-xml';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { php } from '@codemirror/lang-php';
import { sql } from '@codemirror/lang-sql';
import { rust } from '@codemirror/lang-rust';
import { StreamLanguage } from '@codemirror/language';
import { go } from '@codemirror/legacy-modes/mode/go';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import type { RuntimeKind, SupportedLanguage } from '../types/ide';

export interface LanguageMeta {
  id: SupportedLanguage;
  label: string;
  extensions: string[];
  runtime: RuntimeKind;
  executable: boolean;
  formattable: boolean;
  runtimeDescription: string;
}

export const LANGUAGE_REGISTRY: Record<SupportedLanguage, LanguageMeta> = {
  html: {
    id: 'html',
    label: 'HTML',
    extensions: ['.html', '.htm'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Executes in a sandboxed iframe with full CSS and DOM support.',
  },
  css: {
    id: 'css',
    label: 'CSS',
    extensions: ['.css'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Applied directly inside the sandboxed preview document.',
  },
  scss: {
    id: 'scss',
    label: 'SCSS',
    extensions: ['.scss'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Compiles SCSS variables and nested rules into CSS for preview.',
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript',
    extensions: ['.js', '.mjs', '.cjs'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Executes in the sandboxed preview or isolated Web Worker.',
  },
  typescript: {
    id: 'typescript',
    label: 'TypeScript',
    extensions: ['.ts'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Transpiled in-browser via Sucrase and executed in the sandbox.',
  },
  jsx: {
    id: 'jsx',
    label: 'JSX (React)',
    extensions: ['.jsx'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Transpiled in-browser with local React 19 ESM runtime.',
  },
  tsx: {
    id: 'tsx',
    label: 'TSX (React + TS)',
    extensions: ['.tsx'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Transpiled in-browser with TypeScript + React 19 ESM runtime.',
  },
  json: {
    id: 'json',
    label: 'JSON',
    extensions: ['.json'],
    runtime: 'json-validator',
    executable: false,
    formattable: true,
    runtimeDescription: 'Validated and formatted in-browser. Importable by web modules.',
  },
  xml: {
    id: 'xml',
    label: 'XML',
    extensions: ['.xml', '.svg'],
    runtime: 'highlight-only',
    executable: false,
    formattable: true,
    runtimeDescription: 'Syntax highlighting and formatting supported.',
  },
  markdown: {
    id: 'markdown',
    label: 'Markdown',
    extensions: ['.md', '.markdown'],
    runtime: 'browser-markdown',
    executable: true,
    formattable: false,
    runtimeDescription: 'Rendered live with sanitized HTML output.',
  },
  python: {
    id: 'python',
    label: 'Python',
    extensions: ['.py'],
    runtime: 'browser-pyodide',
    executable: true,
    formattable: true,
    runtimeDescription: 'Executes in-browser via Pyodide WebAssembly inside an isolated Web Worker.',
  },
  c: {
    id: 'c',
    label: 'C',
    extensions: ['.c', '.h'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Browser-native C compiler runtime is not bundled to keep page weight low and avoid insecure remote shell endpoints.',
  },
  cpp: {
    id: 'cpp',
    label: 'C++',
    extensions: ['.cpp', '.cc', '.cxx', '.hpp'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Browser-native C++ compiler runtime is not bundled to keep page weight low and avoid insecure remote shell endpoints.',
  },
  java: {
    id: 'java',
    label: 'Java',
    extensions: ['.java'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. JVM execution requires an isolated server container.',
  },
  php: {
    id: 'php',
    label: 'PHP',
    extensions: ['.php'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. PHP execution requires a dedicated WASM or isolated server runtime.',
  },
  sql: {
    id: 'sql',
    label: 'SQL',
    extensions: ['.sql'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Connect an SQL database runtime to execute queries.',
  },
  go: {
    id: 'go',
    label: 'Go',
    extensions: ['.go'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Go execution requires an isolated server compiler.',
  },
  rust: {
    id: 'rust',
    label: 'Rust',
    extensions: ['.rs'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Rust execution requires an isolated server compiler.',
  },
  bash: {
    id: 'bash',
    label: 'Bash / Shell',
    extensions: ['.sh', '.bash'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Execute safely inside the isolated Linux Terminal (E2B microVM) when E2B_API_KEY is configured; unrestricted host shell is disabled.',
  },
  plaintext: {
    id: 'plaintext',
    label: 'Plain Text',
    extensions: ['.txt', '.env', '.gitignore'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription: 'Plain text file.',
  },
};

export function detectLanguageFromPath(filePath: string): SupportedLanguage {
  const lower = filePath.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return 'plaintext';
  const ext = lower.slice(dotIdx);
  for (const meta of Object.values(LANGUAGE_REGISTRY)) {
    if (meta.extensions.includes(ext)) {
      return meta.id;
    }
  }
  return 'plaintext';
}

export function getCodeMirrorLanguageExtension(language: SupportedLanguage): Extension[] {
  switch (language) {
    case 'html':
      return [html({ autoCloseTags: true, matchClosingTags: true })];
    case 'css':
      return [css()];
    case 'scss':
      return [sass()];
    case 'javascript':
      return [javascript()];
    case 'typescript':
      return [javascript({ typescript: true })];
    case 'jsx':
      return [javascript({ jsx: true })];
    case 'tsx':
      return [javascript({ jsx: true, typescript: true })];
    case 'json':
      return [json()];
    case 'xml':
      return [xml()];
    case 'markdown':
      return [markdown()];
    case 'python':
      return [python()];
    case 'c':
    case 'cpp':
      return [cpp()];
    case 'java':
      return [java()];
    case 'php':
      return [php()];
    case 'sql':
      return [sql()];
    case 'rust':
      return [rust()];
    case 'go':
      return [StreamLanguage.define(go)];
    case 'bash':
      return [StreamLanguage.define(shell)];
    default:
      return [];
  }
}

export const ALL_LANGUAGES = Object.values(LANGUAGE_REGISTRY);
