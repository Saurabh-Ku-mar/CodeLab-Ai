# CodeLab AI

CodeLab AI is a browser-based online coding playground and multi-file Web IDE built with React, TypeScript, Tailwind CSS, CodeMirror 6, Zustand, IndexedDB, Pyodide WebAssembly, and an Express server.

## Features

- **Multi-File CodeMirror 6 Editor**: Syntax highlighting across 20 languages, line numbers, code folding, bracket matching, find & replace, undo/redo, and formatting.
- **Sandboxed Web Preview**: Multi-file HTML, CSS, SCSS, JavaScript, TypeScript, JSX, TSX, and React 19 projects execute inside an origin-isolated `<iframe sandbox="allow-scripts allow-forms allow-modals">` with live console, error, and fetch network capture.
- **On-Demand Python Execution**: Executes Python 3 code inside an isolated Web Worker using Pyodide WebAssembly with download progress and worker termination (`Stop`).
- **11 Starter Templates**: Blank HTML, Portfolio, Landing Page, Responsive Dashboard, Login Page, Registration Page, Blog, E-Commerce Frontend, React TSX App, Modular JavaScript App, and Python Playground.
- **17 Developer Tools**: JSON validator/formatter, HTML validator, CSS diagnostics, code formatter/minifier, regex tester, Markdown preview, color/WCAG contrast picker, Base64/URL/HTML entity codecs, timestamp converter, diff viewer, and cross-file search.
- **Local-First Persistence & ZIP Import/Export**: Projects, settings, and restore snapshots persist in IndexedDB. Export or import `.zip` archives with path-traversal and size limits.
- **Optional AI Coding Assistant**: Server-side Gemini integration behind `/api/ai/*` with diff review before applying changes. All core IDE features operate without any AI key.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
