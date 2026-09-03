import { useState, useEffect, useRef, useCallback } from 'react';
import { RefreshCw, Radio, Sparkles, ChevronRight } from 'lucide-react';

export default function RealAndroidStream({
  onSendAdbInput,
  navigationSignal = null,
  onOpenTutorial = null
}) {
  const [streamError, setStreamError] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [touchRipples, setTouchRipples] = useState([]);

  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const dragStartRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    let ws;
    let isMounted = true;

    const connectWebSocket = () => {
      try {
        ws = new WebSocket('ws://localhost:8008/ws/stream');
        ws.binaryType = 'blob';

        ws.onopen = () => {
          if (isMounted) {
            setIsConnected(true);
            setStreamError(false);
          }
        };

        ws.onmessage = async (event) => {
          if (event.data instanceof Blob && canvasRef.current) {
            try {
              const imageBitmap = await createImageBitmap(event.data);
              const canvas = canvasRef.current;
              if (canvas) {
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);
                }
              }
              imageBitmap.close();
            } catch {
              // Frame decoding error ignored
            }
          }
        };

        ws.onclose = () => {
          if (isMounted) {
            setIsConnected(false);
            setTimeout(connectWebSocket, 1500);
          }
        };

        ws.onerror = () => {
          if (isMounted) {
            setIsConnected(false);
          }
        };

        wsRef.current = ws;
      } catch {
        if (isMounted) {
          setIsConnected(false);
          setTimeout(connectWebSocket, 2000);
        }
      }
    };

    connectWebSocket();

    return () => {
      isMounted = false;
      if (ws) ws.close();
    };
  }, []);

  useEffect(() => {
    if (!navigationSignal) return;
    const keycodeMap = {
      home: 3,
      back: 4,
      recents: 187
    };
    const keycode = keycodeMap[navigationSignal.type];
    if (keycode && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'key', keycode }));
    }
  }, [navigationSignal]);

  const removeTouchRipple = (targetId) => {
    setTouchRipples(prev => prev.filter(r => r.id !== targetId));
  };

  const handlePointerDown = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    dragStartRef.current = { x, y, time: Date.now() };

    const ripId = `rip-${Date.now()}`;
    setTouchRipples(prev => [...prev.slice(-2), { id: ripId, x, y }]);
    setTimeout(() => removeTouchRipple(ripId), 350);
  };

  const handlePointerUp = useCallback((e) => {
    if (!dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const endX = e.clientX - rect.left;
    const endY = e.clientY - rect.top;
    const startX = dragStartRef.current.x;
    const startY = dragStartRef.current.y;
    const duration = Math.min(Math.max(Date.now() - dragStartRef.current.time, 100), 1000);
    dragStartRef.current = null;

    const normStartX = Math.round(Math.max(0, Math.min(720, (startX / rect.width) * 720)));
    const normStartY = Math.round(Math.max(0, Math.min(1280, (startY / rect.height) * 1280)));
    const normEndX = Math.round(Math.max(0, Math.min(720, (endX / rect.width) * 720)));
    const normEndY = Math.round(Math.max(0, Math.min(1280, (endY / rect.height) * 1280)));

    const distance = Math.hypot(normEndX - normStartX, normEndY - normStartY);

    if (distance > 20) {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          action: 'swipe',
          x1: normStartX,
          y1: normStartY,
          x2: normEndX,
          y2: normEndY,
          duration
        }));
      }
      if (onSendAdbInput) {
        onSendAdbInput({ action: 'swipe', x1: normStartX, y1: normStartY, x2: normEndX, y2: normEndY, duration });
      }
    } else {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({
          action: 'touch',
          x: normStartX,
          y: normStartY
        }));
      }
      if (onSendAdbInput) {
        onSendAdbInput({ action: 'touch', x: normStartX, y: normStartY });
      }
    }
  }, [onSendAdbInput]);

  return (
    <div className="flex-1 flex flex-col h-full bg-black text-slate-100 relative overflow-hidden select-none font-sans">
      <div className="bg-slate-950/90 border-b border-slate-800/80 px-3 py-1 flex items-center justify-between z-20 text-[10px] font-mono">
        <div className="flex items-center gap-1.5 text-emerald-400">
          <Radio className="w-3 h-3 animate-pulse" />
          <span className="font-bold">
            {isConnected ? 'ANDROID 13 DISPLAY (720x1280 @ 60FPS)' : 'CONNECTING STREAM BRIDGE...'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            if (wsRef.current) wsRef.current.close();
          }}
          className="p-0.5 text-slate-400 hover:text-white rounded transition-colors cursor-pointer flex items-center gap-1"
          title="Reconnect Stream"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Sync</span>
        </button>
      </div>

      <div 
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="flex-1 w-full h-full relative bg-black flex items-center justify-center overflow-hidden cursor-pointer active:cursor-grabbing"
      >
        {touchRipples.map(r => (
          <span
            key={r.id}
            style={{ left: `${r.x}px`, top: `${r.y}px` }}
            className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full bg-indigo-400/40 border-2 border-indigo-300 animate-ping pointer-events-none z-50"
          />
        ))}

        <canvas
          ref={canvasRef}
          width={720}
          height={1280}
          className="w-full h-full object-cover select-none pointer-events-none"
        />

        {(!isConnected || streamError) && (
          <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-7 h-7 animate-pulse" />
            </div>
            <div className="space-y-1 max-w-[280px]">
              <h4 className="text-sm font-bold text-white">Local Emulator Not Connected</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                To interact with Android 13, launch the local container and streaming bridge on your machine.
              </p>
            </div>
            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>Launch Instructions</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="text-[10px] text-slate-500 font-mono">
              Listening on ws://localhost:8008
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
