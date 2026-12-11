'use client';

import React from 'react';
import styles from './InterviewPlan.module.css';
import type { InterviewQuestion } from '@/types';

interface InterviewPlanProps {
  questions: InterviewQuestion[];
  onStart: () => void;
  isLoading: boolean;
}

export function InterviewPlan({ questions, onStart, isLoading }: InterviewPlanProps) {
  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Generating your customized interview plan...</div>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Tailored Interview Plan</h3>
        <span className={styles.subtitle}>{questions.length} targeted questions</span>
      </div>
      <ul className={styles.list}>
        {questions.map((q, idx) => {
          const isTechnical = q.type.toLowerCase() === 'technical';
          return (
            <li key={q.id ?? idx} className={styles.item}>
              <div className={styles.itemHeader}>
                <span className={styles.topic}>
                  {idx + 1}. {q.question}
                </span>
                <span
                  className={`${styles.badge} ${
                    isTechnical ? styles.badgeTechnical : styles.badgeBehavioral
                  }`}
                >
                  {isTechnical ? 'Technical' : 'Behavioral'}
                </span>
              </div>
              <div className={styles.focus}>Focus: {q.focus_area}</div>
            </li>
          );
        })}
      </ul>
      <button type="button" className={styles.button} onClick={onStart}>
        Start Live Interview with Alex →
      </button>
    </div>
  );
}
