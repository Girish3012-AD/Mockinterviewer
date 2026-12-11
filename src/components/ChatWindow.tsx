'use client';

import { useEffect, useRef, useState } from 'react';
import { ChatBubble, TypingIndicator } from './ChatBubble';
import styles from './ChatWindow.module.css';
import type { Message } from '@/types';

interface Props {
  messages: Message[];
  isTyping: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'error';
  onSend: (content: string) => void;
  disabled?: boolean;
}

export function ChatWindow({
  messages,
  isTyping,
  connectionState,
  onSend,
  disabled = false,
}: Props) {
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || disabled || isTyping) return;
    onSend(trimmed);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>Live Interview with Alex</div>
        <span className={`${styles.badge} ${styles[connectionState]}`}>
          {connectionState === 'connected'
            ? 'Connected'
            : connectionState === 'connecting'
            ? 'Connecting...'
            : connectionState === 'error'
            ? 'Connection Error'
            : 'Disconnected'}
        </span>
      </div>

      <div className={styles.messages}>
        {messages.length === 0 && !isTyping && (
          <div className={styles.empty}>Connecting to your interviewer...</div>
        )}
        {messages.map((msg, idx) => (
          <ChatBubble key={idx} message={msg} />
        ))}
        {isTyping && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      <form className={styles.inputBar} onSubmit={handleSubmit}>
        <textarea
          className={styles.textarea}
          placeholder={
            disabled
              ? 'Waiting for connection...'
              : 'Type your response... (Enter to send, Shift+Enter for new line)'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || isTyping}
          rows={2}
        />
        <button
          type="submit"
          className="btn btn--primary"
          disabled={disabled || isTyping || !input.trim()}
        >
          Send
        </button>
      </form>
    </div>
  );
}
