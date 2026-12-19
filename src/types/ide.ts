export type SupportedLanguage =
  | 'html'
  | 'css'
  | 'scss'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'json'
  | 'xml'
  | 'markdown'
  | 'python'
  | 'c'
  | 'cpp'
  | 'java'
  | 'php'
  | 'sql'
  | 'go'
  | 'rust'
  | 'bash'
  | 'plaintext';

export type RuntimeKind =
  | 'browser-web'
  | 'browser-js-worker'
  | 'browser-pyodide'
  | 'browser-markdown'
  | 'json-validator'
  | 'highlight-only';

export type ProjectRuntimeMode = 'web' | 'python' | 'js-worker' | 'markdown' | 'unsupported';

export interface ProjectFile {
  id: string;
  name: string;
  path: string;
  content: string;
  language: SupportedLanguage;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  templateId: string;
  createdAt: number;
  updatedAt: number;
  files: ProjectFile[];
  folders: string[];
  openTabs: string[];
  activeFilePath: string;
  entryHtmlPath?: string;
  runtimeMode: ProjectRuntimeMode;
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  label: string;
  createdAt: number;
  files: ProjectFile[];
  folders: string[];
}

export interface ConsoleEntry {
  id: string;
  level: 'log' | 'info' | 'warn' | 'error' | 'system' | 'result';
  args: string[];
  timestamp: number;
  source?: string;
}

export interface ProblemEntry {
  id: string;
  severity: 'error' | 'warning' | 'info';
  filePath: string;
  line: number;
  column: number;
  message: string;
  rule?: string;
}

export interface NetworkEntry {
  id: string;
  method: string;
  url: string;
  status: number | 'error' | 'pending';
  durationMs: number;
  type: 'fetch' | 'xhr';
  timestamp: number;
  error?: string;
}

export interface RuntimeOutputEntry {
  id: string;
  stream: 'stdout' | 'stderr' | 'info' | 'error';
  text: string;
  timestamp: number;
}

export interface RuntimeImageOutput {
  id: string;
  dataUrl: string;
  caption?: string;
  timestamp: number;
}

export interface PythonPackageInfo {
  name: string;
  version: string;
}

export type PythonExecutionMode = 'browser' | 'linux';

export interface PythonSessionVar {
  name: string;
  typeName: string;
  preview: string;
}

export interface LinuxSandboxSession {
  id: string;
  label: string;
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  sandboxIdMasked?: string;
  createdAt: number;
  expiresAt?: number;
  lastError?: string | null;
}

export interface PendingPythonInput {
  runId: string;
  prompt: string;
}

export interface ExecutionHistoryEntry {
  id: string;
  projectId: string;
  filePath: string;
  runtime:
    | 'python'
    | 'python-linux'
    | 'javascript'
    | 'typescript'
    | 'node-sandbox'
    | 'c'
    | 'cpp'
    | 'java'
    | 'php'
    | 'web'
    | 'markdown';
  status: 'success' | 'error' | 'timeout' | 'stopped';
  durationMs: number;
  timestamp: number;
  outputPreview: string;
}

export interface EditorSettings {
  theme: 'dark' | 'light';
  editorEngine: 'codemirror' | 'monaco';
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  lineNumbers: boolean;
  autoRun: boolean;
  autoRunDelayMs: number;
  autoSave: boolean;
  formatOnSave: boolean;
}

export type AppSection =
  | 'home'
  | 'dashboard'
  | 'academy'
  | 'academy-practice'
  | 'academy-projects'
  | 'academy-progress'
  | 'playground'
  | 'terminal'
  | 'debug-lab'
  | 'testing-lab'
  | 'visual-builder'
  | 'ai-builder'
  | 'projects'
  | 'templates'
  | 'template-detail'
  | 'template-preview'
  | 'admin-projects'
  | 'components'
  | 'database'
  | 'api-playground'
  | 'quality'
  | 'seo'
  | 'security'
  | 'performance'
  | 'analytics'
  | 'deployments'
  | 'integrations'
  | 'devtools'
  | 'reminders'
  | 'docs'
  | 'settings'
  | 'ai';

export type BottomPanelTab = 'console' | 'problems' | 'output' | 'linux-terminal' | 'network' | 'history';

export interface ViewportPreset {
  id: string;
  label: string;
  width: number | 'full';
  height: number | 'full';
}
