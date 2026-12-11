import JSZip from 'jszip';
import { triggerBlobDownload } from './zip';

export interface StandalonePreviewOptions {
  title: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
  nonce: string;
}

function buildErrorBridgeScript(nonce: string): string {
  return `<script>
(function() {
  var NONCE = ${JSON.stringify(nonce)};
  function reportError(msg) {
    try {
      window.parent.postMessage({ channel: 'codelab-template-preview', nonce: NONCE, type: 'error', message: String(msg) }, '*');
    } catch (_) {}
  }
  window.addEventListener('error', function(e) {
    var loc = e.lineno ? ' (line ' + e.lineno + ')' : '';
    reportError((e.message || 'Script runtime error') + loc);
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason && e.reason.message ? e.reason.message : String(e.reason || 'Unhandled promise rejection');
    reportError(reason);
  });
})();
</script>`;
}

export function buildStandaloneProjectSrcDoc(opts: StandalonePreviewOptions): string {
  const html = (opts.htmlCode || '').trim();
  const css = (opts.cssCode || '').trim();
  const js = (opts.jsCode || '').trim();

  if (!html && !css && !js) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${opts.title.replace(/</g, '&lt;')}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: system-ui, sans-serif; background: #050B16; color: #94A3B8; text-align: center; padding: 24px; }
    .box { max-width: 420px; border: 1px solid #1E2D45; border-radius: 12px; padding: 24px; background: #091426; }
    h1 { margin: 0 0 8px; font-size: 16px; color: #F1F5F9; }
    p { margin: 0; font-size: 13px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="box">
    <h1>No preview markup yet</h1>
    <p>Add HTML, CSS, or JavaScript source code to render an interactive live preview.</p>
  </div>
</body>
</html>`;
  }

  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob: https:; script-src 'unsafe-inline' https: blob:; style-src 'unsafe-inline' https: data:; img-src * data: blob:; font-src https: data:; connect-src https:; object-src 'none'; base-uri 'none';" />`;
  const bridge = buildErrorBridgeScript(opts.nonce);
  const styleBlock = css ? `<style data-codelab-css>\n${css}\n</style>` : '';
  const scriptBlock = js
    ? `<script data-codelab-js>\ntry {\n${js}\n} catch (err) {\n  window.dispatchEvent(new ErrorEvent('error', { message: err && err.message ? err.message : String(err) }));\n}\n</script>`
    : '';

  const hasDocShell = /<html\b|<head\b|<body\b/i.test(html);
  if (hasDocShell) {
    let doc = html;
    if (/<head\b[^>]*>/i.test(doc)) {
      doc = doc.replace(/<head\b([^>]*)>/i, `<head$1>\n${cspMeta}\n${bridge}\n${styleBlock}`);
    } else {
      doc = `${cspMeta}\n${bridge}\n${styleBlock}\n${doc}`;
    }
    if (/<\/body>/i.test(doc)) {
      doc = doc.replace(/<\/body>/i, `${scriptBlock}\n</body>`);
    } else {
      doc = `${doc}\n${scriptBlock}`;
    }
    return doc;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${opts.title.replace(/</g, '&lt;')}</title>
  ${cspMeta}
  ${bridge}
  ${styleBlock}
</head>
<body>
${html}
${scriptBlock}
</body>
</html>`;
}

export function downloadSingleSourceFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  triggerBlobDownload(blob, filename);
}

export async function exportTemplateProjectZip(project: {
  title: string;
  slug: string;
  description?: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
}): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder(project.slug || 'codelab-project')!;

  const htmlHasCssLink = /styles\.css/i.test(project.htmlCode);
  const htmlHasJsLink = /script\.js|app\.js/i.test(project.htmlCode);

  let indexHtml = project.htmlCode;
  if (!/<html\b/i.test(indexHtml)) {
    indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${project.title}</title>
  ${project.cssCode ? '<link rel="stylesheet" href="./styles.css" />' : ''}
</head>
<body>
${project.htmlCode}
${project.jsCode ? '<script src="./script.js"></script>' : ''}
</body>
</html>`;
  } else {
    if (project.cssCode && !htmlHasCssLink && /<\/head>/i.test(indexHtml)) {
      indexHtml = indexHtml.replace(/<\/head>/i, '  <link rel="stylesheet" href="./styles.css" />\n</head>');
    }
    if (project.jsCode && !htmlHasJsLink && /<\/body>/i.test(indexHtml)) {
      indexHtml = indexHtml.replace(/<\/body>/i, '  <script src="./script.js"></script>\n</body>');
    }
  }

  root.file('index.html', indexHtml);
  if (project.cssCode) root.file('styles.css', project.cssCode);
  if (project.jsCode) root.file('script.js', project.jsCode);
  root.file(
    'README.md',
    `# ${project.title}\n\n${project.description || ''}\n\nExported from CodeLab AI.\n`
  );

  return zip.generateAsync({ type: 'blob' });
}
