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
  function post(type, extra) {
    try {
      var payload = Object.assign({ channel: 'codelab-template-preview', nonce: NONCE, type: type }, extra || {});
      window.parent.postMessage(payload, '*');
    } catch (_) {}
  }
  window.addEventListener('error', function(e) {
    var loc = e.lineno ? ' (line ' + e.lineno + ')' : '';
    post('error', { message: (e.message || 'Script runtime error') + loc });
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason && e.reason.message ? e.reason.message : String(e.reason || 'Unhandled promise rejection');
    post('error', { message: reason });
  });
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    post('ready');
  } else {
    document.addEventListener('DOMContentLoaded', function() { post('ready'); });
  }
})();
</script>`;
}

function escapeClosingTag(source: string, tagName: 'script' | 'style'): string {
  const re = new RegExp(`</${tagName}`, 'gi');
  return source.replace(re, `<\\/${tagName}`);
}

function stripRedundantLocalAssetTags(html: string): string {
  return html
    .replace(/<link[^>]+href=["'](?:\.\/)?styles?\.css["'][^>]*>\s*/gi, '')
    .replace(/<script[^>]+src=["'](?:\.\/)?(?:script|app|main)\.js["'][^>]*>\s*<\/script>\s*/gi, '');
}

export function buildStandaloneProjectSrcDoc(opts: StandalonePreviewOptions): string {
  const rawHtml = typeof opts.htmlCode === 'string' ? opts.htmlCode : '';
  const rawCss = typeof opts.cssCode === 'string' ? opts.cssCode : '';
  const rawJs = typeof opts.jsCode === 'string' ? opts.jsCode : '';

  const html = stripRedundantLocalAssetTags(rawHtml).trim();
  const css = escapeClosingTag(rawCss.trim(), 'style');
  const js = escapeClosingTag(rawJs.trim(), 'script');
  const safeTitle = (opts.title || 'Live Preview').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  if (!html && !css && !js) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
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
  <title>${safeTitle}</title>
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

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildIsolatedNewTabShellHtml(opts: {
  title: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
}): string {
  const safeTitle = (opts.title || 'Live Preview').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const srcDoc = buildStandaloneProjectSrcDoc({
    title: opts.title,
    htmlCode: opts.htmlCode,
    cssCode: opts.cssCode,
    jsCode: opts.jsCode,
    nonce: 'standalone_tab',
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${safeTitle} — Live Preview</title>
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #050B16; }
    iframe { display: block; width: 100%; height: 100%; border: 0; background: #ffffff; }
  </style>
</head>
<body>
  <iframe
    title="Isolated live preview: ${escapeHtmlAttribute(safeTitle)}"
    sandbox="allow-scripts allow-forms allow-modals"
    referrerpolicy="no-referrer"
    srcdoc="${escapeHtmlAttribute(srcDoc)}"
  ></iframe>
</body>
</html>`;
}
