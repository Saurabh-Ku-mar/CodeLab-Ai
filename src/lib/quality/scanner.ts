import type { ProjectFile } from '../../types/ide';

export interface AuditFinding {
  id: string;
  severity: 'error' | 'warning' | 'info';
  filePath: string;
  line?: number;
  title: string;
  detail: string;
}

export interface SeoAuditSummary {
  htmlFileCount: number;
  title?: string;
  description?: string;
  canonical?: string;
  ogTitle?: string;
  h1Count: number;
  jsonLdCount: number;
  findings: AuditFinding[];
}

export interface PerformanceAuditSummary {
  totalBytes: number;
  fileCount: number;
  largestFiles: Array<{ path: string; bytes: number }>;
  blockingScripts: number;
  externalStylesheets: number;
  findings: AuditFinding[];
}

export interface OsvVulnerability {
  packageName: string;
  version: string;
  id: string;
  summary: string;
}

function lineNumberAt(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

export function scanProjectSeo(files: ProjectFile[]): SeoAuditSummary {
  const htmlFiles = files.filter((f) => f.language === 'html');
  const findings: AuditFinding[] = [];
  let title: string | undefined;
  let description: string | undefined;
  let canonical: string | undefined;
  let ogTitle: string | undefined;
  let h1Count = 0;
  let jsonLdCount = 0;

  if (htmlFiles.length === 0) {
    findings.push({
      id: 'seo-no-html',
      severity: 'info',
      filePath: 'project',
      title: 'No HTML files in project',
      detail: 'Add an index.html file to audit title, meta description, Open Graph, and structured data tags.',
    });
    return { htmlFileCount: 0, h1Count: 0, jsonLdCount: 0, findings };
  }

  for (const file of htmlFiles) {
    const content = file.content;
    const tMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(content);
    const dMatch = /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(content);
    const cMatch = /<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i.exec(content);
    const ogMatch = /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i.exec(content);
    const h1s = content.match(/<h1\b/gi) || [];
    const jsonLds = content.match(/type=["']application\/ld\+json["']/gi) || [];

    if (!title && tMatch?.[1]?.trim()) title = tMatch[1].trim();
    if (!description && dMatch?.[1]?.trim()) description = dMatch[1].trim();
    if (!canonical && cMatch?.[1]?.trim()) canonical = cMatch[1].trim();
    if (!ogTitle && ogMatch?.[1]?.trim()) ogTitle = ogMatch[1].trim();
    h1Count += h1s.length;
    jsonLdCount += jsonLds.length;

    if (!tMatch || !tMatch[1].trim()) {
      findings.push({
        id: `seo-title-${file.path}`,
        severity: 'error',
        filePath: file.path,
        title: 'Missing <title> tag',
        detail: 'Search engines and social cards rely on a descriptive <title> element.',
      });
    } else if (tMatch[1].trim().length < 15 || tMatch[1].trim().length > 65) {
      findings.push({
        id: `seo-title-len-${file.path}`,
        severity: 'info',
        filePath: file.path,
        title: `Title length is ${tMatch[1].trim().length} characters`,
        detail: 'Recommended title length is typically between 15 and 65 characters.',
      });
    }

    if (!dMatch || !dMatch[1].trim()) {
      findings.push({
        id: `seo-desc-${file.path}`,
        severity: 'warning',
        filePath: file.path,
        title: 'Missing <meta name="description">',
        detail: 'Add a concise 120-160 character meta description for search snippets.',
      });
    }

    if (!ogMatch) {
      findings.push({
        id: `seo-og-${file.path}`,
        severity: 'info',
        filePath: file.path,
        title: 'Missing Open Graph tags (og:title)',
        detail: 'Add og:title and og:description metadata for clean social link previews.',
      });
    }

    if (h1s.length === 0) {
      findings.push({
        id: `seo-h1-${file.path}`,
        severity: 'warning',
        filePath: file.path,
        title: 'No <h1> heading found',
        detail: 'Include one clear primary <h1> heading per page.',
      });
    } else if (h1s.length > 1) {
      findings.push({
        id: `seo-multi-h1-${file.path}`,
        severity: 'info',
        filePath: file.path,
        title: `Multiple <h1> headings (${h1s.length})`,
        detail: 'Prefer a single main <h1> per HTML document for clear document outline.',
      });
    }
  }

  return {
    htmlFileCount: htmlFiles.length,
    title,
    description,
    canonical,
    ogTitle,
    h1Count,
    jsonLdCount,
    findings,
  };
}

export function generateSitemapXml(baseUrl: string, files: ProjectFile[]): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '') || 'https://example.com';
  const htmlFiles = files.filter((f) => f.language === 'html');
  const urls = (htmlFiles.length > 0 ? htmlFiles : [{ path: 'index.html' }]).map((f) => {
    const locPath = f.path === 'index.html' ? '/' : `/${f.path.replace(/^\/+/, '')}`;
    return `  <url>\n    <loc>${cleanBase}${locPath}</loc>\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function generateRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '') || 'https://example.com';
  return `User-agent: *\nAllow: /\n\nSitemap: ${cleanBase}/sitemap.xml\n`;
}

const SECRET_PATTERNS: Array<{ name: string; regex: RegExp; severity: 'error' | 'warning' }> = [
  { name: 'Google / Gemini API key pattern (AIza...)', regex: /\bAIza[0-9A-Za-z_-]{20,}\b/g, severity: 'error' },
  { name: 'OpenAI / Secret token pattern (sk-...)', regex: /\bsk-(?:proj-)?[0-9A-Za-z_-]{16,}\b/g, severity: 'error' },
  { name: 'GitHub Personal Access Token (ghp_ / github_pat_)', regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g, severity: 'error' },
  { name: 'Supabase Secret / Service Role key', regex: /\bsb_secret_[A-Za-z0-9_-]{8,}\b|["']service_role["']/g, severity: 'error' },
  { name: 'Private Key Header', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, severity: 'error' },
];

export function scanProjectSecurity(files: ProjectFile[]): AuditFinding[] {
  const findings: AuditFinding[] = [];

  for (const file of files) {
    for (const pat of SECRET_PATTERNS) {
      pat.regex.lastIndex = 0;
      const match = pat.regex.exec(file.content);
      if (match) {
        findings.push({
          id: `sec-secret-${file.path}-${pat.name}`,
          severity: pat.severity,
          filePath: file.path,
          line: lineNumberAt(file.content, match.index),
          title: `Possible exposed secret: ${pat.name}`,
          detail: 'Never ship private credentials or service_role keys in client-accessible source files.',
        });
      }
    }

    if (file.language === 'javascript' || file.language === 'typescript' || file.language === 'jsx' || file.language === 'tsx' || file.language === 'html') {
      const evalMatch = /\b(?:eval|Function)\s*\(/.exec(file.content);
      if (evalMatch) {
        findings.push({
          id: `sec-eval-${file.path}`,
          severity: 'warning',
          filePath: file.path,
          line: lineNumberAt(file.content, evalMatch.index),
          title: 'Dynamic code evaluation detected (eval / new Function)',
          detail: 'Dynamic execution increases XSS risk and breaks strict Content Security Policies.',
        });
      }

      const innerHtmlMatch = /\.innerHTML\s*=|dangerouslySetInnerHTML/.exec(file.content);
      if (innerHtmlMatch) {
        findings.push({
          id: `sec-xss-${file.path}`,
          severity: 'warning',
          filePath: file.path,
          line: lineNumberAt(file.content, innerHtmlMatch.index),
          title: 'Raw HTML injection sink detected',
          detail: 'Ensure untrusted input is sanitized (e.g. DOMPurify) or use textContent instead of innerHTML.',
        });
      }
    }

    if (file.language === 'html') {
      const unsafeBlank = /<a\b[^>]*target=["']_blank["'](?![^>]*rel=["'][^"']*noopener)/i.exec(file.content);
      if (unsafeBlank) {
        findings.push({
          id: `sec-noopener-${file.path}`,
          severity: 'info',
          filePath: file.path,
          line: lineNumberAt(file.content, unsafeBlank.index),
          title: 'External target="_blank" link missing rel="noopener"',
          detail: 'Add rel="noopener noreferrer" to external links opened in a new tab.',
        });
      }
    }
  }

  return findings;
}

export function scanProjectAccessibility(files: ProjectFile[]): AuditFinding[] {
  const findings: AuditFinding[] = [];
  for (const file of files) {
    if (file.language !== 'html') continue;
    const text = file.content;
    if (!/<html[^>]*lang=/i.test(text)) {
      findings.push({
        id: `a11y-lang-${file.path}`,
        severity: 'warning',
        filePath: file.path,
        title: 'Missing lang attribute on <html>',
        detail: 'Screen readers depend on <html lang="en"> (or your page language) for correct pronunciation.',
      });
    }
    if (!/<main\b/i.test(text)) {
      findings.push({
        id: `a11y-main-${file.path}`,
        severity: 'info',
        filePath: file.path,
        title: 'No <main> landmark found',
        detail: 'Wrap primary page content in a <main> landmark for keyboard & screen-reader navigation.',
      });
    }
    const imgs = text.match(/<img\b[^>]*>/gi) || [];
    for (const img of imgs) {
      if (!/\balt\s*=/i.test(img)) {
        findings.push({
          id: `a11y-img-${file.path}-${findings.length}`,
          severity: 'error',
          filePath: file.path,
          title: 'Image missing alt attribute',
          detail: `Provide descriptive alt text or alt="" for decorative images: ${img.slice(0, 60)}`,
        });
      }
    }
  }
  return findings;
}

export function scanProjectPerformance(files: ProjectFile[]): PerformanceAuditSummary {
  const sizes = files.map((f) => ({
    path: f.path,
    bytes: new TextEncoder().encode(f.content).byteLength,
  }));
  const totalBytes = sizes.reduce((acc, s) => acc + s.bytes, 0);
  const largestFiles = [...sizes].sort((a, b) => b.bytes - a.bytes).slice(0, 5);
  const findings: AuditFinding[] = [];
  let blockingScripts = 0;
  let externalStylesheets = 0;

  for (const s of sizes) {
    if (s.bytes > 200 * 1024) {
      findings.push({
        id: `perf-size-${s.path}`,
        severity: 'warning',
        filePath: s.path,
        title: `Large source or inline asset (${Math.round(s.bytes / 1024)} KB)`,
        detail: 'Consider code-splitting or external CDN asset compression for files above 200 KB.',
      });
    }
  }

  for (const file of files) {
    if (file.language !== 'html') continue;
    if (!/<meta[^>]*name=["']viewport["']/i.test(file.content)) {
      findings.push({
        id: `perf-viewport-${file.path}`,
        severity: 'warning',
        filePath: file.path,
        title: 'Missing mobile viewport meta tag',
        detail: 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0" /> for responsive scaling.',
      });
    }

    const scripts = file.content.match(/<script\b[^>]*src=[^>]*>/gi) || [];
    for (const tag of scripts) {
      if (!/\b(defer|async)\b/i.test(tag) && !/type=["']module["']/i.test(tag)) {
        blockingScripts += 1;
      }
    }
    if (blockingScripts > 0) {
      findings.push({
        id: `perf-blocking-${file.path}`,
        severity: 'info',
        filePath: file.path,
        title: `${blockingScripts} render-blocking external script(s)`,
        detail: 'Prefer type="module" or defer on non-critical external scripts.',
      });
    }

    const links = file.content.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi) || [];
    externalStylesheets += links.length;
  }

  return {
    totalBytes,
    fileCount: files.length,
    largestFiles,
    blockingScripts,
    externalStylesheets,
    findings,
  };
}

export async function queryOsvVulnerabilities(packageJsonContent: string): Promise<OsvVulnerability[]> {
  let deps: Record<string, string> = {};
  try {
    const parsed = JSON.parse(packageJsonContent) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    deps = { ...(parsed.dependencies || {}), ...(parsed.devDependencies || {}) };
  } catch {
    throw new Error('package.json contains invalid JSON.');
  }

  const entries = Object.entries(deps).slice(0, 40);
  if (entries.length === 0) return [];

  const queries = entries.map(([name, rawVer]) => {
    const cleanVer = String(rawVer).replace(/^[~^>=<\s]+/, '').split(' ')[0];
    const looksExact = /^\d+\.\d+\.\d+/.test(cleanVer);
    return {
      package: { name, ecosystem: 'npm' },
      ...(looksExact ? { version: cleanVer } : {}),
    };
  });

  const res = await fetch('https://api.osv.dev/v1/querybatch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ queries }),
  });
  if (!res.ok) throw new Error(`OSV vulnerability API returned HTTP ${res.status}.`);

  const data = (await res.json()) as {
    results?: Array<{ vulns?: Array<{ id: string; summary?: string }> }>;
  };

  const out: OsvVulnerability[] = [];
  (data.results || []).forEach((item, idx) => {
    const [pkgName, pkgVer] = entries[idx];
    for (const v of item.vulns || []) {
      out.push({
        packageName: pkgName,
        version: pkgVer,
        id: v.id,
        summary: v.summary || 'Advisory reported in OSV database.',
      });
    }
  });
  return out;
}
