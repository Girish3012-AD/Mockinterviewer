'use client';

import React from 'react';
import styles from './Scorecard.module.css';
import type { Evaluation } from '@/types';

interface Props {
  evaluation: Evaluation | null;
}

export function Scorecard({ evaluation }: Props) {
  if (!evaluation) {
    return (
      <div className={styles.empty}>
        No evaluation scorecard is available for this session yet. Complete an interview to generate your scorecard.
      </div>
    );
  }

  const metrics = [
    { label: 'Overall Readiness', value: evaluation.overall_score },
    { label: 'Technical Depth', value: evaluation.technical_score },
    { label: 'Behavioral / STAR', value: evaluation.behavioral_score },
    { label: 'Communication', value: evaluation.communication_score },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.metricsGrid}>
        {metrics.map((m) => (
          <div key={m.label} className={styles.metricCard}>
            <div className={styles.metricValue}>
              {m.value}
              <span className={styles.metricMax}>/100</span>
            </div>
            <div className={styles.metricLabel}>{m.label}</div>
            <div className={styles.bar}>
              <div
                className={styles.barFill}
                style={{ width: `${Math.min(100, Math.max(0, m.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className={styles.columns}>
        <div className={styles.panel}>
          <h3 className={styles.panelTitle}>Key Strengths</h3>
          <ul className={styles.list}>
            {evaluation.strengths.map((item, idx) => (
              <li key={idx} className={styles.strengthItem}>
                <span className={styles.bulletSuccess}>✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.panel}>
          <h3 className={styles.panelTitle}>Areas for Improvement</h3>
          <ul className={styles.list}>
            {evaluation.areas_for_improvement.map((item, idx) => (
              <li key={idx} className={styles.improveItem}>
                <span className={styles.bulletWarn}>→</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={styles.panel}>
        <h3 className={styles.panelTitle}>Detailed Feedback</h3>
        <p className={styles.feedback}>{evaluation.detailed_feedback}</p>
      </div>
    </div>
  );
}
