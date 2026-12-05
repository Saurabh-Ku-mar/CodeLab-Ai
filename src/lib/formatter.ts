import { css_beautify, html_beautify, js_beautify } from 'js-beautify';
import type { SupportedLanguage } from '../types/ide';

export function formatCode(code: string, language: SupportedLanguage, tabSize = 2): string {
  const opts = {
    indent_size: tabSize,
    indent_char: ' ',
    preserve_newlines: true,
    max_preserve_newlines: 2,
  };

  switch (language) {
    case 'html':
    case 'xml':
      return html_beautify(code, opts);
    case 'css':
    case 'scss':
      return css_beautify(code, opts);
    case 'javascript':
    case 'typescript':
    case 'jsx':
    case 'tsx':
      return js_beautify(code, { ...opts, e4x: language === 'jsx' || language === 'tsx' });
    case 'json': {
      const parsed = JSON.parse(code);
      return JSON.stringify(parsed, null, tabSize);
    }
    default:
      return code;
  }
}

export function minifyCode(code: string, language: 'html' | 'css' | 'javascript' | 'json'): string {
  switch (language) {
    case 'json':
      return JSON.stringify(JSON.parse(code));
    case 'css':
      return code
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s*([{}:;,])\s*/g, '$1')
        .replace(/;}/g, '}')
        .replace(/\s+/g, ' ')
        .trim();
    case 'html':
      return code
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim();
    case 'javascript':
      return code
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '')
        .replace(/\n+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s*([=+\-*/{}();,:<>])\s*/g, '$1')
        .trim();
  }
}
