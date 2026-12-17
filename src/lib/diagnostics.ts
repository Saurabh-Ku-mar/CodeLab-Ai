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

export function validatePythonSyntax(code: string, filePath = 'main.py'): ProblemEntry[] {
  const problems: ProblemEntry[] = [];
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const delimStack: Array<{ ch: string; line: number; col: number }> = [];
  const matchingOpen: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  let tripleQuote: { quote: string; line: number } | null = null;
  let seenIndentKind: 'space' | 'tab' | null = null;
  let expectIndentFromLine: { line: number; indent: number } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];

    if (!tripleQuote) {
      const leadMatch = line.match(/^[ \t]+/);
      const lead = leadMatch ? leadMatch[0] : '';
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        if (lead.includes(' ') && lead.includes('\t')) {
          problems.push({
            id: `py_mixed_indent_${lineNum}`,
            severity: 'error',
            filePath,
            line: lineNum,
            column: 1,
            message: 'TabError: inconsistent use of tabs and spaces in indentation.',
            rule: 'python-indentation',
          });
        } else if (lead.length > 0 && delimStack.length === 0) {
          const kind = lead.includes('\t') ? 'tab' : 'space';
          if (seenIndentKind && seenIndentKind !== kind) {
            problems.push({
              id: `py_mixed_file_indent_${lineNum}`,
              severity: 'warning',
              filePath,
              line: lineNum,
              column: 1,
              message: `Mixed ${kind}s and ${seenIndentKind}s across indentation levels.`,
              rule: 'python-indentation',
            });
          } else {
            seenIndentKind = kind;
          }
        }

        const currentIndent = lead.replace(/\t/g, '    ').length;
        if (expectIndentFromLine && delimStack.length === 0) {
          if (currentIndent <= expectIndentFromLine.indent) {
            problems.push({
              id: `py_expected_indent_${lineNum}`,
              severity: 'error',
              filePath,
              line: lineNum,
              column: 1,
              message: `IndentationError: expected an indented block after line ${expectIndentFromLine.line}.`,
              rule: 'python-indentation',
            });
          }
          expectIndentFromLine = null;
        }
      }
    }

    let inString: string | null = null;
    let codeWithoutStringsOrComments = '';
    for (let col = 0; col < line.length; col++) {
      const ch = line[col];
      const tri = line.slice(col, col + 3);

      if (tripleQuote) {
        if (tri === tripleQuote.quote) {
          tripleQuote = null;
          col += 2;
        }
        continue;
      }

      if (inString) {
        if (ch === '\\') {
          col++;
          continue;
        }
        if (ch === inString) {
          inString = null;
        }
        continue;
      }

      if (ch === '#') {
        break;
      }

      if (tri === '"""' || tri === "'''") {
        tripleQuote = { quote: tri, line: lineNum };
        col += 2;
        continue;
      }

      if (ch === '"' || ch === "'") {
        inString = ch;
        continue;
      }

      codeWithoutStringsOrComments += ch;

      if (ch === '(' || ch === '[' || ch === '{') {
        delimStack.push({ ch, line: lineNum, col: col + 1 });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const expected = matchingOpen[ch];
        const top = delimStack[delimStack.length - 1];
        if (!top || top.ch !== expected) {
          problems.push({
            id: `py_delim_${lineNum}_${col}`,
            severity: 'error',
            filePath,
            line: lineNum,
            column: col + 1,
            message: `SyntaxError: unmatched '${ch}'.`,
            rule: 'python-syntax',
          });
        } else {
          delimStack.pop();
        }
      }
    }

    if (inString && !line.trimEnd().endsWith('\\')) {
      problems.push({
        id: `py_unclosed_str_${lineNum}`,
        severity: 'error',
        filePath,
        line: lineNum,
        column: line.length,
        message: `SyntaxError: unterminated string literal (${inString}).`,
        rule: 'python-syntax',
      });
    }

    const cleanTrimmed = codeWithoutStringsOrComments.trim();
    if (!tripleQuote && delimStack.length === 0 && cleanTrimmed.endsWith(':')) {
      const leadIndent = (line.match(/^[ \t]*/) || [''])[0].replace(/\t/g, '    ').length;
      if (/^(async\s+def|def|class|if|elif|else|for|async\s+for|while|try|except|finally|with|async\s+with|match|case)\b/.test(cleanTrimmed)) {
        expectIndentFromLine = { line: lineNum, indent: leadIndent };
      }
    }
  }

  if (tripleQuote) {
    problems.push({
      id: `py_unclosed_triple_${tripleQuote.line}`,
      severity: 'error',
      filePath,
      line: tripleQuote.line,
      column: 1,
      message: `SyntaxError: unterminated triple-quoted string (${tripleQuote.quote}).`,
      rule: 'python-syntax',
    });
  }

  for (const unclosed of delimStack) {
    problems.push({
      id: `py_unclosed_delim_${unclosed.line}_${unclosed.col}`,
      severity: 'error',
      filePath,
      line: unclosed.line,
      column: unclosed.col,
      message: `SyntaxError: '${unclosed.ch}' was never closed.`,
      rule: 'python-syntax',
    });
  }

  if (expectIndentFromLine) {
    problems.push({
      id: `py_eof_indent_${expectIndentFromLine.line}`,
      severity: 'error',
      filePath,
      line: expectIndentFromLine.line,
      column: 1,
      message: `IndentationError: expected an indented block after line ${expectIndentFromLine.line}.`,
      rule: 'python-indentation',
    });
  }

  return problems;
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
    } else if (file.language === 'python') {
      all.push(...validatePythonSyntax(file.content, file.path));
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
