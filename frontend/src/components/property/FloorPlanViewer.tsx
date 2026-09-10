'use client';

import { useState, useRef, useCallback } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';

interface FloorPlan {
  url: string;
  title?: string;
}

interface FloorPlanViewerProps {
  floorPlans: FloorPlan[];
  initialIndex?: number;
  onClose: () => void;
}

export function FloorPlanViewer({ floorPlans, initialIndex = 0, onClose }: FloorPlanViewerProps) {
  const [idx, setIdx] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, px: 0, py: 0 });
  const imgRef = useRef<HTMLImageElement>(null);

  const fp = floorPlans[idx];

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPos({ x: 0, y: 0 });
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(z => Math.max(0.5, Math.min(5, z * delta)));
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  }, [zoom, pos]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setPos({ x: dragStart.current.px + dx, y: dragStart.current.py + dy });
  }, [dragging]);

  const handleMouseUp = useCallback(() => setDragging(false), []);

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/70 to-transparent p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            {fp.title && <p className="text-white font-semibold text-sm">{fp.title}</p>}
            <p className="text-white/50 text-xs">{idx + 1} of {floorPlans.length}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setZoom(z => Math.min(5, z * 1.3))}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
              aria-label="Zoom in">
              <ZoomIn className="w-4 h-4" />
            </button>
            <button onClick={() => setZoom(z => Math.max(0.5, z / 1.3))}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
              aria-label="Zoom out">
              <ZoomOut className="w-4 h-4" />
            </button>
            <button onClick={resetTransform}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
              aria-label="Reset zoom">
              <RotateCcw className="w-4 h-4" />
            </button>
            <a href={fp.url} download className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
              aria-label="Download">
              <Download className="w-4 h-4" />
            </a>
            <button onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors ml-2"
              aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Image container */}
      <div className="w-full h-full flex items-center justify-center overflow-hidden select-none pt-14 pb-4"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'default' }}>
        <img
          ref={imgRef}
          src={fp.url}
          alt={fp.title ?? `Floor plan ${idx + 1}`}
          className="max-w-[90vw] max-h-[80vh] object-contain transition-transform duration-150"
          style={{
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          draggable={false}
        />
      </div>

      {/* Nav arrows */}
      {floorPlans.length > 1 && (
        <>
          <button onClick={() => { setIdx(i => (i > 0 ? i - 1 : floorPlans.length - 1)); resetTransform(); }}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white shadow-lg flex items-center justify-center text-txt-secondary transition-colors z-10">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button onClick={() => { setIdx(i => (i < floorPlans.length - 1 ? i + 1 : 0)); resetTransform(); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white shadow-lg flex items-center justify-center text-txt-secondary transition-colors z-10">
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Zoom indicator */}
      {zoom !== 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs font-medium rounded-full px-3 py-1 z-10">
          {Math.round(zoom * 100)}%
        </div>
      )}
    </div>
  );
}
