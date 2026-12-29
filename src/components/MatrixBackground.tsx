import { useEffect, useRef } from 'react';
import { ThemeMode } from '../types';

interface MatrixBackgroundProps {
  theme: ThemeMode;
}

const MATRIX_CHARS = '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンABCDEF0123456789';

export function MatrixBackground({ theme }: MatrixBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isDark = theme === 'dark';
    const fontSize = 15;
    let width = 0;
    let height = 0;
    let columns = 0;
    let drops: number[] = [];
    let colColors: string[] = [];
    let rafId = 0;
    let lastTime = 0;

    const darkPalette = ['#00ff66', '#10b981', '#22d3ee', '#a855f7', '#00ff88'];
    const lightPalette = [
      'rgba(5, 150, 105, 0.36)',
      'rgba(16, 185, 129, 0.3)',
      'rgba(79, 70, 229, 0.28)',
      'rgba(8, 145, 178, 0.3)',
    ];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      columns = Math.max(1, Math.ceil(width / fontSize));
      drops = Array.from({ length: columns }, () => Math.random() * (height / fontSize));
      const palette = isDark ? darkPalette : lightPalette;
      colColors = Array.from(
        { length: columns },
        (_, i) => palette[i % palette.length]
      );

      // Paint clean initial backdrop
      ctx.fillStyle = isDark ? '#03080a' : '#f1f5f9';
      ctx.fillRect(0, 0, width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawStep = () => {
      // Soft trail fade
      ctx.fillStyle = isDark ? 'rgba(3, 8, 10, 0.14)' : 'rgba(241, 245, 249, 0.22)';
      ctx.fillRect(0, 0, width, height);

      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;

      for (let i = 0; i < columns; i++) {
        const char = MATRIX_CHARS.charAt(Math.floor(Math.random() * MATRIX_CHARS.length));
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Subtle bright head glyph in dark mode for authentic Matrix shimmer
        if (isDark && Math.random() > 0.72) {
          ctx.fillStyle = '#d1fae5';
        } else {
          ctx.fillStyle = colColors[i];
        }
        ctx.fillText(char, x, y);

        if (y > height && Math.random() > 0.965) {
          drops[i] = 0;
        }
        drops[i] += 0.65 + (i % 3) * 0.18;
      }
    };

    if (prefersReduced) {
      // Draw a few static frames so the Matrix pattern is visible without motion
      for (let s = 0; s < 14; s++) drawStep();
      return () => window.removeEventListener('resize', resize);
    }

    const animate = (ts: number) => {
      if (ts - lastTime >= 62) {
        drawStep();
        lastTime = ts;
      }
      rafId = window.requestAnimationFrame(animate);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
