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

export const PRIMARY_LANGUAGE_IDS = [
  'python',
  'javascript',
  'typescript',
  'html',
  'css',
  'c',
  'cpp',
  'java',
  'php',
] as const;

export type PrimaryLanguageId = (typeof PRIMARY_LANGUAGE_IDS)[number];

export interface LanguageMeta {
  id: SupportedLanguage;
  label: string;
  shortTag: string;
  extensions: string[];
  runtime: RuntimeKind;
  executable: boolean;
  sandboxExecutable?: boolean;
  formattable: boolean;
  supportsBrowserPackages?: boolean;
  runtimeDescription: string;
}

export const LANGUAGE_REGISTRY: Record<SupportedLanguage, LanguageMeta> = {
  python: {
    id: 'python',
    label: 'Python',
    shortTag: 'PY',
    extensions: ['.py'],
    runtime: 'browser-pyodide',
    executable: true,
    sandboxExecutable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription:
      'Executes in-browser via Pyodide WebAssembly (with interactive input() & micropip) or inside the isolated Linux sandbox.',
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript',
    shortTag: 'JS',
    extensions: ['.js', '.mjs', '.cjs'],
    runtime: 'browser-web',
    executable: true,
    sandboxExecutable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription:
      'Executes in the sandboxed browser Web Worker / preview or Node.js inside the isolated Linux sandbox.',
  },
  typescript: {
    id: 'typescript',
    label: 'TypeScript',
    shortTag: 'TS',
    extensions: ['.ts'],
    runtime: 'browser-web',
    executable: true,
    sandboxExecutable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription:
      'Compiled via Sucrase before browser Web Worker execution or run inside the isolated Linux sandbox.',
  },
  html: {
    id: 'html',
    label: 'HTML',
    shortTag: 'HTML',
    extensions: ['.html', '.htm'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription: 'Executes in a sandboxed iframe with full CSS and DOM support.',
  },
  css: {
    id: 'css',
    label: 'CSS',
    shortTag: 'CSS',
    extensions: ['.css'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription: 'Applied directly inside the sandboxed preview document.',
  },
  c: {
    id: 'c',
    label: 'C',
    shortTag: 'C',
    extensions: ['.c', '.h'],
    runtime: 'highlight-only',
    executable: false,
    sandboxExecutable: true,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Compiles and executes via GCC in an isolated Linux sandbox when E2B_API_KEY is configured.',
  },
  cpp: {
    id: 'cpp',
    label: 'C++',
    shortTag: 'C++',
    extensions: ['.cpp', '.cc', '.cxx', '.hpp'],
    runtime: 'highlight-only',
    executable: false,
    sandboxExecutable: true,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Compiles and executes via G++ in an isolated Linux sandbox when E2B_API_KEY is configured.',
  },
  java: {
    id: 'java',
    label: 'Java',
    shortTag: 'JAVA',
    extensions: ['.java'],
    runtime: 'highlight-only',
    executable: false,
    sandboxExecutable: true,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Compiles and executes via OpenJDK (javac/java) in an isolated Linux sandbox when E2B_API_KEY is configured.',
  },
  php: {
    id: 'php',
    label: 'PHP',
    shortTag: 'PHP',
    extensions: ['.php'],
    runtime: 'highlight-only',
    executable: false,
    sandboxExecutable: true,
    formattable: false,
    runtimeDescription:
      'Syntax highlighting & editing active. Validates and runs via PHP CLI in an isolated Linux sandbox when E2B_API_KEY is configured.',
  },
  scss: {
    id: 'scss',
    label: 'SCSS',
    shortTag: 'SCSS',
    extensions: ['.scss'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    runtimeDescription: 'Compiles SCSS variables and nested rules into CSS for preview.',
  },
  jsx: {
    id: 'jsx',
    label: 'JSX (React)',
    shortTag: 'JSX',
    extensions: ['.jsx'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription: 'Transpiled in-browser with local React 19 ESM runtime.',
  },
  tsx: {
    id: 'tsx',
    label: 'TSX (React + TS)',
    shortTag: 'TSX',
    extensions: ['.tsx'],
    runtime: 'browser-web',
    executable: true,
    formattable: true,
    supportsBrowserPackages: true,
    runtimeDescription: 'Transpiled in-browser with TypeScript + React 19 ESM runtime.',
  },
  json: {
    id: 'json',
    label: 'JSON',
    shortTag: 'JSON',
    extensions: ['.json'],
    runtime: 'json-validator',
    executable: false,
    formattable: true,
    runtimeDescription: 'Validated and formatted in-browser. Importable by web modules.',
  },
  xml: {
    id: 'xml',
    label: 'XML',
    shortTag: 'XML',
    extensions: ['.xml', '.svg'],
    runtime: 'highlight-only',
    executable: false,
    formattable: true,
    runtimeDescription: 'Syntax highlighting and formatting supported.',
  },
  markdown: {
    id: 'markdown',
    label: 'Markdown',
    shortTag: 'MD',
    extensions: ['.md', '.markdown'],
    runtime: 'browser-markdown',
    executable: true,
    formattable: false,
    runtimeDescription: 'Rendered live with sanitized HTML output.',
  },
  sql: {
    id: 'sql',
    label: 'SQL',
    shortTag: 'SQL',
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
    shortTag: 'GO',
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
    shortTag: 'RS',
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
    shortTag: 'SH',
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
    shortTag: 'TXT',
    extensions: ['.txt', '.env', '.gitignore'],
    runtime: 'highlight-only',
    executable: false,
    formattable: false,
    runtimeDescription: 'Plain text file.',
  },
};

export const PRIMARY_LANGUAGES: LanguageMeta[] = PRIMARY_LANGUAGE_IDS.map(
  (id) => LANGUAGE_REGISTRY[id]
);

export const LANGUAGE_STARTERS: Record<
  PrimaryLanguageId,
  { defaultFileName: string; content: string }
> = {
  python: {
    defaultFileName: 'main.py',
    content: `def greet(name: str) -> str:
    return f"Hello, {name}! Welcome to CodeLab AI."

if __name__ == "__main__":
    print(greet("Developer"))
`,
  },
  javascript: {
    defaultFileName: 'main.js',
    content: `const items = ["CodeLab", "JS Worker", "Node Sandbox"];
console.log("Running JavaScript:", items.join(" -> "));
`,
  },
  typescript: {
    defaultFileName: 'main.ts',
    content: `interface Task {
  id: number;
  title: string;
}

const task: Task = { id: 1, title: "Type-safe TypeScript execution" };
console.log(\`[\${task.id}] \${task.title}\`);
`,
  },
  html: {
    defaultFileName: 'index.html',
    content: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>CodeLab AI Preview</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <main class="card">
      <h1>Hello from CodeLab AI</h1>
      <p>Edit HTML and CSS for instant sandboxed live preview.</p>
    </main>
  </body>
</html>
`,
  },
  css: {
    defaultFileName: 'styles.css',
    content: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: system-ui, sans-serif;
  background: #050b16;
  color: #f1f5f9;
}

.card {
  padding: 2rem;
  border-radius: 1rem;
  border: 1px solid rgba(34, 211, 238, 0.35);
  background: #091426;
}
`,
  },
  c: {
    defaultFileName: 'main.c',
    content: `#include <stdio.h>

int main(void) {
    printf("Hello from C (GCC isolated sandbox)!\\n");
    return 0;
}
`,
  },
  cpp: {
    defaultFileName: 'main.cpp',
    content: `#include <iostream>
#include <vector>

int main() {
    std::vector<int> nums = {1, 2, 3, 4};
    std::cout << "Hello from C++20! Count=" << nums.size() << std::endl;
    return 0;
}
`,
  },
  java: {
    defaultFileName: 'Main.java',
    content: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java (OpenJDK isolated sandbox)!");
    }
}
`,
  },
  php: {
    defaultFileName: 'index.php',
    content: `<?php
$stack = ["CodeLab AI", "PHP CLI", "Isolated Sandbox"];
echo implode(" | ", $stack) . PHP_EOL;
`,
  },
};

export function isPrimaryLanguage(lang: SupportedLanguage): lang is PrimaryLanguageId {
  return (PRIMARY_LANGUAGE_IDS as readonly string[]).includes(lang);
}

export function isWebPreviewLanguage(lang?: SupportedLanguage): boolean {
  return (
    lang === 'html' ||
    lang === 'css' ||
    lang === 'scss' ||
    lang === 'jsx' ||
    lang === 'tsx' ||
    lang === 'markdown'
  );
}

export function supportsPackagesForLanguage(lang?: SupportedLanguage): boolean {
  if (!lang) return false;
  return Boolean(LANGUAGE_REGISTRY[lang]?.supportsBrowserPackages);
}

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
