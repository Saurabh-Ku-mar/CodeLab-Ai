import { transform } from 'sucrase';
import type { ProblemEntry, ProjectFile } from '../types/ide';

const VOID_HTML_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export function validateHtml(code: string, filePath = 'index.html'): ProblemEntry[] {
  const problems: ProblemEntry[] = [];
  const stack: Array<{ tag: string; line: number }> = [];
  const idLines = new Map<string, number>();

  // Strip comments and script/style bodies for structural tag check
  const cleaned = code
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (m, tag) => `<${tag}></${tag}>`);

  const lines = cleaned.split('\n');
  const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;

  for (let i = 0; i < lines.length; i++) {
    const lineText = lines[i];
    const lineNum = i + 1;
    let match: RegExpExecArray | null;
    tagRegex.lastIndex = 0;

    while ((match = tagRegex.exec(lineText)) !== null) {
      const full = match[0];
      const tag = match[1].toLowerCase();
      const attrs = match[2] || '';
      const isClosing = full.startsWith('</');
      const isSelfClosing = full.endsWith('/>') || VOID_HTML_ELEMENTS.has(tag);

      if (!isClosing) {
        // Check duplicate IDs
        const idMatch = /\bid\s*=\s*["']([^"']+)["']/i.exec(attrs);
        if (idMatch) {
          const idVal = idMatch[1];
          if (idLines.has(idVal)) {
            problems.push({
              id: `html_dup_id_${lineNum}_${idVal}`,
              severity: 'warning',
              filePath,
              line: lineNum,
              column: match.index + 1,
              message: `Duplicate id "${idVal}" (previously defined on line ${idLines.get(idVal)}).`,
              rule: 'html-unique-id',
            });
          } else {
            idLines.set(idVal, lineNum);
          }
        }

        // Accessibility check for <img> alt
        if (tag === 'img' && !/\balt\s*=/i.test(attrs)) {
          problems.push({
            id: `html_img_alt_${lineNum}_${match.index}`,
            severity: 'warning',
            filePath,
            line: lineNum,
            column: match.index + 1,
            message: '<img> element is missing an alt attribute for accessibility.',
            rule: 'html-img-alt',
          });
        }

        if (!isSelfClosing) {
          stack.push({ tag, line: lineNum });
        }
      } else {
        if (VOID_HTML_ELEMENTS.has(tag)) {
          problems.push({
            id: `html_void_close_${lineNum}_${match.index}`,
            severity: 'info',
            filePath,
            line: lineNum,
            column: match.index + 1,
            message: `Void element <${tag}> does not need a closing tag.`,
            rule: 'html-void-element',
          });
          continue;
        }
        const top = stack[stack.length - 1];
        if (!top) {
          problems.push({
            id: `html_extra_close_${lineNum}_${match.index}`,
            severity: 'error',
            filePath,
            line: lineNum,
            column: match.index + 1,
            message: `Unexpected closing tag </${tag}> with no matching opening tag.`,
            rule: 'html-tag-balance',
          });
        } else if (top.tag !== tag) {
          problems.push({
            id: `html_mismatch_${lineNum}_${match.index}`,
            severity: 'error',
            filePath,
            line: lineNum,
            column: match.index + 1,
            message: `Expected closing tag </${top.tag}> (opened on line ${top.line}), found </${tag}>.`,
            rule: 'html-tag-balance',
          });
          stack.pop();
        } else {
          stack.pop();
        }
      }
    }
  }

  for (const unclosed of stack) {
    problems.push({
      id: `html_unclosed_${unclosed.line}_${unclosed.tag}`,
      severity: 'error',
      filePath,
      line: unclosed.line,
      column: 1,
      message: `Unclosed <${unclosed.tag}> tag.`,
      rule: 'html-tag-balance',
    });
  }

  return problems;
}

export function validateCss(code: string, filePath = 'styles.css'): ProblemEntry[] {
  const problems: ProblemEntry[] = [];
  let braceDepth = 0;
  let inComment = false;
  let inString: string | null = null;
  const openStack: number[] = [];

  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const next = line[col + 1];

      if (inComment) {
        if (ch === '*' && next === '/') {
          inComment = false;
          col++;
        }
        continue;
      }
      if (inString) {
        if (ch === '\\') {
          col++;
          continue;
        }
        if (ch === inString) inString = null;
        continue;
      }

      if (ch === '/' && next === '*') {
        inComment = true;
        col++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inString = ch;
        continue;
      }
      if (ch === '{') {
        braceDepth++;
        openStack.push(lineNum);
      } else if (ch === '}') {
        if (braceDepth === 0) {
          problems.push({
            id: `css_extra_brace_${lineNum}_${col}`,
            severity: 'error',
            filePath,
            line: lineNum,
            column: col + 1,
            message: 'Unexpected closing brace "}".',
            rule: 'css-brace-balance',
          });
        } else {
          braceDepth--;
          openStack.pop();
        }
      }
    }
  }

  if (inComment) {
    problems.push({
      id: `css_unclosed_comment_${lines.length}`,
      severity: 'error',
      filePath,
      line: lines.length,
      column: 1,
      message: 'Unclosed CSS comment block /* ... */.',
      rule: 'css-comment',
    });
  }

  for (const line of openStack) {
    problems.push({
      id: `css_unclosed_brace_${line}`,
      severity: 'error',
      filePath,
      line,
      column: 1,
      message: 'Unclosed "{" brace block.',
      rule: 'css-brace-balance',
    });
  }

  // Empty ruleset check
  const emptyRuleRegex = /([^{}\s][^{}]*)\{\s*\}/g;
  let emptyMatch: RegExpExecArray | null;
  while ((emptyMatch = emptyRuleRegex.exec(code)) !== null) {
    const line = code.slice(0, emptyMatch.index).split('\n').length;
    problems.push({
      id: `css_empty_rule_${line}_${emptyMatch.index}`,
      severity: 'warning',
      filePath,
      line,
      column: 1,
      message: `Empty CSS ruleset for "${emptyMatch[1].trim()}".`,
      rule: 'css-no-empty-rules',
    });
  }

  return problems;
}

export function validateJson(code: string, filePath = 'data.json'): ProblemEntry[] {
  if (!code.trim()) return [];
  try {
    JSON.parse(code);
    return [];
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON';
    const posMatch = /position\s+(\d+)/i.exec(msg);
    let line = 1;
    let column = 1;
    if (posMatch) {
      const pos = Number(posMatch[1]);
      const upTo = code.slice(0, pos);
      const parts = upTo.split('\n');
      line = parts.length;
      column = parts[parts.length - 1].length + 1;
    }
    return [
      {
        id: `json_err_${filePath}_${line}`,
        severity: 'error',
        filePath,
        line,
        column,
        message: msg,
        rule: 'json-syntax',
      },
    ];
  }
}

export function validateScriptSyntax(file: ProjectFile): ProblemEntry[] {
  const transforms: Array<'typescript' | 'jsx'> = [];
  if (file.language === 'typescript' || file.language === 'tsx') transforms.push('typescript');
  if (file.language === 'jsx' || file.language === 'tsx') transforms.push('jsx');

  try {
    transform(file.content, { transforms, filePath: file.path });
    return [];
  } catch (err: unknown) {
    const anyErr = err as { loc?: { line: number; column: number }; message?: string };
    const line = anyErr?.loc?.line ?? 1;
    const column = (anyErr?.loc?.column ?? 0) + 1;
    const message = anyErr?.message || 'Syntax error';
    return [
      {
        id: `script_err_${file.path}_${line}_${column}`,
        severity: 'error',
        filePath: file.path,
        line,
        column,
        message,
        rule: 'syntax',
      },
    ];
  }
}

export function analyzeProjectProblems(files: ProjectFile[]): ProblemEntry[] {
  const all: ProblemEntry[] = [];
  for (const file of files) {
    if (file.language === 'html') {
      all.push(...validateHtml(file.content, file.path));
    } else if (file.language === 'css' || file.language === 'scss') {
      all.push(...validateCss(file.content, file.path));
    } else if (file.language === 'json') {
      all.push(...validateJson(file.content, file.path));
    } else if (
      file.language === 'javascript' ||
      file.language === 'typescript' ||
      file.language === 'jsx' ||
      file.language === 'tsx'
    ) {
      all.push(...validateScriptSyntax(file));
    }
  }
  return all;
}
