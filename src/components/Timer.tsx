'use client';

import { useEffect, useState } from 'react';
import styles from './Timer.module.css';

interface Props {
  startTime: Date | null;
  isActive: boolean;
}

export function Timer({ startTime, isActive }: Props) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startTime || !isActive) return;

    const update = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - startTime.getTime()) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [startTime, isActive]);

  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');

  return (
    <div className={styles.timer}>
      <span className={`${styles.dot} ${isActive ? styles.active : ''}`} />
      <span className={styles.time}>
        {mins}:{secs}
      </span>
    </div>
  );
}
