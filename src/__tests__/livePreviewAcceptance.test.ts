// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildIsolatedNewTabShellHtml,
  buildStandaloneProjectSrcDoc,
} from '../lib/previewRenderer';
import { ProjectTemplatesRepository } from '../lib/projectTemplatesRepo';

const INTERACTIVE_HTML = `
<header class="topbar">
  <button id="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-menu">Menu</button>
  <nav id="nav-menu" hidden>
    <a href="#features">Features</a>
    <a href="#pricing">Pricing</a>
  </nav>
</header>
<main class="card pulse-glow">
  <h1>Interactive Counter</h1>
  <button id="action-btn" type="button">Clicked 0 times</button>
</main>
`;

const INTERACTIVE_CSS = `
@keyframes pulseGlow {
  0%, 100% { box-shadow: 0 0 0 rgba(34, 211, 238, 0.2); }
  50% { box-shadow: 0 0 24px rgba(34, 211, 238, 0.65); }
}
.pulse-glow { animation: pulseGlow 2.4s ease-in-out infinite; }
#nav-menu[hidden] { display: none; }
`;

const INTERACTIVE_JS = `
var count = 0;
var btn = document.getElementById('action-btn');
var menuBtn = document.getElementById('menu-toggle');
var menu = document.getElementById('nav-menu');

btn.addEventListener('click', function() {
  count += 1;
  btn.textContent = 'Clicked ' + count + ' times';
});

menuBtn.addEventListener('click', function() {
  var isHidden = menu.hasAttribute('hidden');
  if (isHidden) {
    menu.removeAttribute('hidden');
    menuBtn.setAttribute('aria-expanded', 'true');
  } else {
    menu.setAttribute('hidden', '');
    menuBtn.setAttribute('aria-expanded', 'false');
  }
});
`;

describe('Acceptance Test — Advanced Live Project Preview', () => {
  let tmpDir: string;
  let repo: ProjectTemplatesRepository;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codelab-preview-accept-'));
    repo = new ProjectTemplatesRepository(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('publishes an interactive project and verifies button clicks, CSS animation, menu toggle, refresh reset, and sandbox isolation', async () => {
    const published = await repo.createProject(
      {
        title: 'Interactive Menu & Pulse Card',
        slug: 'interactive-menu-pulse-card',
        description: 'Interactive HTML/CSS/JS test project with button, animation, and menu.',
        fullDescription: 'Acceptance verification template.',
        category: 'JavaScript Projects',
        technologies: ['HTML', 'CSS', 'JavaScript'],
        tags: ['interactive', 'animation', 'menu'],
        thumbnailUrl: '',
        htmlCode: INTERACTIVE_HTML,
        cssCode: INTERACTIVE_CSS,
        jsCode: INTERACTIVE_JS,
        demoUrl: '',
        status: 'published',
        featured: true,
      },
      'Admin'
    );

    const fetched = await repo.getProjectBySlug(published.slug, false);
    expect(fetched).not.toBeNull();

    const srcDocRun1 = buildStandaloneProjectSrcDoc({
      title: fetched!.title,
      htmlCode: fetched!.htmlCode,
      cssCode: fetched!.cssCode,
      jsCode: fetched!.jsCode,
      nonce: 'accept_run_1',
    });

    // Verify CSP, animation CSS, and sandbox wrapper properties
    expect(srcDocRun1).toContain('@keyframes pulseGlow');
    expect(srcDocRun1).toContain('animation: pulseGlow 2.4s ease-in-out infinite');
    expect(srcDocRun1).toContain("object-src 'none'; base-uri 'none'");

    const newTabWrapper = buildIsolatedNewTabShellHtml({
      title: fetched!.title,
      htmlCode: fetched!.htmlCode,
      cssCode: fetched!.cssCode,
      jsCode: fetched!.jsCode,
    });
    expect(newTabWrapper).toContain('sandbox="allow-scripts allow-forms allow-modals"');
    expect(newTabWrapper).not.toContain('allow-same-origin');

    // Execute generated document in isolated JSDOM instance to verify real DOM/JS behavior
    const dom1 = new JSDOM(srcDocRun1, { runScripts: 'dangerously' });
    const actionBtn = dom1.window.document.getElementById('action-btn')!;
    const menuToggle = dom1.window.document.getElementById('menu-toggle')!;
    const navMenu = dom1.window.document.getElementById('nav-menu')!;

    expect(actionBtn.textContent).toBe('Clicked 0 times');
    actionBtn.click();
    actionBtn.click();
    expect(actionBtn.textContent).toBe('Clicked 2 times');

    // Menu opens and closes on click
    expect(navMenu.hasAttribute('hidden')).toBe(true);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');
    menuToggle.click();
    expect(navMenu.hasAttribute('hidden')).toBe(false);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('true');
    menuToggle.click();
    expect(navMenu.hasAttribute('hidden')).toBe(true);
    expect(menuToggle.getAttribute('aria-expanded')).toBe('false');

    // Refresh creates a fresh nonce & clean DOM state (resets counter and menu)
    const srcDocRun2 = buildStandaloneProjectSrcDoc({
      title: fetched!.title,
      htmlCode: fetched!.htmlCode,
      cssCode: fetched!.cssCode,
      jsCode: fetched!.jsCode,
      nonce: 'accept_run_2',
    });
    const dom2 = new JSDOM(srcDocRun2, { runScripts: 'dangerously' });
    expect(dom2.window.document.getElementById('action-btn')!.textContent).toBe('Clicked 0 times');
    expect(dom2.window.document.getElementById('nav-menu')!.hasAttribute('hidden')).toBe(true);

    dom1.window.close();
    dom2.window.close();
  });
});
