import { useCallback, useEffect, useRef, useState } from 'react';
import { WS_URL } from '../config';

const RECONNECT_DELAY_MS = 3000;

export type BoundingBox = { x: number; y: number; w: number; h: number };
export type Severity = 'none' | 'low' | 'high';

export interface MotionResult {
  boxes: BoundingBox[];
  score: number;
  severity: Severity;
  frameCount: number;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export function useMotionSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout>>();
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [lastResult, setLastResult] = useState<MotionResult | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setStatus('connecting');
    const socket = new WebSocket(WS_URL);

    socket.onopen = () => {
      setStatus('connected');
      socket.send(JSON.stringify({ event: 'config', sensitivity: 500 }));
    };

    socket.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string);
        if (msg.event === 'motion_result' || msg.event === 'no_motion') {
          setLastResult({
            boxes: msg.boxes ?? [],
            score: msg.score ?? 0,
            severity: msg.severity ?? 'none',
            frameCount: msg.frameCount ?? 0,
          });
        }
      } catch {
        // ignore malformed messages
      }
    };

    socket.onerror = () => {
      setStatus('disconnected');
    };

    socket.onclose = () => {
      setStatus('disconnected');
      reconnectRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    wsRef.current = socket;
  }, []);

  const sendFrame = useCallback(
    (frameData: string, width: number, height: number) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        return;
      }
      wsRef.current.send(
        JSON.stringify({ event: 'frame', frameData, width, height, ts: Date.now() }),
      );
    },
    [],
  );

  const updateSensitivity = useCallback((sensitivity: number) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(JSON.stringify({ event: 'config', sensitivity }));
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { status, lastResult, sendFrame, updateSensitivity };
}
