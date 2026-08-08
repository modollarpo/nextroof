'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { TOKEN_KEY } from '@/stores/auth.store';

export function useSocket(namespace = '/') {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
    if (!token) return;

    const socket = io(`${process.env.NEXT_PUBLIC_API_URL}${namespace}`, {
      auth: { token },
      transports: ['websocket'],
    });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socketRef.current = socket;

    return () => { socket.disconnect(); };
  }, [namespace]);

  return { socket: socketRef.current, connected };
}
