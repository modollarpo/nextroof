'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Phone, Loader2 } from 'lucide-react';
import type { Socket } from 'socket.io-client';

export interface CallState {
  id?: string;
  status: 'ringing' | 'incoming' | 'active';
  direction: 'outgoing' | 'incoming';
  callType: 'audio' | 'video';
  peerId: string;
  conversationId?: string;
  offer?: any;
  title?: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function CallOverlay({
  call,
  socket,
  currentUserId,
  onClose,
}: {
  call: CallState;
  socket: Socket | null;
  currentUserId?: string;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<CallState['status']>(call.status);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [remoteActive, setRemoteActive] = useState(false);
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const callRef = useRef(call);
  callRef.current = call;
  const activeRef = useRef(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const cleanup = useCallback(() => {
    pcRef.current?.getSenders()?.forEach(s => s.track?.stop());
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
    setLocalStreamValue(null);
    setRemoteActive(false);
  }, []);

  function setLocalStreamValue(v: MediaStream | null) {
    streamRef.current = v;
  }

  const ensureMedia = useCallback(async (withVideo: boolean): Promise<MediaStream> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: withVideo });
      setLocalStreamValue(stream);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      setMediaError('Microphone or camera access was denied');
      throw new Error('media-denied');
    }
  }, []);

  const createPeer = useCallback((stream: MediaStream) => {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    pc.ontrack = (e) => {
      const [remote] = e.streams;
      setRemoteActive(true);
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;
    };
    pc.onicecandidate = (e) => {
      if (e.candidate && socket && callRef.current) {
        socket.emit('call:ice', { to: callRef.current.peerId, candidate: e.candidate });
      }
    };
    pcRef.current = pc;
    return pc;
  }, [socket]);

  // Outgoing: acquire media + send offer
  useEffect(() => {
    const c = call;
    if (!socket || c.direction !== 'outgoing' || c.status !== 'ringing') return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await ensureMedia(c.callType === 'video');
        if (cancelled) return;
        const pc = createPeer(stream);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('call:offer', {
          to: c.peerId,
          conversationId: c.conversationId,
          callType: c.callType,
          offer: pc.localDescription,
        });
      } catch { /* handled via mediaError state */ }
    })();
    return () => { cancelled = true; };
  }, [call, socket, ensureMedia, createPeer]);

  // Socket listeners for answer / ICE / end / decline
  useEffect(() => {
    if (!socket) return;

    const onAnswered = (payload: any) => {
      if (callRef.current?.direction !== 'outgoing') return;
      pcRef.current?.setRemoteDescription(new RTCSessionDescription(payload.answer)).catch(() => {});
      setStatus('active');
      setRemoteActive(true);
    };

    const onIce = (payload: any) => {
      if (payload.from !== callRef.current?.peerId) return;
      pcRef.current?.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };

    const onEnded = (payload: any) => {
      if (payload.from !== callRef.current?.peerId) return;
      setMediaError(payload.reason === 'declined' ? null : 'Call ended by the other side');
      cleanup();
      onClose();
    };

    const onDeclined = (payload: any) => {
      if (payload.from !== callRef.current?.peerId) return;
      setMediaError('Call declined by the other side');
      cleanup();
      onClose();
    };

    socket.on('call:answered', onAnswered);
    socket.on('call:ice', onIce);
    socket.on('call:ended', onEnded);
    socket.on('call:declined', onDeclined);
    return () => {
      socket.off('call:answered', onAnswered);
      socket.off('call:ice', onIce);
      socket.off('call:ended', onEnded);
      socket.off('call:declined', onDeclined);
    };
  }, [socket, cleanup, onClose]);

  // Call timer
  useEffect(() => {
    if (status !== 'active') return;
    const iv = setInterval(() => setDuration(d => d + 1), 1000);
    return () => clearInterval(iv);
  }, [status]);

  // Track active state for unmount cleanup
  useEffect(() => {
    activeRef.current = status === 'ringing' || status === 'active';
  }, [status]);

  // Stop media + notify peer on unmount
  useEffect(() => {
    return () => {
      if (activeRef.current && socket && callRef.current) {
        socket.emit('call:end', { to: callRef.current.peerId });
      }
      cleanup();
    };
  }, [socket, cleanup]);

  const accept = useCallback(async () => {
    const c = callRef.current;
    if (!c || !socket) return;
    try {
      const stream = await ensureMedia(c.callType === 'video');
      const pc = createPeer(stream);
      await pc.setRemoteDescription(new RTCSessionDescription(c.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('call:answer', { to: c.peerId, answer: pc.localDescription });
      setStatus('active');
    } catch { /* handled via mediaError state */ }
  }, [socket, ensureMedia, createPeer]);

  const decline = useCallback(() => {
    socket?.emit('call:decline', { to: callRef.current?.peerId });
    cleanup();
    onClose();
  }, [socket, cleanup, onClose]);

  const endCall = useCallback(() => {
    socket?.emit('call:end', { to: callRef.current?.peerId });
    cleanup();
    onClose();
  }, [socket, cleanup, onClose]);

  const toggleMic = () => {
    streamRef.current?.getAudioTracks().forEach(t => { t.enabled = micOn ? false : true; });
    setMicOn(m => !m);
  };

  const toggleCam = () => {
    streamRef.current?.getVideoTracks().forEach(t => { t.enabled = camOn ? false : true; });
    setCamOn(m => !m);
  };

  const isVideo = call.callType === 'video';
  const showAvatar = !isVideo || (isVideo && status !== 'active') || (isVideo && !remoteActive);

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/95 flex flex-col items-center justify-center p-6">
      {/* Remote video / avatar */}
      <div className="relative flex-1 w-full max-w-4xl flex items-center justify-center">
        {isVideo ? (
          <video ref={remoteVideoRef} autoPlay playsInline
            className={`w-full max-h-[60vh] rounded-2xl bg-black object-contain ${remoteActive ? '' : 'hidden'}`} />
        ) : null}

        {showAvatar && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-28 h-28 rounded-full bg-gradient-to-br from-teal-500 to-teal-700 flex items-center justify-center animate-pulse">
              <span className="text-white text-3xl font-bold">
                {(call.title ?? '?').charAt(0).toUpperCase()}
              </span>
            </div>
            <p className="text-slate-300 font-medium text-lg">{call.title ?? 'Call'}</p>
            <p className="text-slate-500 text-sm">
              {status === 'incoming'
                ? 'Incoming call…'
                : status === 'ringing'
                  ? 'Ringing…'
                  : formatDuration(duration)}
            </p>
          </div>
        )}
      </div>

      {mediaError && (
        <p className="text-amber-400 text-sm mb-4">{mediaError}</p>
      )}

      {/* Local preview */}
      {isVideo && (
        <div className="absolute top-4 right-4 w-36 aspect-[3/4] rounded-xl overflow-hidden bg-slate-800 border border-slate-700 shadow-lg">
          <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-4 mt-6">
        {status === 'incoming' ? (
          <>
            <button onClick={decline}
              className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-colors">
              <PhoneOff className="w-5 h-5" />
            </button>
            <button onClick={accept}
              className="w-14 h-14 rounded-full bg-green-500 hover:bg-green-600 text-white flex items-center justify-center transition-colors">
              <Phone className="w-5 h-5" />
            </button>
          </>
        ) : (
          <>
            <button onClick={toggleMic}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${micOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-red-500 text-white'}`}>
              {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            {isVideo && (
              <button onClick={toggleCam}
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${camOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-red-500 text-white'}`}>
                {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            )}
            <button onClick={endCall}
              className="w-14 h-14 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-colors">
              <PhoneOff className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {status === 'ringing' && (
        <p className="text-slate-400 text-xs mt-4 flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Waiting for the other side…
        </p>
      )}
    </div>
  );
}
