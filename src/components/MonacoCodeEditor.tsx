import React, { useRef } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type { EditorSettings, SupportedLanguage } from '../types/ide';

interface MonacoCodeEditorProps {
  value: string;
  language: SupportedLanguage;
  path: string;
  settings: EditorSettings;
  onChange: (val: string) => void;
  onSaveRequested: () => void;
  onRunRequested: () => void;
  onCursorChange: (pos: { line: number; col: number }) => void;
  registerCommands: (cmds: {
    undo?: () => void;
    redo?: () => void;
    getSelection?: () => string;
    insertOrReplace?: (content: string) => void;
  }) => void;
}

function mapToMonacoLanguage(lang: SupportedLanguage): string {
  switch (lang) {
    case 'tsx':
    case 'typescript':
      return 'typescript';
    case 'jsx':
    case 'javascript':
      return 'javascript';
    case 'bash':
      return 'shell';
    case 'plaintext':
      return 'plaintext';
    default:
      return lang;
  }
}

export const MonacoCodeEditor: React.FC<MonacoCodeEditorProps> = ({
  value,
  language,
  path,
  settings,
  onChange,
  onSaveRequested,
  onRunRequested,
  onCursorChange,
  registerCommands,
}) => {
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      onSaveRequested();
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      onRunRequested();
    });

    editor.onDidChangeCursorPosition((ev) => {
      onCursorChange({ line: ev.position.lineNumber, col: ev.position.column });
    });

    registerCommands({
      undo: () => editor.trigger('toolbar', 'undo', null),
      redo: () => editor.trigger('toolbar', 'redo', null),
      getSelection: () => {
        const sel = editor.getSelection();
        if (!sel) return '';
        return editor.getModel()?.getValueInRange(sel) || '';
      },
      insertOrReplace: (content: string) => {
        editor.setValue(content);
      },
    });
  };

  return (
    <div className="h-full w-full">
      <Editor
        path={path}
        value={value}
        language={mapToMonacoLanguage(language)}
        theme={settings.theme === 'dark' ? 'vs-dark' : 'vs'}
        onChange={(next) => onChange(next ?? '')}
        onMount={handleMount}
        options={{
          fontSize: settings.fontSize,
          tabSize: settings.tabSize,
          wordWrap: settings.wordWrap ? 'on' : 'off',
          lineNumbers: settings.lineNumbers ? 'on' : 'off',
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          padding: { top: 10 },
        }}
      />
    </div>
  );
};

export default MonacoCodeEditor;
