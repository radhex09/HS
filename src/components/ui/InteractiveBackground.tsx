import React, { useEffect, useRef } from 'react';

interface InteractiveBackgroundProps {
  intensity?: 'subtle' | 'strong';
  showLattice?: boolean;
}

export const InteractiveBackground: React.FC<InteractiveBackgroundProps> = ({
  intensity = 'strong',
  showLattice = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: -1000, y: -1000, tx: -1000, ty: -1000, active: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Initialize spotlight near center for first paint
    pointer.current.x = width * 0.55;
    pointer.current.y = height * 0.42;
    pointer.current.tx = width * 0.55;
    pointer.current.ty = height * 0.42;

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onMove = (e: MouseEvent) => {
      pointer.current.tx = e.clientX;
      pointer.current.ty = e.clientY;
      pointer.current.active = true;
    };

    window.addEventListener('resize', onResize, { passive: true });
    if (!isTouch && !reduced) {
      window.addEventListener('mousemove', onMove, { passive: true });
    }

    const spacing = isTouch ? 64 : 48;
    const strength = intensity === 'strong' ? 1 : 0.55;
    let raf = 0;
    let t = 0;

    const draw = () => {
      t += 0.008;
      // Gentle ambient drift when idle or on mobile
      if (!pointer.current.active && !reduced) {
        pointer.current.tx = width * 0.5 + Math.cos(t * 0.7) * width * 0.16;
        pointer.current.ty = height * 0.45 + Math.sin(t * 0.9) * height * 0.12;
      }

      pointer.current.x += (pointer.current.tx - pointer.current.x) * 0.08;
      pointer.current.y += (pointer.current.ty - pointer.current.y) * 0.08;

      ctx.clearRect(0, 0, width, height);

      const px = pointer.current.x;
      const py = pointer.current.y;

      // Primary electric purple-blue spotlight following pointer
      const grad1 = ctx.createRadialGradient(px, py, 10, px, py, 460);
      grad1.addColorStop(0, `rgba(139, 92, 246, ${0.22 * strength})`);
      grad1.addColorStop(0.45, `rgba(59, 130, 246, ${0.11 * strength})`);
      grad1.addColorStop(1, 'rgba(5, 5, 9, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, width, height);

      // Counter ambient sapphire orb
      const ox = width * 0.18 + Math.sin(t * 0.5) * 30;
      const oy = height * 0.8 + Math.cos(t * 0.4) * 20;
      const grad2 = ctx.createRadialGradient(ox, oy, 0, ox, oy, 420);
      grad2.addColorStop(0, `rgba(56, 189, 248, ${0.09 * strength})`);
      grad2.addColorStop(1, 'rgba(5, 5, 9, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, width, height);

      // Magnetic distortion dot lattice
      if (showLattice && !isTouch) {
        const radius = 210;
        const maxPull = 16;

        for (let x = spacing * 0.5; x < width; x += spacing) {
          for (let y = spacing * 0.5; y < height; y += spacing) {
            const dx = px - x;
            const dy = py - y;
            const dist = Math.hypot(dx, dy);

            let drawX = x;
            let drawY = y;
            let alpha = 0.08 * strength;
            let dotSize = 1.1;

            if (dist < radius && dist > 0.001) {
              const factor = 1 - dist / radius;
              const pull = factor * factor * maxPull;
              // Magnetic push/bend wave
              drawX -= (dx / dist) * pull * 0.65;
              drawY -= (dy / dist) * pull * 0.65;
              alpha = (0.08 + factor * 0.58) * strength;
              dotSize = 1.1 + factor * 1.6;
              ctx.fillStyle =
                factor > 0.45
                  ? `rgba(192, 132, 252, ${alpha})`
                  : `rgba(96, 165, 250, ${alpha})`;
            } else {
              ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            }

            ctx.beginPath();
            ctx.arc(drawX, drawY, dotSize, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (!reduced) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
    };
  }, [intensity, showLattice]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
