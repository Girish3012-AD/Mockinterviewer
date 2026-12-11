'use client';

import styles from './ProgressBar.module.css';

interface Props {
  current: number;
  total: number;
  label?: string;
}

export function ProgressBar({ current, total, label }: Props) {
  const safeTotal = Math.max(1, total);
  const clamped = Math.min(safeTotal, Math.max(0, current));
  const pct = Math.round((clamped / safeTotal) * 100);

  return (
    <div className={styles.wrapper}>
      <div className={styles.meta}>
        <span className={styles.label}>{label || 'Progress'}</span>
        <span className={styles.count}>
          {clamped} / {safeTotal}
        </span>
      </div>
      <div className={styles.track}>
        <div className={styles.fill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
