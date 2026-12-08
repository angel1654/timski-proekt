import { useEffect, useRef, useState } from 'react';
import { Client, type IMessage } from '@stomp/stompjs';
import { WS_URL } from '../api/client';

export type StompConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export function useStompSubscription<T>(
  topic: string | null,
  onMessage: (payload: T) => void,
  enabled = true
): StompConnectionStatus {
  const [status, setStatus] = useState<StompConnectionStatus>(
    enabled && topic ? 'connecting' : 'disconnected'
  );
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!enabled || !topic) {
      setStatus('disconnected');
      return;
    }

    setStatus('connecting');

    const client = new Client({
      brokerURL: WS_URL,
      reconnectDelay: 3500,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        setStatus('connected');
        client.subscribe(topic, (frame: IMessage) => {
          try {
            const parsed = JSON.parse(frame.body) as T;
            onMessageRef.current(parsed);
          } catch {
            // ignore malformed frames
          }
        });
      },
      onDisconnect: () => {
        setStatus('disconnected');
      },
      onWebSocketClose: () => {
        setStatus('disconnected');
      },
      onStompError: () => {
        setStatus('error');
      },
      onWebSocketError: () => {
        setStatus('error');
      },
    });

    client.activate();

    return () => {
      void client.deactivate();
    };
  }, [topic, enabled]);

  return status;
}
