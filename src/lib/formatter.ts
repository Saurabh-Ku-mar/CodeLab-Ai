import { css_beautify, html_beautify, js_beautify } from 'js-beautify';
import type { SupportedLanguage } from '../types/ide';

export function formatPython(code: string, tabSize = 4): string {
  const indentUnitStr = ' '.repeat(Math.max(2, tabSize));
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  const outLines: string[] = [];
  let inTripleQuote: string | null = null;
  let consecutiveBlank = 0;

  for (const rawLine of rawLines) {
    if (inTripleQuote) {
      outLines.push(rawLine.replace(/[ \t]+$/, ''));
      const quoteMatches = rawLine.match(new RegExp(inTripleQuote, 'g'));
      if (quoteMatches && quoteMatches.length % 2 === 1) {
        inTripleQuote = null;
      }
      consecutiveBlank = 0;
      continue;
    }

    const trimmedEnd = rawLine.replace(/[ \t]+$/, '');
    if (!trimmedEnd.trim()) {
      consecutiveBlank++;
      if (consecutiveBlank <= 2) {
        outLines.push('');
      }
      continue;
    }
    consecutiveBlank = 0;

    // Normalize leading tabs to spaces
    const leadingMatch = trimmedEnd.match(/^[ \t]+/);
    const leadingRaw = leadingMatch ? leadingMatch[0] : '';
    const leadingSpaces = leadingRaw.replace(/\t/g, indentUnitStr);
    const body = trimmedEnd.slice(leadingRaw.length);

    // Scan body preserving string literals and comments
    let formattedBody = '';
    let i = 0;
    let activeQuote: string | null = null;
    while (i < body.length) {
      const ch = body[i];
      const tri = body.slice(i, i + 3);

      if (!activeQuote && (tri === '"""' || tri === "'''")) {
        inTripleQuote = tri;
        formattedBody += tri;
        i += 3;
        // Read remainder of line or until closing triple quote on same line
        while (i < body.length) {
          if (body.slice(i, i + 3) === tri) {
            formattedBody += tri;
            i += 3;
            inTripleQuote = null;
            break;
          }
          formattedBody += body[i++];
        }
        continue;
      }

      if (activeQuote) {
        formattedBody += ch;
        if (ch === '\\' && i + 1 < body.length) {
          formattedBody += body[i + 1];
          i += 2;
          continue;
        }
        if (ch === activeQuote) activeQuote = null;
        i++;
        continue;
      }

      if (ch === '#') {
        // Inline comment: ensure 2 spaces before # if preceded by code
        const beforeTrimmed = formattedBody.replace(/[ \t]+$/, '');
        formattedBody = beforeTrimmed.length > 0 ? `${beforeTrimmed}  ${body.slice(i)}` : body.slice(i);
        break;
      }

      if (ch === '"' || ch === "'") {
        activeQuote = ch;
        formattedBody += ch;
        i++;
        continue;
      }

      if (ch === ',') {
        formattedBody = formattedBody.replace(/ +$/, '') + ',';
        let j = i + 1;
        while (j < body.length && body[j] === ' ') j++;
        if (j < body.length && body[j] !== ')' && body[j] !== ']' && body[j] !== '}' && body[j] !== '\n') {
          formattedBody += ' ';
        }
        i = j;
        continue;
      }

      formattedBody += ch;
      i++;
    }

    outLines.push(`${leadingSpaces}${formattedBody.replace(/[ \t]+$/, '')}`);
  }

  while (outLines.length > 0 && outLines[outLines.length - 1] === '') {
    outLines.pop();
  }
  return outLines.length > 0 ? `${outLines.join('\n')}\n` : '';
}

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
    case 'python':
      return formatPython(code, Math.max(tabSize, 4));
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

export function encodeHtmlEntities(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeHtmlEntities(input: string): string {
  const namedMap: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: '\u00a0',
  };
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? full : String.fromCodePoint(code);
    }
    return namedMap[entity] ?? full;
  });
}
