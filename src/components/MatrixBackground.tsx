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

    const darkPalette = ['#00e862', '#10b981', '#22d3ee', '#a855f7', '#00f59b'];
    const lightPalette = [
      'rgba(4, 120, 87, 0.7)',
      'rgba(5, 150, 105, 0.64)',
      'rgba(16, 185, 129, 0.6)',
      'rgba(8, 145, 178, 0.62)',
      'rgba(79, 70, 229, 0.56)',
    ];

    const drawStep = () => {
      // Balanced trail fade so Matrix streams stay visible without overpowering text
      ctx.fillStyle = isDark ? 'rgba(3, 8, 10, 0.085)' : 'rgba(232, 241, 242, 0.1)';
      ctx.fillRect(0, 0, width, height);

      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;

      for (let i = 0; i < columns; i++) {
        const char = MATRIX_CHARS.charAt(Math.floor(Math.random() * MATRIX_CHARS.length));
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        // Subtle head glyph shimmer in both modes
        if (Math.random() > 0.72) {
          ctx.fillStyle = isDark ? 'rgba(236, 253, 245, 0.9)' : 'rgba(6, 95, 70, 0.76)';
        } else {
          ctx.fillStyle = colColors[i];
        }
        ctx.fillText(char, x, y);

        if (y > height && Math.random() > 0.962) {
          drops[i] = 0;
        }
        drops[i] += 0.68 + (i % 3) * 0.18;
      }
    };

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

      // Paint clean initial backdrop and pre-fill full Matrix streams immediately
      ctx.fillStyle = isDark ? '#03080a' : '#e5f0f1';
      ctx.fillRect(0, 0, width, height);
      for (let s = 0; s < 18; s++) drawStep();
    };

    resize();
    window.addEventListener('resize', resize);

    if (prefersReduced) {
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
