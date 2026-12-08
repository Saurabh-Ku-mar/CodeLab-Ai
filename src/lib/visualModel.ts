import type { Project } from '../types/ide';

export type VisualSectionType =
  | 'navbar'
  | 'hero'
  | 'features'
  | 'pricing'
  | 'testimonials'
  | 'cta'
  | 'contact'
  | 'footer';

export interface VisualSectionItem {
  title: string;
  description: string;
  meta?: string;
}

export interface VisualSection {
  id: string;
  type: VisualSectionType;
  label: string;
  heading: string;
  subheading: string;
  body: string;
  buttonText: string;
  buttonHref: string;
  imageUrl: string;
  items: VisualSectionItem[];
  styles: {
    backgroundColor: string;
    textColor: string;
    accentColor: string;
    paddingY: number;
    align: 'left' | 'center';
    borderRadius: number;
  };
}

export interface VisualThemeTokens {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  fontFamily: string;
  radius: number;
}

export interface VisualPage {
  id: string;
  filePath: string;
  title: string;
  sections: VisualSection[];
}

export interface VisualDocument {
  theme: VisualThemeTokens;
  pages: VisualPage[];
  activePageId: string;
}

export const DEFAULT_VISUAL_THEME: VisualThemeTokens = {
  background: '#050B16',
  surface: '#091426',
  text: '#F1F5F9',
  muted: '#94A3B8',
  accent: '#22D3EE',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  radius: 12,
};

export function createSectionPreset(type: VisualSectionType): VisualSection {
  const id = `sec_${type}_${Math.random().toString(36).slice(2, 7)}`;
  const baseStyles = {
    backgroundColor: type === 'navbar' || type === 'footer' ? '#091426' : '#050B16',
    textColor: '#F1F5F9',
    accentColor: '#22D3EE',
    paddingY: type === 'navbar' || type === 'footer' ? 20 : 64,
    align: (type === 'hero' || type === 'cta' ? 'center' : 'left') as 'left' | 'center',
    borderRadius: 12,
  };

  switch (type) {
    case 'navbar':
      return {
        id,
        type,
        label: 'Navigation Bar',
        heading: 'CodeLab Site',
        subheading: '',
        body: '',
        buttonText: 'Get Started',
        buttonHref: '#contact',
        imageUrl: '',
        items: [
          { title: 'Features', description: '#features' },
          { title: 'Pricing', description: '#pricing' },
          { title: 'Contact', description: '#contact' },
        ],
        styles: baseStyles,
      };
    case 'hero':
      return {
        id,
        type,
        label: 'Hero Section',
        heading: 'Launch faster with clean, resilient web architecture.',
        subheading: 'Built with CodeLab AI Visual Studio',
        body: 'Design visually, edit source code directly, and deploy your static or full-stack web app with confidence.',
        buttonText: 'Explore Features',
        buttonHref: '#features',
        imageUrl: '',
        items: [],
        styles: baseStyles,
      };
    case 'features':
      return {
        id,
        type,
        label: 'Features Grid',
        heading: 'Core Capabilities',
        subheading: 'Engineered for clarity and speed',
        body: '',
        buttonText: '',
        buttonHref: '',
        imageUrl: '',
        items: [
          { title: 'Edge Performance', description: 'Zero-bloat static HTML and CSS compiled directly from your visual layout.' },
          { title: 'Accessible Semantics', description: 'Clean heading hierarchy, landmarks, and keyboard-friendly controls.' },
          { title: 'Full Code Ownership', description: 'Switch to CodeMirror or Monaco at any time to customize every line.' },
        ],
        styles: baseStyles,
      };
    case 'pricing':
      return {
        id,
        type,
        label: 'Pricing Tiers',
        heading: 'Transparent Plans',
        subheading: 'Start free, scale when ready',
        body: '',
        buttonText: 'Choose Plan',
        buttonHref: '#contact',
        imageUrl: '',
        items: [
          { title: 'Starter', description: 'Up to 3 projects, local backups, and instant ZIP export.', meta: '$0 / month' },
          { title: 'Team', description: 'Shared workspaces, custom domains, and automated quality audits.', meta: '$29 / month' },
        ],
        styles: baseStyles,
      };
    case 'testimonials':
      return {
        id,
        type,
        label: 'Testimonials',
        heading: 'Trusted by Engineering Teams',
        subheading: '',
        body: '',
        buttonText: '',
        buttonHref: '',
        imageUrl: '',
        items: [
          { title: 'Maya Lin · Staff Frontend Engineer', description: 'Switching seamlessly between visual layout tweaks and TSX saved our team hours during launch.' },
          { title: 'David Okafor · Product Architect', description: 'Built-in accessibility and CSP diagnostics caught issues before we ever pushed to production.' },
        ],
        styles: baseStyles,
      };
    case 'cta':
      return {
        id,
        type,
        label: 'Call to Action',
        heading: 'Ready to ship your website?',
        subheading: 'Export clean source code or publish to your connected hosting provider.',
        body: '',
        buttonText: 'Start Building',
        buttonHref: '#contact',
        imageUrl: '',
        items: [],
        styles: { ...baseStyles, backgroundColor: '#091426' },
      };
    case 'contact':
      return {
        id,
        type,
        label: 'Contact Section',
        heading: 'Get in touch',
        subheading: 'Send us a message and our team will respond within one business day.',
        body: '',
        buttonText: 'Send Message',
        buttonHref: '',
        imageUrl: '',
        items: [],
        styles: baseStyles,
      };
    case 'footer':
      return {
        id,
        type,
        label: 'Footer',
        heading: 'CodeLab Site',
        subheading: 'Built with CodeLab AI',
        body: 'All rights reserved.',
        buttonText: '',
        buttonHref: '',
        imageUrl: '',
        items: [
          { title: 'Privacy', description: '#privacy' },
          { title: 'Terms', description: '#terms' },
        ],
        styles: baseStyles,
      };
  }
}

export function createDefaultVisualDocument(): VisualDocument {
  return {
    theme: { ...DEFAULT_VISUAL_THEME },
    activePageId: 'page_home',
    pages: [
      {
        id: 'page_home',
        filePath: 'index.html',
        title: 'Home',
        sections: [
          createSectionPreset('navbar'),
          createSectionPreset('hero'),
          createSectionPreset('features'),
          createSectionPreset('cta'),
          createSectionPreset('footer'),
        ],
      },
    ],
  };
}

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (/^(javascript|vbscript|data:text\/html):/i.test(trimmed)) return '#';
  return trimmed;
}

function renderSectionHtml(sec: VisualSection): string {
  const styleAttr = `background-color:${sec.styles.backgroundColor};color:${sec.styles.textColor};padding:${sec.styles.paddingY}px 24px;text-align:${sec.styles.align};`;
  const dataAttrs = `data-codelab-section="${escHtml(sec.id)}" data-codelab-type="${sec.type}" data-codelab-label="${escHtml(sec.label)}"`;

  switch (sec.type) {
    case 'navbar': {
      const links = sec.items
        .map((it) => `<a href="${escHtml(safeHref(it.description))}">${escHtml(it.title)}</a>`)
        .join('');
      return `  <header class="cl-navbar" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container cl-nav-inner">
      <a class="cl-brand" href="./index.html">${escHtml(sec.heading)}</a>
      <nav class="cl-nav-links" aria-label="Primary">${links}</nav>
      ${sec.buttonText ? `<a class="cl-btn" style="background:${sec.styles.accentColor};border-radius:${sec.styles.borderRadius}px;" href="${escHtml(safeHref(sec.buttonHref))}">${escHtml(sec.buttonText)}</a>` : ''}
    </div>
  </header>`;
    }
    case 'hero':
      return `  <section class="cl-hero" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container">
      ${sec.subheading ? `<p class="cl-eyebrow" style="color:${sec.styles.accentColor};">${escHtml(sec.subheading)}</p>` : ''}
      <h1>${escHtml(sec.heading)}</h1>
      ${sec.body ? `<p class="cl-lead">${escHtml(sec.body)}</p>` : ''}
      ${sec.buttonText ? `<a class="cl-btn" style="background:${sec.styles.accentColor};border-radius:${sec.styles.borderRadius}px;" href="${escHtml(safeHref(sec.buttonHref))}">${escHtml(sec.buttonText)}</a>` : ''}
      ${sec.imageUrl ? `<div class="cl-hero-media"><img src="${escHtml(safeHref(sec.imageUrl))}" alt="${escHtml(sec.heading)}" style="border-radius:${sec.styles.borderRadius}px;" /></div>` : ''}
    </div>
  </section>`;
    case 'features':
    case 'pricing':
    case 'testimonials': {
      const cards = sec.items
        .map(
          (item) => `<article class="cl-card" style="border-radius:${sec.styles.borderRadius}px;">
          ${item.meta ? `<div class="cl-card-meta" style="color:${sec.styles.accentColor};">${escHtml(item.meta)}</div>` : ''}
          <h3>${escHtml(item.title)}</h3>
          <p>${escHtml(item.description)}</p>
        </article>`
        )
        .join('\n        ');
      return `  <section class="cl-section" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container">
      <div class="cl-section-head">
        <h2>${escHtml(sec.heading)}</h2>
        ${sec.subheading ? `<p class="cl-sub">${escHtml(sec.subheading)}</p>` : ''}
      </div>
      <div class="cl-grid">
        ${cards}
      </div>
    </div>
  </section>`;
    }
    case 'cta':
      return `  <section class="cl-cta" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container">
      <h2>${escHtml(sec.heading)}</h2>
      ${sec.subheading ? `<p class="cl-sub">${escHtml(sec.subheading)}</p>` : ''}
      ${sec.buttonText ? `<a class="cl-btn" style="background:${sec.styles.accentColor};border-radius:${sec.styles.borderRadius}px;" href="${escHtml(safeHref(sec.buttonHref))}">${escHtml(sec.buttonText)}</a>` : ''}
    </div>
  </section>`;
    case 'contact':
      return `  <section id="contact" class="cl-contact" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container cl-contact-inner">
      <h2>${escHtml(sec.heading)}</h2>
      ${sec.subheading ? `<p class="cl-sub">${escHtml(sec.subheading)}</p>` : ''}
      <form class="cl-form" onsubmit="event.preventDefault();this.querySelector('.cl-form-note').hidden=false;">
        <input type="email" required placeholder="you@example.com" aria-label="Email address" />
        <textarea rows="3" required placeholder="How can we help?" aria-label="Message"></textarea>
        <button type="submit" class="cl-btn" style="background:${sec.styles.accentColor};border-radius:${sec.styles.borderRadius}px;">${escHtml(sec.buttonText || 'Send')}</button>
        <p class="cl-form-note" hidden>Message validated locally.</p>
      </form>
    </div>
  </section>`;
    case 'footer': {
      const links = sec.items
        .map((it) => `<a href="${escHtml(safeHref(it.description))}">${escHtml(it.title)}</a>`)
        .join('');
      return `  <footer class="cl-footer" ${dataAttrs} style="${styleAttr}">
    <div class="cl-container cl-footer-inner">
      <div>
        <strong>${escHtml(sec.heading)}</strong>
        ${sec.body ? `<p class="cl-foot-copy">${escHtml(sec.body)}</p>` : ''}
      </div>
      <nav class="cl-nav-links" aria-label="Footer">${links}</nav>
    </div>
  </footer>`;
    }
  }
}

export function serializeVisualDocumentToFiles(doc: VisualDocument): Array<{ path: string; content: string }> {
  const { theme } = doc;
  const cssContent = `:root {
  --cl-bg: ${theme.background};
  --cl-surface: ${theme.surface};
  --cl-text: ${theme.text};
  --cl-muted: ${theme.muted};
  --cl-accent: ${theme.accent};
  --cl-radius: ${theme.radius}px;
  --cl-font: ${theme.fontFamily};
}

* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: var(--cl-font);
  background-color: var(--cl-bg);
  color: var(--cl-text);
  line-height: 1.6;
}
.cl-container { max-width: 1080px; margin: 0 auto; }
.cl-nav-inner, .cl-footer-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
.cl-brand { font-weight: 700; font-size: 1.1rem; color: inherit; text-decoration: none; }
.cl-nav-links { display: flex; flex-wrap: wrap; gap: 20px; }
.cl-nav-links a { color: var(--cl-muted); text-decoration: none; font-size: 0.92rem; }
.cl-nav-links a:hover { color: var(--cl-accent); }
.cl-btn { display: inline-block; padding: 10px 20px; color: #050B16; font-weight: 600; text-decoration: none; border: none; cursor: pointer; font-size: 0.92rem; }
.cl-eyebrow { font-size: 0.85rem; font-weight: 600; margin: 0 0 10px; }
.cl-hero h1 { font-size: clamp(2rem, 4.5vw, 3.25rem); line-height: 1.15; margin: 0 auto 16px; max-width: 18ch; }
.cl-lead { max-width: 58ch; margin: 0 auto 24px; color: var(--cl-muted); }
.cl-hero-media { margin-top: 32px; }
.cl-hero-media img { max-width: 100%; height: auto; border: 1px solid rgba(255,255,255,0.1); }
.cl-section-head { margin-bottom: 28px; }
.cl-section-head h2, .cl-cta h2, .cl-contact h2 { margin: 0 0 8px; font-size: 1.75rem; }
.cl-sub { margin: 0 0 20px; color: var(--cl-muted); }
.cl-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px; text-align: left; }
.cl-card { background: var(--cl-surface); border: 1px solid rgba(148,163,184,0.18); padding: 22px; }
.cl-card-meta { font-weight: 700; font-size: 1.15rem; margin-bottom: 6px; }
.cl-card h3 { margin: 0 0 8px; font-size: 1.05rem; }
.cl-card p { margin: 0; color: var(--cl-muted); font-size: 0.9rem; }
.cl-contact-inner { max-width: 560px; }
.cl-form { display: flex; flex-direction: column; gap: 12px; }
.cl-form input, .cl-form textarea { width: 100%; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.25); background: var(--cl-surface); color: var(--cl-text); font: inherit; }
.cl-form-note { color: #34D399; font-size: 0.85rem; margin: 0; }
.cl-foot-copy { margin: 4px 0 0; font-size: 0.85rem; color: var(--cl-muted); }
`;

  const out: Array<{ path: string; content: string }> = [{ path: 'styles.css', content: cssContent }];

  for (const page of doc.pages) {
    const sectionsHtml = page.sections.map(renderSectionHtml).join('\n');
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(page.title)}</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
${sectionsHtml}
</body>
</html>`;
    out.push({ path: page.filePath, content: html });
  }

  return out;
}

export function parseProjectToVisualDocument(project: Project): VisualDocument {
  const htmlFiles = project.files.filter((f) => f.language === 'html');
  const cssFile = project.files.find((f) => f.path === 'styles.css' || f.language === 'css');

  const theme: VisualThemeTokens = { ...DEFAULT_VISUAL_THEME };
  if (cssFile) {
    const pick = (varName: string, fallback: string) => {
      const m = new RegExp(`${varName}\\s*:\\s*([^;]+);`).exec(cssFile.content);
      return m ? m[1].trim() : fallback;
    };
    theme.background = pick('--cl-bg', theme.background);
    theme.surface = pick('--cl-surface', theme.surface);
    theme.text = pick('--cl-text', theme.text);
    theme.muted = pick('--cl-muted', theme.muted);
    theme.accent = pick('--cl-accent', theme.accent);
    theme.fontFamily = pick('--cl-font', theme.fontFamily);
    const rad = parseInt(pick('--cl-radius', `${theme.radius}px`), 10);
    if (!Number.isNaN(rad)) theme.radius = rad;
  }

  if (htmlFiles.length === 0 || typeof DOMParser === 'undefined') {
    return createDefaultVisualDocument();
  }

  const parser = new DOMParser();
  const pages: VisualPage[] = htmlFiles.map((file, idx) => {
    const doc = parser.parseFromString(file.content, 'text/html');
    const title = doc.querySelector('title')?.textContent?.trim() || file.name.replace(/\.html?$/i, '');
    const sectionNodes = Array.from(doc.body.children).filter(
      (el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE'
    );

    const sections: VisualSection[] = sectionNodes.map((el, sIdx) => {
      const explicitType = el.getAttribute('data-codelab-type') as VisualSectionType | null;
      const tag = el.tagName.toLowerCase();
      const type: VisualSectionType =
        explicitType ||
        (tag === 'header' ? 'navbar' : tag === 'footer' ? 'footer' : el.querySelector('form') ? 'contact' : el.querySelectorAll('.cl-card, article').length > 0 ? 'features' : 'hero');

      const preset = createSectionPreset(type);
      const id = el.getAttribute('data-codelab-section') || `sec_${idx}_${sIdx}`;
      const label = el.getAttribute('data-codelab-label') || preset.label;
      const heading =
        el.querySelector('h1, h2, .cl-brand, strong')?.textContent?.trim() || preset.heading;
      const subheading =
        el.querySelector('.cl-eyebrow, .cl-sub')?.textContent?.trim() ||
        (type === 'hero' ? '' : preset.subheading);
      const body =
        el.querySelector('.cl-lead, .cl-foot-copy')?.textContent?.trim() ||
        (type === 'hero' ? el.querySelector('p')?.textContent?.trim() || '' : '');
      const btn = el.querySelector('.cl-btn, button, a.cta-sm') as HTMLElement | null;
      const img = el.querySelector('img');

      const itemEls =
        type === 'navbar' || type === 'footer'
          ? Array.from(el.querySelectorAll('nav a'))
          : Array.from(el.querySelectorAll('.cl-card, article'));

      const items: VisualSectionItem[] =
        itemEls.length > 0
          ? itemEls.map((it) => {
              if (type === 'navbar' || type === 'footer') {
                return {
                  title: it.textContent?.trim() || 'Link',
                  description: it.getAttribute('href') || '#',
                };
              }
              return {
                title: it.querySelector('h3, h4')?.textContent?.trim() || 'Item',
                description: it.querySelector('p')?.textContent?.trim() || '',
                meta: it.querySelector('.cl-card-meta')?.textContent?.trim(),
              };
            })
          : preset.items;

      const inlineStyle = el.getAttribute('style') || '';
      const bgMatch = /background-color\s*:\s*([^;]+)/i.exec(inlineStyle);
      const colorMatch = /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(inlineStyle);
      const alignMatch = /text-align\s*:\s*(left|center)/i.exec(inlineStyle);
      const padMatch = /padding\s*:\s*(\d+)px/i.exec(inlineStyle);

      return {
        ...preset,
        id,
        type,
        label,
        heading,
        subheading,
        body,
        buttonText: btn?.textContent?.trim() ?? preset.buttonText,
        buttonHref: btn?.getAttribute('href') ?? preset.buttonHref,
        imageUrl: img?.getAttribute('src') ?? '',
        items,
        styles: {
          backgroundColor: bgMatch ? bgMatch[1].trim() : preset.styles.backgroundColor,
          textColor: colorMatch ? colorMatch[1].trim() : preset.styles.textColor,
          accentColor: preset.styles.accentColor,
          paddingY: padMatch ? Number(padMatch[1]) : preset.styles.paddingY,
          align: (alignMatch?.[1] as 'left' | 'center') || preset.styles.align,
          borderRadius: theme.radius,
        },
      };
    });

    return {
      id: `page_${idx}`,
      filePath: file.path,
      title,
      sections: sections.length > 0 ? sections : createDefaultVisualDocument().pages[0].sections,
    };
  });

  return {
    theme,
    pages,
    activePageId: pages[0]?.id || 'page_0',
  };
}
