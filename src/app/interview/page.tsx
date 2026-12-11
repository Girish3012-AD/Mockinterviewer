'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from './page.module.css';
import { ChatWindow } from '@/components/ChatWindow';
import { CodeEditor } from '@/components/CodeEditor';
import { CodeOutput } from '@/components/CodeOutput';
import { Timer } from '@/components/Timer';
import { ProgressBar } from '@/components/ProgressBar';
import { useToast } from '@/components/Toast';
import { useWebSocket } from '@/hooks/useWebSocket';
import { submitCode, startSession, endSession } from '@/services/api';
import type { Message, WsMessage } from '@/types';

function InterviewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session');
  const { showToast } = useToast();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [currentQuestion, setCurrentQuestion] = useState('');

  const [codeValue, setCodeValue] = useState('');
  const [isCodeRunning, setIsCodeRunning] = useState(false);
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [exitCode, setExitCode] = useState<number | null>(null);

  const handleWsMessage = useCallback(
    (msg: WsMessage) => {
      switch (msg.type) {
        case 'chat':
          if (msg.content) {
            setMessages((prev) => [...prev, { role: 'assistant', content: msg.content }]);
          }
          setIsTyping(false);
          break;
        case 'typing':
          setIsTyping(true);
          break;
        case 'progress':
          if (typeof msg.metadata?.current === 'number') {
            setCurrentQuestionIdx(msg.metadata.current);
          }
          if (typeof msg.metadata?.total === 'number') {
            setTotalQuestions(msg.metadata.total);
          }
          if (typeof msg.metadata?.question === 'string') {
            setCurrentQuestion(msg.metadata.question);
          }
          break;
        case 'interview_plan':
          if (Array.isArray(msg.metadata?.questions)) {
            const qs = msg.metadata.questions as Array<{ question: string; type?: string }>;
            if (qs.length > 0) {
              setTotalQuestions(qs.length);
              const techQ = qs.find((q) => q.type?.toLowerCase() === 'technical');
              setCurrentQuestion(techQ?.question || qs[0].question);
            }
          }
          break;
        case 'interview_complete':
          setIsTyping(false);
          setIsEnding(false);
          router.push(`/scorecard?session=${sessionId}`);
          break;
        case 'error':
          showToast('error', msg.content || 'An error occurred.');
          setIsTyping(false);
          setIsEnding(false);
          break;
        default:
          break;
      }
    },
    [router, sessionId, showToast]
  );

  const { connectionState, send, connect, disconnect } = useWebSocket({
    onMessage: handleWsMessage,
    onError: () => showToast('error', 'WebSocket connection error.'),
  });

  useEffect(() => {
    if (!sessionId) {
      router.push('/');
      return;
    }

    const init = async () => {
      try {
        await startSession(sessionId);
      } catch {
        // Session may already be active
      }
      setStartTime(new Date());
      connect(
        `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/interview/${sessionId}`
      );
    };

    init();

    return () => {
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const handleSendMessage = (content: string) => {
    setMessages((prev) => [...prev, { role: 'user', content }]);
    setIsTyping(true);
    setCurrentQuestionIdx((prev) => Math.min(totalQuestions, prev + 1));
    const ok = send({ type: 'chat', content });
    if (!ok) {
      setIsTyping(false);
      showToast('error', 'Not connected to interview server.');
    }
  };

  const handleCodeSubmit = async () => {
    if (!sessionId) return;
    setIsCodeRunning(true);
    try {
      const res = await submitCode(
        sessionId,
        codeValue,
        currentQuestion || 'Coding question'
      );
      setStdout(res.stdout);
      setStderr(res.stderr);
      setExitCode(res.exit_code);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to execute code.';
      showToast('error', msg);
    } finally {
      setIsCodeRunning(false);
    }
  };

  const handleEndInterview = async () => {
    if (!sessionId || isEnding) return;
    setIsEnding(true);
    try {
      await endSession(sessionId);
      disconnect();
      router.push(`/scorecard?session=${sessionId}`);
    } catch (error) {
      console.error(error);
      const sent = send({ type: 'end_interview', content: '' });
      if (!sent) {
        showToast('error', 'Could not finalize interview scorecard. Please try again.');
        setIsEnding(false);
      }
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.topbar}>
        <div className={styles.actions}>
          <Timer startTime={startTime} isActive={connectionState === 'connected'} />
        </div>
        <div className={styles.progressContainer}>
          <ProgressBar
            current={currentQuestionIdx}
            total={totalQuestions}
            label="Interview Progress"
          />
        </div>
        <button
          type="button"
          className={styles.endButton}
          onClick={handleEndInterview}
          disabled={isEnding}
        >
          {isEnding ? 'Generating Scorecard...' : 'End Interview'}
        </button>
      </div>

      <div className={styles.main}>
        <div className={styles.chatSection}>
          <ChatWindow
            messages={messages}
            isTyping={isTyping}
            connectionState={connectionState}
            onSend={handleSendMessage}
            disabled={connectionState !== 'connected' || isEnding}
          />
        </div>

        <div className={styles.editorSection}>
          <div className={styles.editorWrapper}>
            <CodeEditor
              value={codeValue}
              onChange={(val) => setCodeValue(val || '')}
              onSubmit={handleCodeSubmit}
              isRunning={isCodeRunning}
              question={currentQuestion}
            />
          </div>
          <div className={styles.outputWrapper}>
            <CodeOutput
              stdout={stdout}
              stderr={stderr}
              exitCode={exitCode}
              isRunning={isCodeRunning}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function InterviewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          Loading interview session...
        </div>
      }
    >
      <InterviewContent />
    </Suspense>
  );
}
