'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import styles from './CodeEditor.module.css';

const Editor = dynamic(() => import('@monaco-editor/react'), {
  ssr: false,
  loading: () => (
    <div style={{ padding: '1rem', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
      Loading code editor...
    </div>
  ),
});

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isRunning: boolean;
  question?: string;
}

const JAVA_STARTER = `public class Solution {
    public static void main(String[] args) {
        // Write your solution here
        System.out.println("Hello, InterviewOS!");
    }
}`;

export function CodeEditor({ value, onChange, onSubmit, isRunning, question }: Props) {
  const editorRef = useRef<unknown>(null);

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <span className={styles.lang}>Java</span>
        {question && <span className={styles.question}>{question}</span>}
        <div className={styles.actions}>
          <button
            id="code-reset-btn"
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onChange(JAVA_STARTER)}
            title="Reset to starter code"
          >
            ↺ Reset
          </button>
          <button
            id="code-run-btn"
            type="button"
            className={`btn btn--primary btn--sm ${isRunning ? 'btn--loading' : ''}`}
            onClick={onSubmit}
            disabled={isRunning}
          >
            {isRunning ? '' : '▶ Run & Evaluate'}
          </button>
        </div>
      </div>
      <div className={styles.editorContainer}>
        <Editor
          height="100%"
          defaultLanguage="java"
          value={value || JAVA_STARTER}
          onChange={(v) => onChange(v ?? '')}
          onMount={(editor) => {
            editorRef.current = editor;
          }}
          theme="vs-dark"
          options={{
            fontSize: 14,
            fontFamily: 'JetBrains Mono, Fira Code, monospace',
            fontLigatures: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            padding: { top: 14, bottom: 14 },
            lineNumbersMinChars: 3,
            renderLineHighlight: 'line',
            tabSize: 4,
            insertSpaces: true,
            automaticLayout: true,
          }}
        />
      </div>
    </div>
  );
}
