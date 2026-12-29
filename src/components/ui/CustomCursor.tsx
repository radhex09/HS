import React, { useEffect, useRef, useState } from 'react';

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [label, setLabel] = useState('');
  const [hovering, setHovering] = useState(false);
  const [clicking, setClicking] = useState(false);

  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const target = useRef({ x: -100, y: -100 });
  const current = useRef({ x: -100, y: -100 });
  const dotPos = useRef({ x: -100, y: -100 });
  const visible = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    setEnabled(true);
    document.body.classList.add('hs-cursor-enabled');

    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      target.current.x = e.clientX;
      target.current.y = e.clientY;
      visible.current = true;

      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const labelled = el?.closest('[data-cursor]') as HTMLElement | null;
      const interactive = el?.closest('a, button, [role="button"], input, textarea, select');

      if (labelled) {
        setLabel(labelled.getAttribute('data-cursor') || '');
        setHovering(true);
      } else if (interactive) {
        setLabel('');
        setHovering(true);
      } else {
        setLabel('');
        setHovering(false);
      }
    };

    const onDown = () => setClicking(true);
    const onUp = () => setClicking(false);
    const onLeave = () => {
      visible.current = false;
      if (ringRef.current) ringRef.current.style.opacity = '0';
      if (dotRef.current) dotRef.current.style.opacity = '0';
    };

    const animate = () => {
      current.current.x += (target.current.x - current.current.x) * 0.16;
      current.current.y += (target.current.y - current.current.y) * 0.16;
      dotPos.current.x += (target.current.x - dotPos.current.x) * 0.45;
      dotPos.current.y += (target.current.y - dotPos.current.y) * 0.45;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${current.current.x}px, ${current.current.y}px, 0) translate(-50%, -50%)`;
        ringRef.current.style.opacity = visible.current ? '1' : '0';
      }
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotPos.current.x}px, ${dotPos.current.y}px, 0) translate(-50%, -50%)`;
        dotRef.current.style.opacity = visible.current ? '1' : '0';
      }
      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.body.classList.remove('hs-cursor-enabled');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!enabled) return null;

  const hasLabel = label.length > 0;

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[9999] opacity-0 transition-[width,height,background-color,border-color] duration-200 ease-out flex items-center justify-center rounded-full"
        style={{
          width: hasLabel ? 76 : hovering ? 46 : 28,
          height: hasLabel ? 76 : hovering ? 46 : 28,
          border: hasLabel
            ? '1px solid rgba(196, 181, 253, 0.7)'
            : hovering
            ? '1.5px solid rgba(168, 85, 247, 0.85)'
            : '1px solid rgba(255, 255, 255, 0.35)',
          backgroundColor: hasLabel
            ? 'rgba(124, 58, 237, 0.85)'
            : hovering
            ? 'rgba(139, 92, 246, 0.14)'
            : 'transparent',
          backdropFilter: hasLabel ? 'blur(8px)' : 'none',
          boxShadow: hasLabel
            ? '0 0 28px rgba(139, 92, 246, 0.55)'
            : hovering
            ? '0 0 20px rgba(99, 102, 241, 0.3)'
            : 'none',
          scale: clicking ? '0.86' : '1',
        }}
      >
        {hasLabel && (
          <span className="font-mono text-[10px] font-semibold tracking-[0.2em] text-white uppercase">
            {label}
          </span>
        )}
      </div>
      <div
        ref={dotRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[10000] rounded-full opacity-0 transition-opacity duration-150"
        style={{
          width: hasLabel ? 0 : 6,
          height: hasLabel ? 0 : 6,
          background: 'linear-gradient(135deg, #e9d5ff, #60a5fa)',
          boxShadow: '0 0 12px rgba(168, 85, 247, 0.9)',
        }}
      />
    </>
  );
};
