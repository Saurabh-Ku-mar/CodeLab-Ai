import { formatPython } from './formatter';

export type PythonIssueSeverity = 'error' | 'warning' | 'info';

export interface PythonQualityIssue {
  id: string;
  tool: 'ruff' | 'mypy' | 'security' | 'complexity';
  severity: PythonIssueSeverity;
  line: number;
  rule: string;
  message: string;
  suggestion: string;
}

export interface PythonQualityReport {
  issues: PythonQualityIssue[];
  complexityScore: number;
  complexityLabel: 'Low' | 'Moderate' | 'High';
  functionCount: number;
  classCount: number;
  lineCount: number;
  typeAnnotationCoverage: number;
  secretHits: Array<{ line: number; label: string; preview: string }>;
  summary: { errors: number; warnings: number; infos: number };
}

export interface ParsedTraceback {
  exceptionType: string;
  message: string;
  lineNumber: number | null;
  functionName: string | null;
  category: 'Syntax' | 'Name' | 'Type' | 'Value' | 'Indentation' | 'Runtime';
  explanation: string;
  suggestedFixes: string[];
}

export interface ParsedRequirement {
  raw: string;
  name: string;
  specifier: string;
  pinned: boolean;
  warning?: string;
}

const SECRET_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: 'Potential OpenAI/API key', regex: /\bsk-[A-Za-z0-9_-]{16,}\b/ },
  { label: 'Potential Google API key', regex: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { label: 'Potential GitHub token', regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: 'Hardcoded secret assignment', regex: /(api_key|secret|password|token)\s*=\s*["'][^"']{8,}["']/i },
];

export function analyzePythonCode(code: string): PythonQualityReport {
  const lines = code.split(/\r?\n/);
  const issues: PythonQualityIssue[] = [];
  const secretHits: Array<{ line: number; label: string; preview: string }> = [];

  let functionCount = 0;
  let typedFunctions = 0;
  let classCount = 0;
  let branchPoints = 1;
  const importedNames = new Map<string, number>();

  lines.forEach((rawLine, index) => {
    const lineNum = index + 1;
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith('#')) return;

    // Secret scanning (skip env lookup lines)
    if (!/os\.environ|os\.getenv/.test(trimmed)) {
      for (const rule of SECRET_RULES) {
        if (rule.regex.test(trimmed)) {
          secretHits.push({
            line: lineNum,
            label: rule.label,
            preview: trimmed.slice(0, 64),
          });
          issues.push({
            id: `sec-key-${lineNum}`,
            tool: 'security',
            severity: 'error',
            line: lineNum,
            rule: 'SEC001',
            message: `${rule.label} detected in source code.`,
            suggestion: 'Load credentials from server-side environment variables via os.environ.',
          });
        }
      }
    }

    // Ruff-style checks
    if (rawLine.length > 100) {
      issues.push({
        id: `ruff-e501-${lineNum}`,
        tool: 'ruff',
        severity: 'info',
        line: lineNum,
        rule: 'E501',
        message: `Line exceeds 100 characters (${rawLine.length}).`,
        suggestion: 'Wrap long expressions across multiple lines for PEP 8 readability.',
      });
    }

    if (/^except\s*:\s*/.test(trimmed)) {
      issues.push({
        id: `ruff-e722-${lineNum}`,
        tool: 'ruff',
        severity: 'warning',
        line: lineNum,
        rule: 'E722',
        message: 'Do not use bare `except:`.',
        suggestion: 'Catch a specific exception type such as `except ValueError:` or `except Exception as exc:`.',
      });
    }

    if (/==\s*(None|True|False)\b|!=\s*(None|True|False)\b/.test(trimmed)) {
      issues.push({
        id: `ruff-e711-${lineNum}`,
        tool: 'ruff',
        severity: 'warning',
        line: lineNum,
        rule: 'E711',
        message: 'Comparison to None/bool should use `is` or `is not` (or truthiness).',
        suggestion: 'Replace `== None` with `is None` and `== True` with direct condition checks.',
      });
    }

    if (/\t/.test(rawLine)) {
      issues.push({
        id: `ruff-w191-${lineNum}`,
        tool: 'ruff',
        severity: 'warning',
        line: lineNum,
        rule: 'W191',
        message: 'Tab character found in indentation.',
        suggestion: 'Use 4 spaces per indentation level (PEP 8).',
      });
    }

    // Track imports for unused-import hint
    const impMatch = trimmed.match(/^import\s+([A-Za-z_][A-Za-z0-9_]*)$/);
    if (impMatch) {
      importedNames.set(impMatch[1], lineNum);
    }

    // Functions & mypy-style type hints
    if (/^(async\s+)?def\s+[A-Za-z_][A-Za-z0-9_]*\s*\(/.test(trimmed)) {
      functionCount += 1;
      const hasReturnHint = /->\s*[^:]+:/.test(trimmed);
      if (hasReturnHint) {
        typedFunctions += 1;
      } else {
        issues.push({
          id: `mypy-ret-${lineNum}`,
          tool: 'mypy',
          severity: 'info',
          line: lineNum,
          rule: 'ANN201',
          message: 'Function is missing a return type annotation.',
          suggestion: 'Add `-> None`, `-> str`, or the exact return type for better static checking.',
        });
      }
      if (/=\s*\[\s*\]|=\s*\{\s*\}/.test(trimmed)) {
        issues.push({
          id: `ruff-b006-${lineNum}`,
          tool: 'ruff',
          severity: 'warning',
          line: lineNum,
          rule: 'B006',
          message: 'Mutable default argument (`[]` or `{}`) detected.',
          suggestion: 'Use `None` as the default and initialize a new list/dict inside the function.',
        });
      }
    }

    if (/^class\s+[A-Za-z_][A-Za-z0-9_]*/.test(trimmed)) {
      classCount += 1;
    }

    // Security / unsafe pattern checks
    if (/\beval\s*\(/.test(trimmed) || /\bexec\s*\(/.test(trimmed)) {
      issues.push({
        id: `sec-eval-${lineNum}`,
        tool: 'security',
        severity: 'error',
        line: lineNum,
        rule: 'S307',
        message: 'Dangerous dynamic execution (`eval` / `exec`) detected.',
        suggestion: 'Replace with ast.literal_eval(), explicit dictionary dispatch, or structured parsing.',
      });
    }

    if (/\bpickle\.loads?\s*\(/.test(trimmed)) {
      issues.push({
        id: `sec-pickle-${lineNum}`,
        tool: 'security',
        severity: 'error',
        line: lineNum,
        rule: 'S301',
        message: 'Unsafe deserialization with `pickle` detected.',
        suggestion: 'Use JSON or validated dataclasses for untrusted data.',
      });
    }

    if (/shell\s*=\s*True/.test(trimmed)) {
      issues.push({
        id: `sec-shell-${lineNum}`,
        tool: 'security',
        severity: 'error',
        line: lineNum,
        rule: 'S602',
        message: '`subprocess` with `shell=True` risks command injection.',
        suggestion: 'Pass command arguments as a list with `shell=False`.',
      });
    }

    if (/execute\s*\(\s*f["']/.test(trimmed)) {
      issues.push({
        id: `sec-sql-${lineNum}`,
        tool: 'security',
        severity: 'error',
        line: lineNum,
        rule: 'S608',
        message: 'Potential SQL injection: f-string used inside SQL `execute()`.',
        suggestion: 'Use parameterized `?` placeholders and pass values as a separate tuple.',
      });
    }

    if (/hashlib\.(md5|sha1)\s*\(/.test(trimmed)) {
      issues.push({
        id: `sec-hash-${lineNum}`,
        tool: 'security',
        severity: 'warning',
        line: lineNum,
        rule: 'S324',
        message: 'Weak hash algorithm (MD5/SHA-1) detected.',
        suggestion: 'Use SHA-256 or a dedicated password hasher (Argon2 / scrypt / bcrypt).',
      });
    }

    // Complexity estimation
    if (/^(if|elif|for|async\s+for|while|except)\b/.test(trimmed)) {
      branchPoints += 1;
    }
    if (/\b(and|or)\b/.test(trimmed)) {
      branchPoints += (trimmed.match(/\b(and|or)\b/g) ?? []).length;
    }
  });

  // Unused single imports check
  for (const [name, lineNum] of importedNames.entries()) {
    const rest = lines
      .filter((_, idx) => idx + 1 !== lineNum)
      .join('\n');
    const usedRegex = new RegExp(`\\b${name}\\b`);
    if (!usedRegex.test(rest)) {
      issues.push({
        id: `ruff-f401-${name}-${lineNum}`,
        tool: 'ruff',
        severity: 'warning',
        line: lineNum,
        rule: 'F401',
        message: `Imported module \`${name}\` appears unused.`,
        suggestion: `Remove \`import ${name}\` if it is no longer needed.`,
      });
    }
  }

  const complexityLabel: 'Low' | 'Moderate' | 'High' =
    branchPoints <= 8 ? 'Low' : branchPoints <= 18 ? 'Moderate' : 'High';

  if (complexityLabel === 'High') {
    issues.push({
      id: 'cx-high',
      tool: 'complexity',
      severity: 'warning',
      line: 1,
      rule: 'C901',
      message: `High estimated cyclomatic complexity (${branchPoints}).`,
      suggestion: 'Extract smaller single-purpose functions to keep logic easy to test.',
    });
  }

  const summary = {
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
    infos: issues.filter((i) => i.severity === 'info').length,
  };

  return {
    issues,
    complexityScore: branchPoints,
    complexityLabel,
    functionCount,
    classCount,
    lineCount: lines.length,
    typeAnnotationCoverage:
      functionCount === 0 ? 100 : Math.round((typedFunctions / functionCount) * 100),
    secretHits,
    summary,
  };
}

export function formatPythonBlackStyle(code: string): string {
  return formatPython(code);
}

export function parsePythonTraceback(tracebackText: string): ParsedTraceback {
  const lines = tracebackText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const lastLine = lines[lines.length - 1] ?? '';
  const excMatch = lastLine.match(/^([A-Za-z_][A-Za-z0-9_]*Error|Exception|StopIteration|KeyboardInterrupt):\s*(.*)$/);
  const exceptionType = excMatch?.[1] ?? 'UnknownError';
  const message = excMatch?.[2] ?? (lastLine || 'No traceback details provided.');

  let lineNumber: number | null = null;
  let functionName: string | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    const frameMatch = lines[i].match(/line\s+(\d+)(?:,\s+in\s+([A-Za-z0-9_<>]+))?/);
    if (frameMatch) {
      lineNumber = Number(frameMatch[1]);
      functionName = frameMatch[2] ?? null;
      break;
    }
  }

  switch (exceptionType) {
    case 'SyntaxError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Syntax',
        explanation: 'Python could not parse your code structure before executing it.',
        suggestedFixes: [
          'Check for a missing colon (:) after if, for, while, def, or class.',
          'Verify all parentheses (), brackets [], and quotes are properly closed.',
          'Ensure you used == for comparison instead of = inside an if condition.',
        ],
      };
    case 'IndentationError':
    case 'TabError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Indentation',
        explanation: 'Python defines code blocks by exact indentation spacing.',
        suggestedFixes: [
          'Use exactly 4 spaces per indentation level everywhere.',
          'Avoid mixing tabs and spaces in the same file.',
          'Run the Black-style formatter to normalize spacing.',
        ],
      };
    case 'NameError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Name',
        explanation: 'A variable, function, or module name is referenced before being defined or imported.',
        suggestedFixes: [
          'Check spelling and capitalization (Python is case-sensitive).',
          'Define the variable above the failing line or add the missing import.',
        ],
      };
    case 'TypeError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Type',
        explanation: 'An operation or function received a value of an incompatible type.',
        suggestedFixes: [
          'Convert strings with int()/float() before arithmetic or numbers with str() before concatenation.',
          'Check the number of arguments passed to your function call.',
        ],
      };
    case 'ValueError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Value',
        explanation: 'The value had the right type, but its content was invalid for this operation.',
        suggestedFixes: [
          'Validate input text with .isdigit() or wrap conversion inside try/except ValueError.',
          'Verify unpacking counts match (e.g. `a, b = pair`).',
        ],
      };
    case 'KeyError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'A dictionary key does not exist.',
        suggestedFixes: [
          'Use dict.get(key, default) for optional keys.',
          'Print dict.keys() right before the line to confirm exact key spelling.',
        ],
      };
    case 'IndexError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'You accessed a list or tuple index outside its valid range (0 to len - 1).',
        suggestedFixes: [
          'Check `if len(items) > idx:` before indexing.',
          'Watch out for off-by-one loops using `range(len(items) + 1)`.',
        ],
      };
    case 'ZeroDivisionError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'Division or modulo by zero is mathematically undefined.',
        suggestedFixes: ['Guard denominators with `if divisor == 0:` before dividing.'],
      };
    case 'AttributeError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'An object (often None) does not have the requested attribute or method.',
        suggestedFixes: [
          'Check whether a previous function returned None unexpectedly.',
          'Verify method spelling (e.g. .append() vs .push()).',
        ],
      };
    case 'ModuleNotFoundError':
    case 'ImportError':
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'The requested module is not installed in the current Python runtime.',
        suggestedFixes: [
          'In Browser Pyodide, install pure-Python packages via micropip in Terminal & Packages.',
          'For native OS wheels, switch to the isolated backend Python sandbox when configured.',
        ],
      };
    default:
      return {
        exceptionType,
        message,
        lineNumber,
        functionName,
        category: 'Runtime',
        explanation: 'Read the traceback from the bottom line upward to locate the failing frame.',
        suggestedFixes: [
          'Inspect inputs and variable states right above the reported line number.',
          'Try reproducing the error with a minimal 5-line test case.',
        ],
      };
  }
}

export function parseRequirementsTxt(text: string): ParsedRequirement[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((raw) => {
      const m = raw.match(/^([A-Za-z0-9_.-]+(?:\[[^\]]+\])?)([<>=!~]+.+)?$/);
      if (!m) {
        return { raw, name: raw, specifier: '', pinned: false, warning: 'Unrecognized requirement line.' };
      }
      const name = m[1].split('[')[0];
      const specifier = (m[2] ?? '').trim();
      const pinned = specifier.startsWith('==');
      return {
        raw,
        name,
        specifier,
        pinned,
        warning: pinned ? undefined : 'Consider pinning an exact version (==x.y.z) for reproducible builds.',
      };
    });
}

export function generatePythonDocstrings(code: string): string {
  const lines = code.split(/\r?\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    out.push(line);
    const fnMatch = line.match(/^(\s*)(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)(?:\s*->\s*([^:]+))?:/);
    if (!fnMatch) continue;
    const nextTrimmed = (lines[i + 1] ?? '').trim();
    if (nextTrimmed.startsWith('"""') || nextTrimmed.startsWith("'''")) continue;
    const indent = `${fnMatch[1]}    `;
    const name = fnMatch[2];
    const params = fnMatch[3]
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p && p !== 'self' && p !== 'cls')
      .map((p) => p.split(':')[0].split('=')[0].trim());
    const returnType = fnMatch[4]?.trim();
    out.push(`${indent}"""TODO: Describe what \`${name}\` does.`);
    if (params.length > 0) {
      out.push('');
      out.push(`${indent}Args:`);
      for (const p of params) {
        out.push(`${indent}    ${p}: Description of ${p}.`);
      }
    }
    if (returnType && returnType !== 'None') {
      out.push('');
      out.push(`${indent}Returns:`);
      out.push(`${indent}    ${returnType}: Description of returned value.`);
    }
    out.push(`${indent}"""`);
  }
  return out.join('\n');
}

export function generateProjectTree(paths: string[]): string {
  const clean = Array.from(new Set(paths.map((p) => p.replace(/^\/+/, '').trim()).filter(Boolean))).sort();
  if (clean.length === 0) return '(empty project)';
  const root: Record<string, unknown> = {};
  for (const path of clean) {
    const parts = path.split('/').filter(Boolean);
    let node = root;
    parts.forEach((part, idx) => {
      if (idx === parts.length - 1) {
        node[part] = null;
      } else {
        if (!node[part] || typeof node[part] !== 'object') {
          node[part] = {};
        }
        node = node[part] as Record<string, unknown>;
      }
    });
  }
  const lines: string[] = [];
  const walk = (node: Record<string, unknown>, prefix: string) => {
    const keys = Object.keys(node).sort((a, b) => {
      const aDir = node[a] !== null;
      const bDir = node[b] !== null;
      if (aDir !== bDir) return aDir ? -1 : 1;
      return a.localeCompare(b);
    });
    keys.forEach((key, idx) => {
      const isLast = idx === keys.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const isDir = node[key] !== null;
      lines.push(`${prefix}${connector}${key}${isDir ? '/' : ''}`);
      if (isDir) {
        walk(node[key] as Record<string, unknown>, prefix + (isLast ? '    ' : '│   '));
      }
    });
  };
  walk(root, '');
  return lines.join('\n');
}
