import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { previewNote } from '../audio/audioEngine';
import { PIANO_ROLL_NOTES, STEPS, type MelodicTrackId } from '../types';

type PianoRollModalProps = {
    trackId: MelodicTrackId;
    trackLabel: string;
    notes: string[][];
    currentStep: number;
    onChange: (nextNotes: string[][]) => void;
    onClose: () => void;
};

const isSharp = (note: string) => note.includes('#');

export function PianoRollModal({
    trackId,
    trackLabel,
    notes,
    currentStep,
    onChange,
    onClose,
}: PianoRollModalProps) {
    const rows = PIANO_ROLL_NOTES[trackId];
    const [isDrawing, setIsDrawing] = useState(false);
    const drawModeRef = useRef<'add' | 'remove'>('add');

    const toggleCell = (stepIdx: number, note: string, mode?: 'add' | 'remove') => {
        const currentNotes = notes[stepIdx] ?? [];
        const hasNote = currentNotes.includes(note);
        const action = mode ?? (hasNote ? 'remove' : 'add');

        if (action === 'add' && hasNote) return;
        if (action === 'remove' && !hasNote) return;

        const next = notes.map((stepNotes, idx) => {
            if (idx !== stepIdx) return stepNotes;
            if (action === 'add') {
                return trackId === 'bass' ? [note] : [...stepNotes, note];
            }
            return stepNotes.filter((n) => n !== note);
        });

        onChange(next);
        if (action === 'add') {
            previewNote(trackId, note);
        }
    };

    const handleCellPointerDown = (stepIdx: number, note: string) => {
        const currentNotes = notes[stepIdx] ?? [];
        const nextMode = currentNotes.includes(note) ? 'remove' : 'add';
        drawModeRef.current = nextMode;
        setIsDrawing(true);
        toggleCell(stepIdx, note, nextMode);
    };

    const handleCellPointerEnter = (stepIdx: number, note: string) => {
        if (!isDrawing) return;
        toggleCell(stepIdx, note, drawModeRef.current);
    };

    const handleClearAll = () => {
        onChange(Array.from({ length: STEPS }, () => []));
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2 sm:p-4"
            onPointerUp={() => setIsDrawing(false)}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}>
            <div className="w-full max-w-4xl bg-[#2a2a2a] border border-[#3f3f3f] rounded-2xl shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3 bg-[#242424] border-b border-[#3a3a3a]">
                    <div className="flex items-center gap-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#9cd81d] shadow-[0_0_8px_#9cd81d]" />
                        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-100">
                            Piano Roll — {trackLabel}
                        </h2>
                        <span className="text-[11px] text-zinc-400">
                            {trackId === 'bass' ? 'Mono (1 note/step)' : 'Poly (chords supported)'}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleClearAll}
                            className="px-2.5 py-1 text-xs rounded bg-[#343434] hover:bg-[#424242] text-zinc-200 transition cursor-pointer">
                            Clear Notes
                        </button>
                        <button
                            onClick={onClose}
                            className="p-1 rounded hover:bg-[#3a3a3a] text-zinc-400 hover:text-white transition cursor-pointer"
                            title="Close Piano Roll">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="p-4 overflow-x-auto select-none">
                    <div className="min-w-[680px]">
                        {/* Step header */}
                        <div className="flex items-center mb-1">
                            <div className="w-16 shrink-0" />
                            <div className="flex-1 grid grid-cols-16 gap-0.5">
                                {Array.from({ length: STEPS }).map((_, i) => (
                                    <div
                                        key={i}
                                        className={[
                                            'text-center text-[10px] font-mono py-0.5 rounded-t',
                                            currentStep === i
                                                ? 'bg-[#9cd81d]/20 text-[#9cd81d] font-bold'
                                                : 'text-zinc-500',
                                        ].join(' ')}>
                                        {i + 1}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Rows */}
                        <div className="border border-[#3a3a3a] rounded overflow-hidden">
                            {rows.map((note) => {
                                const sharp = isSharp(note);
                                return (
                                    <div key={note} className="flex items-center border-b border-[#333] last:border-b-0">
                                        <button
                                            onClick={() => previewNote(trackId, note)}
                                            className={[
                                                'w-16 h-6 shrink-0 px-2 flex items-center justify-end text-[10px] font-mono border-r border-[#3a3a3a] cursor-pointer transition',
                                                sharp
                                                    ? 'bg-[#1f1f1f] text-zinc-400 hover:bg-[#333]'
                                                    : 'bg-[#e4e4e7] text-[#1f1f1f] hover:bg-white font-semibold',
                                            ].join(' ')}>
                                            {note}
                                        </button>
                                        <div className="flex-1 grid grid-cols-16 gap-0.5 bg-[#202020] p-0.5">
                                            {Array.from({ length: STEPS }).map((_, stepIdx) => {
                                                const active = (notes[stepIdx] ?? []).includes(note);
                                                const isAltBeat = Math.floor(stepIdx / 4) % 2 === 1;
                                                const isCurrent = currentStep === stepIdx;
                                                return (
                                                    <button
                                                        key={stepIdx}
                                                        onPointerDown={() => handleCellPointerDown(stepIdx, note)}
                                                        onPointerEnter={() => handleCellPointerEnter(stepIdx, note)}
                                                        className={[
                                                            'h-5 rounded-[2px] cursor-pointer transition-colors',
                                                            active
                                                                ? 'bg-[#9cd81d] shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]'
                                                                : sharp
                                                                  ? isAltBeat
                                                                      ? 'bg-[#2a2a2a] hover:bg-[#383838]'
                                                                      : 'bg-[#252525] hover:bg-[#353535]'
                                                                  : isAltBeat
                                                                    ? 'bg-[#333333] hover:bg-[#404040]'
                                                                    : 'bg-[#2d2d2d] hover:bg-[#3b3b3b]',
                                                            isCurrent && !active ? 'ring-1 ring-[#9cd81d]/50' : '',
                                                        ].join(' ')}
                                                    />
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
