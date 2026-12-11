'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WsMessage } from '@/types';

type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseWebSocketOptions {
  onMessage: (msg: WsMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (err: Event) => void;
  autoReconnect?: boolean;
  reconnectDelay?: number;
}

interface UseWebSocketReturn {
  connectionState: ConnectionState;
  send: (msg: object) => boolean;
  connect: (url: string) => void;
  disconnect: () => void;
}

export function useWebSocket(options: UseWebSocketOptions): UseWebSocketReturn {
  const {
    onMessage,
    onOpen,
    onClose,
    onError,
    autoReconnect = false,
    reconnectDelay = 3000,
  } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const urlRef = useRef<string>('');
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacksRef = useRef({ onMessage, onOpen, onClose, onError });
  callbacksRef.current = { onMessage, onOpen, onClose, onError };

  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');

  const connect = useCallback(
    (url: string) => {
      urlRef.current = url;
      if (wsRef.current) {
        wsRef.current.close();
      }
      setConnectionState('connecting');
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionState('connected');
        callbacksRef.current.onOpen?.();
      };

      ws.onmessage = (event) => {
        try {
          const msg: WsMessage = JSON.parse(event.data as string);
          callbacksRef.current.onMessage(msg);
        } catch {
          console.error('Failed to parse WebSocket message:', event.data);
        }
      };

      ws.onclose = () => {
        setConnectionState('disconnected');
        callbacksRef.current.onClose?.();
        if (autoReconnect && urlRef.current) {
          reconnectTimer.current = setTimeout(() => {
            connect(urlRef.current);
          }, reconnectDelay);
        }
      };

      ws.onerror = (err) => {
        setConnectionState('error');
        callbacksRef.current.onError?.(err);
      };
    },
    [autoReconnect, reconnectDelay]
  );

  const disconnect = useCallback(() => {
    if (reconnectTimer.current) {
      clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
    }
    urlRef.current = '';
    wsRef.current?.close();
    wsRef.current = null;
    setConnectionState('disconnected');
  }, []);

  const send = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
      return true;
    }
    console.warn('WebSocket not connected. Message dropped:', msg);
    return false;
  }, []);

  useEffect(() => {
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []);

  return { connectionState, send, connect, disconnect };
}
