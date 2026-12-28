import { useEffect, useRef } from 'react';
import { getMasterAnalyser } from '../audio/audioEngine';

export function HeaderMeter({ isPlaying }: { isPlaying: boolean }) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let rafId = 0;
        const analyser = getMasterAnalyser();

        const draw = () => {
            const values = analyser.getValue();
            const width = canvas.width;
            const height = canvas.height;

            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = '#1e1e1e';
            ctx.fillRect(0, 0, width, height);

            // Subtle center line
            ctx.strokeStyle = 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, height / 2);
            ctx.lineTo(width, height / 2);
            ctx.stroke();

            if (values instanceof Float32Array && values.length > 0) {
                ctx.strokeStyle = '#9cd81d';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                const sliceWidth = width / (values.length - 1);
                for (let i = 0; i < values.length; i++) {
                    const v = values[i];
                    const x = i * sliceWidth;
                    const y = height / 2 - v * (height / 2) * 1.4;
                    if (i === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();
            }

            rafId = requestAnimationFrame(draw);
        };

        if (isPlaying) {
            rafId = requestAnimationFrame(draw);
        } else {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#1e1e1e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = 'rgba(156, 216, 29, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, canvas.height / 2);
            ctx.lineTo(canvas.width, canvas.height / 2);
            ctx.stroke();
        }

        return () => cancelAnimationFrame(rafId);
    }, [isPlaying]);

    return (
        <canvas
            ref={canvasRef}
            width={88}
            height={24}
            className="rounded border border-[#3a3a3a] bg-[#1e1e1e] shrink-0"
            title="Master Output Waveform"
        />
    );
}
