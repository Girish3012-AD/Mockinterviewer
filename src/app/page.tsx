'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';
import { useToast } from '@/components/Toast';
import { InterviewPlan } from '@/components/InterviewPlan';
import { VulnerabilityMap } from '@/components/VulnerabilityMap';
import {
  createSession,
  extractClaims,
  analyzeJobFit,
  generateQuestions,
} from '@/services/api';
import type { ResumeClaim, JobFitAnalysis, InterviewQuestion } from '@/types';

export default function SetupPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [jobDescription, setJobDescription] = useState('');
  const [resume, setResume] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<'input' | 'results'>('input');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [claims, setClaims] = useState<ResumeClaim[]>([]);
  const [jobFit, setJobFit] = useState<JobFitAnalysis | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);

  const handleAnalyze = async () => {
    if (!jobDescription.trim() || !resume.trim()) {
      showToast('error', 'Please provide both a job description and your resume.');
      return;
    }

    setIsLoading(true);
    try {
      const session = await createSession(jobDescription, resume);
      const sid = session.session_id;
      setSessionId(sid);

      const claimsRes = await extractClaims(sid, resume);
      setClaims(claimsRes.claims || []);

      const [fitRes, planRes] = await Promise.all([
        analyzeJobFit(sid, jobDescription, claimsRes.claims || []),
        generateQuestions(sid, jobDescription, resume),
      ]);

      setJobFit(fitRes);
      setQuestions(planRes.interview_plan || []);
      setStep('results');
      showToast('success', 'Profile analyzed and interview plan ready!');
    } catch (error) {
      console.error(error);
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to analyze inputs. Please try again.';
      showToast('error', msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartInterview = () => {
    if (sessionId) {
      router.push(`/interview?session=${sessionId}`);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.brandDot} />
          <span>InterviewOS</span>
        </div>
        <nav className={styles.nav}>
          <Link href="/history" className={styles.navLink}>
            Past Sessions
          </Link>
        </nav>
      </header>

      <div className={styles.header}>
        <h1 className={styles.title}>Live Mock Interview Simulator</h1>
        <p className={styles.subtitle}>
          Paste a target job description and your resume to generate a tailored
          technical &amp; behavioral interview with Alex.
        </p>
      </div>

      {step === 'input' && (
        <div className={styles.form}>
          <div className={styles.grid}>
            <div className={styles.formGroup}>
              <label htmlFor="jd-input" className={styles.label}>
                Job Description
              </label>
              <textarea
                id="jd-input"
                className={styles.textarea}
                placeholder="Paste the role description, required skills, and responsibilities..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="resume-input" className={styles.label}>
                Your Resume
              </label>
              <textarea
                id="resume-input"
                className={styles.textarea}
                placeholder="Paste your resume, projects, tech stack, and achievements..."
                value={resume}
                onChange={(e) => setResume(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.button}
              onClick={handleAnalyze}
              disabled={isLoading}
            >
              {isLoading ? 'Analyzing Profile & Building Plan...' : 'Analyze & Create Interview Plan'}
            </button>
          </div>
        </div>
      )}

      {step === 'results' && (
        <div className={styles.results}>
          <div className={styles.resultsToolbar}>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setStep('input')}
            >
              ← Edit Inputs
            </button>
          </div>

          {jobFit && (
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>Job Fit Analysis</h3>
              <div className={styles.fitScore}>
                <span className={styles.fitScoreValue}>
                  {jobFit.readiness_score_percentage}/100
                </span>
                <span className={styles.fitScoreLabel}>Estimated Readiness Score</span>
              </div>
              {jobFit.summary && <p className={styles.summary}>{jobFit.summary}</p>}
              {jobFit.skill_gaps && jobFit.skill_gaps.length > 0 && (
                <ul className={styles.claimsList}>
                  {jobFit.skill_gaps.map((gap, idx) => (
                    <li key={idx} className={styles.claimBadge}>
                      <strong>{gap.skill}</strong> ({gap.gap_type}): {gap.explanation}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <VulnerabilityMap claims={claims} />

          <InterviewPlan
            questions={questions}
            onStart={handleStartInterview}
            isLoading={false}
          />
        </div>
      )}
    </div>
  );
}
