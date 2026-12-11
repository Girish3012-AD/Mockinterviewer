'use client';

import styles from './CodeOutput.module.css';

interface Props {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  isRunning: boolean;
}

export function CodeOutput({ stdout, stderr, exitCode, isRunning }: Props) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>Console Output</span>
        {exitCode !== null && !isRunning && (
          <span
            className={`${styles.status} ${
              exitCode === 0 ? styles.success : styles.error
            }`}
          >
            {exitCode === 0 ? 'Exit 0 (OK)' : `Exit ${exitCode}`}
          </span>
        )}
      </div>
      <div className={styles.body}>
        {isRunning ? (
          <div className={styles.placeholder}>Running & evaluating code...</div>
        ) : !stdout && !stderr ? (
          <div className={styles.placeholder}>
            Click &ldquo;Run &amp; Evaluate&rdquo; to test your solution.
          </div>
        ) : (
          <>
            {stdout && <pre className={styles.stdout}>{stdout}</pre>}
            {stderr && <pre className={styles.stderr}>{stderr}</pre>}
          </>
        )}
      </div>
    </div>
  );
}
