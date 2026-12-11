'use client';

import styles from './ChatBubble.module.css';
import type { Message } from '@/types';

interface Props {
  message: Message;
}

export function ChatBubble({ message }: Props) {
  const isUser = message.role === 'user';

  return (
    <div className={`${styles.row} ${isUser ? styles.userRow : styles.assistantRow}`}>
      <div className={`${styles.avatar} ${isUser ? styles.userAvatar : styles.assistantAvatar}`}>
        {isUser ? 'You' : 'AI'}
      </div>
      <div className={`${styles.bubble} ${isUser ? styles.userBubble : styles.assistantBubble}`}>
        <div className={styles.sender}>{isUser ? 'You' : 'Alex (Interviewer)'}</div>
        <div className={styles.content}>{message.content}</div>
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className={`${styles.row} ${styles.assistantRow}`}>
      <div className={`${styles.avatar} ${styles.assistantAvatar}`}>AI</div>
      <div className={`${styles.bubble} ${styles.assistantBubble}`}>
        <div className={styles.sender}>Alex is thinking...</div>
        <div className={styles.dots}>
          <span />
          <span />
          <span />
        </div>
      </div>
    </div>
  );
}
