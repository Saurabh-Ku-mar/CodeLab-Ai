import { transform } from 'sucrase';
import type { Project, ProjectFile } from '../types/ide';

export interface BundleResult {
  srcDoc: string;
  errors: Array<{ filePath: string; message: string; line?: number }>;
}

/**
 * Lightweight SCSS preprocessor supporting $variables and nested rules.
 */
export function compileBasicScss(scss: string): string {
  const vars = new Map<string, string>();
  const lines = scss.split('\n');
  const withoutVars: string[] = [];

  for (const line of lines) {
    const varMatch = /^\s*(\$[a-zA-Z0-9_-]+)\s*:\s*([^;]+);\s*$/.exec(line);
    if (varMatch) {
      vars.set(varMatch[1], varMatch[2].trim());
    } else {
      withoutVars.push(line);
    }
  }

  let resolved = withoutVars.join('\n');
  for (const [key, val] of vars.entries()) {
    const escaped = key.replace('$', '\\$');
    resolved = resolved.replace(new RegExp(`${escaped}(?![a-zA-Z0-9_-])`, 'g'), val);
  }

  // Flatten simple nested rules: `.parent { color: red; .child { font-size: 12px; } }`
  let output = '';
  let i = 0;
  const selectorStack: string[] = [];
  const propsStack: string[][] = [[]];

  function flushProps() {
    const sel = selectorStack.join(' ').replace(/ &/g, '');
    const props = propsStack[propsStack.length - 1];
    if (sel && props && props.length > 0) {
      const body = props.join('\n  ').trim();
      if (body) output += `${sel} {\n  ${body}\n}\n`;
      propsStack[propsStack.length - 1] = [];
    }
  }

  let buf = '';
  while (i < resolved.length) {
    const ch = resolved[i];
    if (ch === '{') {
      const sel = buf.trim();
      buf = '';
      if (sel.startsWith('@')) {
        // Keep @media/@keyframes verbatim
        let depth = 1;
        let j = i + 1;
        while (j < resolved.length && depth > 0) {
          if (resolved[j] === '{') depth++;
          else if (resolved[j] === '}') depth--;
          j++;
        }
        output += `${sel} {${resolved.slice(i + 1, j - 1)}}\n`;
        i = j;
        continue;
      }
      flushProps();
      selectorStack.push(sel);
      propsStack.push([]);
    } else if (ch === '}') {
      if (buf.trim()) {
        propsStack[propsStack.length - 1]?.push(buf.trim());
      }
      buf = '';
      flushProps();
      selectorStack.pop();
      propsStack.pop();
    } else if (ch === ';') {
      if (buf.trim()) {
        propsStack[propsStack.length - 1]?.push(`${buf.trim()};`);
      }
      buf = '';
    } else {
      buf += ch;
    }
    i++;
  }
  if (buf.trim()) output += buf;
  return output;
}

export function resolveVirtualPath(fromFile: string, specifier: string): string {
  if (!specifier.startsWith('.')) return specifier;
  const baseParts = fromFile.split('/').slice(0, -1);
  const relParts = specifier.split('/');
  for (const part of relParts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }
  return baseParts.join('/');
}

function findProjectFile(files: ProjectFile[], targetPath: string): ProjectFile | undefined {
  const exact = files.find((f) => f.path === targetPath);
  if (exact) return exact;
  const exts = ['.tsx', '.ts', '.jsx', '.js', '.json', '.css', '.scss'];
  for (const ext of exts) {
    const match = files.find((f) => f.path === `${targetPath}${ext}`);
    if (match) return match;
  }
  return undefined;
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function buildSandboxBridgeScript(nonce: string): string {
  return `<script>
(function() {
  const NONCE = ${JSON.stringify(nonce)};
  const send = (type, payload) => {
    try {
      window.parent.postMessage({ channel: 'codelab-preview', nonce: NONCE, type, payload }, '*');
    } catch (_) {}
  };

  const formatArg = (arg) => {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (arg instanceof Error) return arg.stack || arg.message;
    if (typeof arg === 'object') {
      try { return JSON.stringify(arg, null, 2); } catch (_) { return String(arg); }
    }
    return String(arg);
  };

  ['log', 'info', 'warn', 'error'].forEach((level) => {
    const orig = console[level];
    console[level] = function(...args) {
      send('console', { level, args: args.map(formatArg) });
      if (orig) orig.apply(console, args);
    };
  });

  const origClear = console.clear;
  console.clear = function() {
    send('console-clear', {});
    if (origClear) origClear.apply(console);
  };

  window.addEventListener('error', function(event) {
    const msg = event.message || 'Runtime Error';
    const loc = event.filename ? ' (' + event.lineno + ':' + event.colno + ')' : '';
    send('error', { message: msg + loc });
  });

  window.addEventListener('unhandledrejection', function(event) {
    const reason = event.reason instanceof Error ? (event.reason.stack || event.reason.message) : String(event.reason);
    send('error', { message: 'Unhandled Promise Rejection: ' + reason });
  });

  if (typeof window.fetch === 'function') {
    const origFetch = window.fetch.bind(window);
    window.fetch = async function(input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      const method = (init && init.method) || 'GET';
      const id = 'net_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const start = performance.now();
      send('network', { id, method, url, status: 'pending', durationMs: 0, type: 'fetch' });
      try {
        const res = await origFetch(input, init);
        send('network', { id, method, url, status: res.status, durationMs: Math.round(performance.now() - start), type: 'fetch' });
        return res;
      } catch (err) {
        send('network', { id, method, url, status: 'error', durationMs: Math.round(performance.now() - start), type: 'fetch', error: String(err) });
        throw err;
      }
    };
  }

  window.addEventListener('message', function(event) {
    const data = event.data;
    if (!data || data.channel !== 'codelab-preview' || data.nonce !== NONCE) return;
    if (data.type === 'eval') {
      try {
        const result = (0, eval)(data.code);
        send('console', { level: 'result', args: [formatArg(result)] });
      } catch (err) {
        send('console', { level: 'error', args: [formatArg(err)] });
      }
    }
  });
})();
</script>`;
}

export function bundleWebProject(
  project: Project,
  nonce: string,
  originUrl: string
): BundleResult {
  const errors: BundleResult['errors'] = [];
  const entryHtmlFile =
    (project.entryHtmlPath && project.files.find((f) => f.path === project.entryHtmlPath)) ||
    project.files.find((f) => f.path.toLowerCase() === 'index.html') ||
    project.files.find((f) => f.language === 'html');

  const baseHtml =
    entryHtmlFile?.content ||
    `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>${project.name}</title></head>
<body><div id="root"></div></body>
</html>`;
  const entryPath = entryHtmlFile?.path || 'index.html';

  // Build import map for local JS/TS/JSX/TSX/JSON modules + local React 19 ESM vendor modules
  const importMap: Record<string, string> = {
    react: `${originUrl}/vendor/react.mjs`,
    'react-dom/client': `${originUrl}/vendor/react-dom-client.mjs`,
    'react/jsx-runtime': `${originUrl}/vendor/react-jsx-runtime.mjs`,
  };

  // Resolve dependencies declared in package.json via esm.sh (excluding React core already served locally)
  const pkgFile = project.files.find((f) => f.path === 'package.json');
  if (pkgFile) {
    try {
      const parsedPkg = JSON.parse(pkgFile.content) as { dependencies?: Record<string, string> };
      if (parsedPkg.dependencies && typeof parsedPkg.dependencies === 'object') {
        for (const [pkgName, rawVer] of Object.entries(parsedPkg.dependencies)) {
          if (
            pkgName === 'react' ||
            pkgName === 'react-dom' ||
            !/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(pkgName)
          ) {
            continue;
          }
          const cleanVer = String(rawVer || 'latest').replace(/[^a-zA-Z0-9._^-]/g, '') || 'latest';
          importMap[pkgName] = `https://esm.sh/${pkgName}@${cleanVer}?external=react,react-dom`;
          importMap[`${pkgName}/`] = `https://esm.sh/${pkgName}@${cleanVer}/?external=react,react-dom`;
        }
      }
    } catch {
      // Ignore invalid package.json here; diagnostics panel reports JSON syntax error
    }
  }

  const scriptFiles = project.files.filter(
    (f) =>
      f.language === 'javascript' ||
      f.language === 'typescript' ||
      f.language === 'jsx' ||
      f.language === 'tsx' ||
      f.language === 'json'
  );

  for (const file of scriptFiles) {
    let compiledCode = file.content;
    if (file.language === 'json') {
      compiledCode = `export default ${file.content || '{}'};`;
    } else {
      const transforms: Array<'typescript' | 'jsx'> = [];
      if (file.language === 'typescript' || file.language === 'tsx') transforms.push('typescript');
      if (file.language === 'jsx' || file.language === 'tsx') transforms.push('jsx');

      try {
        const res = transform(file.content, {
          transforms,
          jsxRuntime: 'automatic',
          filePath: file.path,
        });
        compiledCode = res.code;
      } catch (err: unknown) {
        const anyErr = err as { loc?: { line: number }; message?: string };
        errors.push({
          filePath: file.path,
          line: anyErr?.loc?.line,
          message: anyErr?.message || 'Transpilation failed',
        });
        compiledCode = `console.error(${JSON.stringify(`Syntax error in ${file.path}: ${anyErr?.message || 'Transpile error'}`)});`;
      }

      // Rewrite relative imports inside ESM modules to canonical `@codelab/<path>` importmap keys
      compiledCode = compiledCode.replace(
        /(\bfrom\s+['"]|\bimport\s+['"]|\bimport\s*\(\s*['"])(\.[^'"]+)(['"])/g,
        (_m, prefix: string, spec: string, quote: string) => {
          const resolved = resolveVirtualPath(file.path, spec);
          const matched = findProjectFile(project.files, resolved);
          const key = matched ? `@codelab/${matched.path}` : `@codelab/${resolved}`;
          return `${prefix}${key}${quote}`;
        }
      );
    }

    const dataUri = `data:text/javascript;base64,${toBase64Utf8(compiledCode)}`;
    importMap[`@codelab/${file.path}`] = dataUri;
  }

  // Rewrite <link rel="stylesheet" href="..."> referencing local files
  let processedHtml = baseHtml.replace(
    /<link\b([^>]*?)href=["']([^"']+)["']([^>]*)>/gi,
    (full, pre: string, href: string, post: string) => {
      if (!/rel\s*=\s*["']stylesheet["']/i.test(pre + post)) return full;
      if (/^https?:\/\//i.test(href)) return full;
      const resolved = resolveVirtualPath(entryPath, href);
      const cssFile = findProjectFile(project.files, resolved);
      if (!cssFile) return full;
      const cssText = cssFile.language === 'scss' ? compileBasicScss(cssFile.content) : cssFile.content;
      return `<style data-source="${cssFile.path}">\n${cssText}\n</style>`;
    }
  );

  // Rewrite <script src="..."> referencing local files
  processedHtml = processedHtml.replace(
    /<script\b([^>]*?)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (full, pre: string, src: string, post: string) => {
      if (/^https?:\/\//i.test(src)) return full;
      const resolved = resolveVirtualPath(entryPath, src);
      const targetFile = findProjectFile(project.files, resolved);
      if (!targetFile) return full;

      const isModule =
        /type\s*=\s*["']module["']/i.test(pre + post) ||
        targetFile.language === 'typescript' ||
        targetFile.language === 'jsx' ||
        targetFile.language === 'tsx';

      if (isModule) {
        return `<script type="module">import "@codelab/${targetFile.path}";</script>`;
      }

      // Classic script
      let code = targetFile.content;
      if (targetFile.language === 'typescript') {
        try {
          code = transform(code, { transforms: ['typescript'], filePath: targetFile.path }).code;
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Transpile error';
          errors.push({ filePath: targetFile.path, message: msg });
        }
      }
      return `<script data-source="${targetFile.path}">\n${code}\n</script>`;
    }
  );

  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https: ${originUrl}; img-src * data: blob:; style-src 'self' 'unsafe-inline' https: data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https: ${originUrl}; connect-src *;" />`;
  const importMapTag = `<script type="importmap">\n${JSON.stringify({ imports: importMap }, null, 2)}\n</script>`;
  const bridgeTag = buildSandboxBridgeScript(nonce);

  const injection = `${cspMeta}\n${importMapTag}\n${bridgeTag}`;

  if (/<head\b[^>]*>/i.test(processedHtml)) {
    processedHtml = processedHtml.replace(/<head\b([^>]*)>/i, `<head$1>\n${injection}`);
  } else {
    processedHtml = `<!DOCTYPE html><html><head>${injection}</head><body>${processedHtml}</body></html>`;
  }

  return { srcDoc: processedHtml, errors };
}
