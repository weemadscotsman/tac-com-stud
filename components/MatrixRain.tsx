

import { useEffect, useRef, useState } from 'react';
import { Message } from '../types';

interface MatrixRainProps {
  messages: Record<string, Message[]>;
  enabled: boolean;
}

export const MatrixRain: React.FC<MatrixRainProps> = ({ messages, enabled }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>(0);
  const lastDrawTimeRef = useRef<number>(0);
  const [wordPool, setWordPool] = useState<string[]>([]);

  // OPTIMIZATION: Debounce/Throttle word pool updates to prevent recalculation on every keystroke
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const allMessages = Object.values(messages).flat() as Message[];
      const recentMessages = allMessages.slice(-50); // Optimization: Sample only recent history
      
      const text = recentMessages.map(m => m.content).join(' ');
      
      const uniqueWords = new Set(
        text.split(/[\s\n\t]+/)
          .map(w => w.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
          .filter(w => w.length > 3 && w.length < 15)
      );
      setWordPool(Array.from(uniqueWords));
    }, 2000); // 2 second delay to bundle rapid updates

    return () => clearTimeout(timeoutId);
  }, [messages]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true }); // Explicit alpha for performance hint
    if (!ctx) return;

    // Clear canvas if disabled
    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;

    // --- HiDPI Scaling ---
    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.scale(dpr, dpr);
    };

    // Initial setup
    handleResize();

    const fontSize = 16;
    const columns = Math.floor(width / fontSize);
    
    const drops: number[] = new Array(columns).fill(1).map(() => Math.random() * -100);
    
    type ActiveWord = { word: string; charIndex: number };
    const columnWords: (ActiveWord | null)[] = new Array(columns).fill(null);

    const katakana = 'アァカサタナハマヤャラワガザダバパイィキシチニヒミリヰギジヂビピウゥクスツヌフムユュルグズブヅプエェケセテネヘメレヱゲゼデベペオォコソトノホモヨョロヲゴゾドボポヴッン';
    const kanji = '日月火水木金土天気雨雪風雷電空海山川林森田畑花草虫犬猫鳥魚人男女子父母兄弟姉妹私彼彼女学校先生学生会社社員仕事金銀銅鉄石土砂岩星太陽月地球宇宙世界平和愛希望夢未来過去現在歴史文化科学技術芸術音楽映画本読書書く話す聞く見る食べる飲む寝る起きる歩く走る泳ぐ飛ぶ遊ぶ働く休む学ぶ教える考える思う感じる泣く笑う怒る喜ぶ悲しむ楽しむ好き嫌い良い悪い大きい小さい高い低い長い短い遠い近い強い弱い重い軽い暗い明るい熱い冷たい寒い暖かい暑い涼しい難しい易しい';
    const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const chars = katakana + kanji + latin;

    // Target FPS for the effect (30FPS is sufficient for matrix rain and saves battery)
    const fps = 30;
    const interval = 1000 / fps;

    const draw = (timestamp: number) => {
      // Throttle frame rate
      const elapsed = timestamp - lastDrawTimeRef.current;
      
      if (elapsed > interval) {
        lastDrawTimeRef.current = timestamp - (elapsed % interval);

        // Clear with fade effect
        ctx.fillStyle = 'rgba(9, 9, 11, 0.08)'; 
        ctx.fillRect(0, 0, width, height);

        ctx.font = `bold ${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';

        for (let i = 0; i < drops.length; i++) {
          const x = i * fontSize;
          const y = drops[i] * fontSize;

          let text = '';
          let isWordChar = false;

          if (columnWords[i]) {
            const active = columnWords[i]!;
            text = active.word[active.charIndex];
            isWordChar = true;
          } else {
            text = chars.charAt(Math.floor(Math.random() * chars.length));
          }

          if (isWordChar) {
            ctx.fillStyle = '#4ade80'; 
            ctx.shadowBlur = 5;
            ctx.shadowColor = 'rgba(74, 222, 128, 0.8)';
          } else {
            const opacity = Math.random() * 0.6 + 0.3; 
            ctx.fillStyle = `rgba(34, 197, 94, ${opacity})`; 
            ctx.shadowBlur = 0;
          }

          ctx.fillText(text, x + fontSize/2, y);
          ctx.shadowBlur = 0;

          if (columnWords[i]) {
            columnWords[i]!.charIndex++;
            if (columnWords[i]!.charIndex >= columnWords[i]!.word.length) {
              columnWords[i] = null;
            }
          }

          if (y > height && Math.random() > 0.985) {
            drops[i] = 0;
            if (wordPool.length > 0 && Math.random() > 0.92) {
              const randomWord = wordPool[Math.floor(Math.random() * wordPool.length)];
              columnWords[i] = { word: randomWord, charIndex: 0 };
            } else {
              columnWords[i] = null;
            }
          }

          drops[i]++;
        }
      }

      animationFrameRef.current = requestAnimationFrame(draw);
    };

    animationFrameRef.current = requestAnimationFrame(draw);

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
      window.removeEventListener('resize', handleResize);
    };
  }, [wordPool, enabled]);

  if (!enabled) return null;

  return (
    <canvas 
      ref={canvasRef} 
      className="fixed inset-0 pointer-events-none z-[0]"
      style={{ background: '#09090b' }} 
    />
  );
};