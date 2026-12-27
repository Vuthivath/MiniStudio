import { useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import {
    INSTRUMENT_OPTIONS,
    setMasterFilter,
    setMasterReverb,
    setTrackInstrument,
    setTrackVolume,
    startAudio,
    triggerTrack,
    type InstrumentPresetMap,
    type TrackId,
} from './audio/audioEngine';

const STEPS = 16;

type GridState = Record<TrackId, boolean[]>;

type Track = {
    id: TrackId;
    label: string;
    color: string;
};

const TRACKS: Track[] = [
    { id: 'kick', label: 'Kick', color: 'bg-[#9cd81d]' },
    { id: 'snare', label: 'Snare', color: 'bg-[#9cd81d]' },
    { id: 'clap', label: 'Clap', color: 'bg-[#9cd81d]' },
    { id: 'hihat', label: 'Hi-Hat', color: 'bg-[#9cd81d]' },
    { id: 'openhat', label: 'Open Hat', color: 'bg-[#9cd81d]' },
    { id: 'bass', label: 'Bass', color: 'bg-[#9cd81d]' },
    { id: 'synth', label: 'Synth', color: 'bg-[#9cd81d]' },
    { id: 'keys', label: 'Keys', color: 'bg-[#9cd81d]' },
];

const createEmptyGrid = (): GridState => ({
    kick: Array(STEPS).fill(false),
    snare: Array(STEPS).fill(false),
    clap: Array(STEPS).fill(false),
    hihat: Array(STEPS).fill(false),
    openhat: Array(STEPS).fill(false),
    bass: Array(STEPS).fill(false),
    synth: Array(STEPS).fill(false),
    keys: Array(STEPS).fill(false),
});

const createBoolRecord = (): Record<TrackId, boolean> => ({
    kick: false,
    snare: false,
    clap: false,
    hihat: false,
    openhat: false,
    bass: false,
    synth: false,
    keys: false,
});

const pat = (str: string) => str.split('').map((c) => c === '1');

const PRESETS: Record<string, {bpm: number; grid: GridState}> = {
    House: {
        bpm: 124,
        grid: {
            kick: pat('1000100010001000'),
            snare: pat('0000000000000000'),
            clap: pat('0000100000001000'),
            hihat: pat('0010001000100010'),
            openhat: pat('0010000000100000'),
            bass: pat('1000001000100000'),
            synth: pat('0000000010000010'),
            keys: pat('1000000000000000'),
        },
    },
    'Hip-Hop': {
        bpm: 92,
        grid: {
            kick: pat('1000000010100000'),
            snare: pat('0000100000001000'),
            clap: pat('0000100000001000'),
            hihat: pat('1010101010101011'),
            openhat: pat('0000000000000010'),
            bass: pat('1000001000100000'),
            synth: pat('0000000000000000'),
            keys: pat('1000000000001000'),
        },
    },
};

const isMelodicTrack = (id: TrackId): id is keyof InstrumentPresetMap =>
    id === 'bass' || id === 'synth' || id === 'keys';

type TransportBarProps = {
    bpm: number;
    swing: number;
    isPlaying: boolean;
    activePattern: number;
    onSelectPattern: (index: number) => void;
    onBpmChange: (bpm: number) => void;
    onSwingChange: (swing: number) => void;
    onTogglePlay: () => void;
    onClear: () => void;
    onRandomize: () => void;
    onLoadPreset: (name: string) => void;
};

function TransportBar({
    bpm,
    swing,
    isPlaying,
    activePattern,
    onSelectPattern,
    onBpmChange,
    onSwingChange,
    onTogglePlay,
    onClear,
    onRandomize,
    onLoadPreset,
}: TransportBarProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[#3a3a3a]">
            <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold tracking-tight">MiniStudio</h1>
                <div className="flex items-center gap-1.5">
                    {Object.keys(PRESETS).map((name) => (
                        <button
                            key={name}
                            onClick={() => onLoadPreset(name)}
                            className="px-2.5 py-1 text-xs rounded-md bg-[#343434] hover:bg-[#404040] text-zinc-300 transition cursor-pointer">
                            {name}
                        </button>
                    ))}
                    <button
                        onClick={onRandomize}
                        className="px-2.5 py-1 text-xs rounded-md bg-[#343434] hover:bg-[#404040] text-zinc-300 transition cursor-pointer">
                        Random
                    </button>
                </div>
                <div className="flex items-center gap-1 bg-[#242424] p-1 rounded-md border border-[#3a3a3a]">
                    {[0, 1, 2, 3].map((idx) => (
                        <button
                            key={idx}
                            onClick={() => onSelectPattern(idx)}
                            className={[
                                'px-2 py-0.5 text-xs font-mono rounded transition cursor-pointer',
                                activePattern === idx
                                    ? 'bg-[#9cd81d] text-[#242424] font-bold'
                                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#343434]',
                            ].join(' ')}>
                            P{idx + 1}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-zinc-400">
                    <span>
                        BPM: <strong className="text-zinc-100">{bpm}</strong>
                    </span>
                    <input
                        type="range"
                        min={60}
                        max={180}
                        value={bpm}
                        onChange={(event) => onBpmChange(Number(event.target.value))}
                        className="w-24"
                    />
                </label>

                <label className="flex items-center gap-2 text-sm text-zinc-400">
                    <span>
                        Swing: <strong className="text-zinc-100">{Math.round(swing * 100)}%</strong>
                    </span>
                    <input
                        type="range"
                        min={0}
                        max={0.8}
                        step={0.05}
                        value={swing}
                        onChange={(event) => onSwingChange(Number(event.target.value))}
                        className="w-20"
                    />
                </label>

                <button
                    onClick={onTogglePlay}
                    className="px-4 py-1.5 rounded-lg bg-[#9cd81d] hover:bg-[#b3ed32] text-[#242424] font-semibold transition cursor-pointer">
                    {isPlaying ? 'Stop' : 'Play'}
                </button>

                <button
                    onClick={onClear}
                    className="px-4 py-1.5 rounded-lg bg-[#343434] hover:bg-[#404040] text-zinc-200 font-medium transition cursor-pointer">
                    Clear
                </button>
            </div>
        </div>
    );
}

type StepGridProps = {
    grid: GridState;
    muted: Record<TrackId, boolean>;
    solo: Record<TrackId, boolean>;
    volumes: Record<TrackId, number>;
    instruments: InstrumentPresetMap;
    currentStep: number;
    onStepPointerDown: (trackId: TrackId, stepIndex: number) => void;
    onStepPointerEnter: (trackId: TrackId, stepIndex: number) => void;
    onToggleMute: (trackId: TrackId) => void;
    onToggleSolo: (trackId: TrackId) => void;
    onVolumeChange: (trackId: TrackId, value: number) => void;
    onInstrumentChange: <K extends keyof InstrumentPresetMap>(trackId: K, preset: InstrumentPresetMap[K]) => void;
};

function StepGrid({
    grid,
    muted,
    solo,
    volumes,
    instruments,
    currentStep,
    onStepPointerDown,
    onStepPointerEnter,
    onToggleMute,
    onToggleSolo,
    onVolumeChange,
    onInstrumentChange,
}: StepGridProps) {
    return (
        <div className="overflow-x-auto pb-2">
            <div className="flex items-center gap-3 min-w-max px-1.5 mb-2">
                <div className="w-48 shrink-0" />
                <div className="flex gap-1.5">
                    {Array.from({length: STEPS}).map((_, i) => (
                        <div
                            key={i}
                            className={[
                                'w-9 flex flex-col items-center gap-1',
                                i > 0 && i % 4 === 0 ? 'ml-2' : '',
                            ].join(' ')}>
                            <span className="text-[10px] font-mono text-zinc-500">{i + 1}</span>
                            <div
                                className={[
                                    'w-2 h-2 rounded-full transition-all duration-75',
                                    currentStep === i
                                        ? 'bg-[#9cd81d] shadow-[0_0_8px_#9cd81d] scale-125'
                                        : 'bg-[#343434]',
                                ].join(' ')}
                            />
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-2.5">
                {TRACKS.map((track) => (
                    <div
                        key={track.id}
                        className="flex items-center gap-3 min-w-max bg-[#242424]/80 p-1.5 rounded-lg border border-[#3a3a3a]/80">
                        <div className="w-48 flex flex-col gap-1.5 pl-2.5 pr-2 py-1.5 bg-[#2d2d2d] rounded border border-[#3a3a3a] relative overflow-hidden shrink-0">
                            <span className={`absolute left-0 top-0 bottom-0 w-1 ${track.color}`} />
                            <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold tracking-wide uppercase text-zinc-200 pl-1">
                                    {track.label}
                                </span>
                                <div className="flex items-center gap-1">
                                    {isMelodicTrack(track.id) &&
                                        (() => {
                                            const melodicId = track.id;
                                            return (
                                                <select
                                                    value={instruments[melodicId]}
                                                    onChange={(e) =>
                                                        onInstrumentChange(
                                                            melodicId,
                                                            e.target.value as InstrumentPresetMap[typeof melodicId],
                                                        )
                                                    }
                                                    className="text-[10px] bg-[#343434] text-zinc-200 border border-[#474747] rounded px-1 py-0.5 cursor-pointer focus:outline-none hover:bg-[#404040]">
                                                    {INSTRUMENT_OPTIONS[melodicId].map((opt) => (
                                                        <option key={opt.id} value={opt.id}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            );
                                        })()}
                                    <button
                                        onClick={() => onToggleSolo(track.id)}
                                        className={[
                                            'text-[10px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer',
                                            solo[track.id]
                                                ? 'bg-[#9cd81d] text-[#242424]'
                                                : 'bg-[#343434] text-zinc-400 hover:text-white hover:bg-[#404040]',
                                        ].join(' ')}>
                                        S
                                    </button>
                                    <button
                                        onClick={() => onToggleMute(track.id)}
                                        className={[
                                            'text-[10px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer',
                                            muted[track.id]
                                                ? 'bg-red-500 text-white'
                                                : 'bg-[#343434] text-zinc-400 hover:text-white hover:bg-[#404040]',
                                        ].join(' ')}>
                                        M
                                    </button>
                                </div>
                            </div>
                            <input
                                type="range"
                                min={-40}
                                max={6}
                                step={1}
                                value={volumes[track.id]}
                                onChange={(event) => onVolumeChange(track.id, Number(event.target.value))}
                                className="volume-slider w-full"
                                title={`Volume: ${volumes[track.id]} dB`}
                            />
                        </div>

                        <div className="flex gap-1.5">
                            {grid[track.id].map((isActive, stepIdx) => {
                                const isCurrent = currentStep === stepIdx;
                                const isBeatGroupAlt = Math.floor(stepIdx / 4) % 2 === 1;
                                const isBeatDivider = stepIdx > 0 && stepIdx % 4 === 0;

                                return (
                                    <button
                                        key={stepIdx}
                                        onPointerDown={() => onStepPointerDown(track.id, stepIdx)}
                                        onPointerEnter={() => onStepPointerEnter(track.id, stepIdx)}
                                        className={[
                                            'w-9 h-12 rounded-md transition-all duration-75 cursor-pointer border active:scale-95',
                                            isBeatDivider ? 'ml-2' : '',
                                            isActive
                                                ? `${track.color} border-white/40 shadow-inner brightness-110`
                                                : isBeatGroupAlt
                                                  ? 'bg-[#343434]/90 hover:bg-[#404040] border-[#474747]/70'
                                                  : 'bg-[#2d2d2d] hover:bg-[#343434] border-[#3a3a3a]',
                                            isCurrent ? 'brightness-125 ring-1 ring-white/80' : '',
                                        ].join(' ')}
                                    />
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

type MasterEffectsProps = {
    reverb: number;
    filterFreq: number;
    activePattern: number;
    patternCount: number;
    onReverbChange: (value: number) => void;
    onFilterChange: (value: number) => void;
    onCopyToNext: () => void;
};

function MasterEffects({
    reverb,
    filterFreq,
    activePattern,
    patternCount,
    onReverbChange,
    onFilterChange,
    onCopyToNext,
}: MasterEffectsProps) {
    const filterLabel =
        filterFreq >= 1000 ? `${(filterFreq / 1000).toFixed(1)}kHz` : `${filterFreq}Hz`;
    const nextPatternIndex = (activePattern + 1) % patternCount;

    return (
        <div className="mt-4 pt-4 border-t border-[#3a3a3a] flex flex-wrap items-center justify-between gap-4 text-sm text-zinc-400">
            <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2">
                    <span>
                        Reverb: <strong className="text-zinc-100">{Math.round(reverb * 100)}%</strong>
                    </span>
                    <input
                        type="range"
                        min={0}
                        max={0.8}
                        step={0.02}
                        value={reverb}
                        onChange={(event) => onReverbChange(Number(event.target.value))}
                        className="w-24"
                    />
                </label>

                <label className="flex items-center gap-2">
                    <span>
                        Filter: <strong className="text-zinc-100">{filterLabel}</strong>
                    </span>
                    <input
                        type="range"
                        min={200}
                        max={20000}
                        step={100}
                        value={filterFreq}
                        onChange={(event) => onFilterChange(Number(event.target.value))}
                        className="w-28"
                    />
                </label>
            </div>

            <button
                onClick={onCopyToNext}
                className="px-3 py-1 text-xs rounded-md bg-[#343434] hover:bg-[#404040] text-zinc-200 transition cursor-pointer">
                Copy P{activePattern + 1} → P{nextPatternIndex + 1}
            </button>
        </div>
    );
}

export default function App() {
    const [patterns, setPatterns] = useState<GridState[]>(() => [
        PRESETS.House.grid,
        PRESETS['Hip-Hop'].grid,
        createEmptyGrid(),
        createEmptyGrid(),
    ]);
    const [activePattern, setActivePattern] = useState(0);
    const grid = patterns[activePattern];
    const setGrid = (updater: GridState | ((prev: GridState) => GridState)) => {
        setPatterns((prevPatterns) =>
            prevPatterns.map((pattern, idx) => {
                if (idx !== activePattern) return pattern;
                return typeof updater === 'function' ? updater(pattern) : updater;
            }),
        );
    };
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentStep, setCurrentStep] = useState(-1);
    const [bpm, setBpm] = useState(PRESETS.House.bpm);
    const [swing, setSwing] = useState(0);
    const [muted, setMuted] = useState<Record<TrackId, boolean>>(createBoolRecord);
    const [solo, setSolo] = useState<Record<TrackId, boolean>>(createBoolRecord);
    const [instruments, setInstruments] = useState<InstrumentPresetMap>({
        bass: 'saw',
        synth: 'lead',
        keys: 'fm',
    });
    const [volumes, setVolumes] = useState<Record<TrackId, number>>({
        kick: 0,
        snare: 0,
        clap: -4,
        hihat: -12,
        openhat: -12,
        bass: -6,
        synth: -8,
        keys: -8,
    });

    const isDrawingRef = useRef(false);
    const drawValueRef = useRef(true);

    const gridRef = useRef(grid);
    const mutedRef = useRef(muted);
    const soloRef = useRef(solo);

    const [reverb, setReverb] = useState(0);
    const [filterFreq, setFilterFreq] = useState(20000);

    useEffect(() => {
        setMasterReverb(reverb);
    }, [reverb]);

    useEffect(() => {
        setMasterFilter(filterFreq);
    }, [filterFreq]);
    useEffect(() => {
        gridRef.current = grid;
    }, [grid]);

    useEffect(() => {
        mutedRef.current = muted;
    }, [muted]);

    useEffect(() => {
        soloRef.current = solo;
    }, [solo]);

    useEffect(() => {
        Tone.getTransport().bpm.value = bpm;
    }, [bpm]);

    useEffect(() => {
        Tone.getTransport().swing = swing;
        Tone.getTransport().swingSubdivision = '16n';
    }, [swing]);

    useEffect(() => {
        const stopDrawing = () => {
            isDrawingRef.current = false;
        };
        window.addEventListener('pointerup', stopDrawing);
        return () => window.removeEventListener('pointerup', stopDrawing);
    }, []);

    useEffect(() => {
        const seq = new Tone.Sequence(
            (time, step) => {
                const hasSolo = Object.values(soloRef.current).some(Boolean);

                TRACKS.forEach(({id}) => {
                    const isAudible = hasSolo ? soloRef.current[id] : !mutedRef.current[id];
                    if (gridRef.current[id][step] && isAudible) {
                        triggerTrack(id, time);
                    }
                });

                Tone.getDraw().schedule(() => {
                    setCurrentStep(step);
                }, time);
            },
            Array.from({length: STEPS}, (_, i) => i),
            '16n',
        );

        seq.start(0);

        return () => {
            seq.dispose();
            Tone.getTransport().stop();
        };
    }, []);

    const handleTogglePlay = async () => {
        await startAudio();

        if (isPlaying) {
            Tone.getTransport().stop();
            Tone.getTransport().position = 0;
            setIsPlaying(false);
            setCurrentStep(-1);
        } else {
            Tone.getTransport().start();
            setIsPlaying(true);
        }
    };
    const handleCopyToNext = () => {
        const nextIdx = (activePattern + 1) % patterns.length;
        setPatterns((prev) =>
            prev.map((pat, idx) =>
                idx === nextIdx
                    ? (Object.fromEntries(Object.entries(grid).map(([k, v]) => [k, [...v]])) as GridState)
                    : pat,
            ),
        );
        setActivePattern(nextIdx);
    };

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.code === 'Space' && event.target === document.body) {
                event.preventDefault();
                handleTogglePlay();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    });

    const handleStepPointerDown = (trackId: TrackId, stepIndex: number) => {
        const nextValue = !grid[trackId][stepIndex];
        isDrawingRef.current = true;
        drawValueRef.current = nextValue;

        setGrid((prev) => ({
            ...prev,
            [trackId]: prev[trackId].map((active, i) => (i === stepIndex ? nextValue : active)),
        }));
    };

    const handleStepPointerEnter = (trackId: TrackId, stepIndex: number) => {
        if (!isDrawingRef.current) return;

        setGrid((prev) => ({
            ...prev,
            [trackId]: prev[trackId].map((active, i) => (i === stepIndex ? drawValueRef.current : active)),
        }));
    };

    const handleLoadPreset = (name: string) => {
        const preset = PRESETS[name];
        if (!preset) return;
        setBpm(preset.bpm);
        setGrid(preset.grid);
    };

    const handleRandomize = () => {
        const density: Record<TrackId, number> = {
            kick: 0.3,
            snare: 0.2,
            clap: 0.15,
            hihat: 0.55,
            openhat: 0.12,
            bass: 0.25,
            synth: 0.15,
            keys: 0.12,
        };

        const nextGrid = createEmptyGrid();
        TRACKS.forEach(({id}) => {
            nextGrid[id] = Array.from({length: STEPS}, () => Math.random() < density[id]);
        });
        setGrid(nextGrid);
    };

    const toggleMute = (trackId: TrackId) => {
        setMuted((prev) => ({...prev, [trackId]: !prev[trackId]}));
    };

    const toggleSolo = (trackId: TrackId) => {
        setSolo((prev) => ({...prev, [trackId]: !prev[trackId]}));
    };

    const handleVolumeChange = (trackId: TrackId, value: number) => {
        setVolumes((prev) => ({...prev, [trackId]: value}));
        setTrackVolume(trackId, value);
    };

    const handleInstrumentChange = <K extends keyof InstrumentPresetMap>(
        trackId: K,
        preset: InstrumentPresetMap[K],
    ) => {
        setInstruments((prev) => ({...prev, [trackId]: preset}));
        setTrackInstrument(trackId, preset);
    };

    return (
        <div className="min-h-screen bg-[#242424] text-zinc-100 p-8 flex flex-col items-center justify-center">
            <div className="w-fit max-w-full bg-[#2d2d2d] border border-[#3a3a3a] rounded-2xl p-6 shadow-2xl">
                <TransportBar
                    bpm={bpm}
                    swing={swing}
                    isPlaying={isPlaying}
                    activePattern={activePattern}
                    onSelectPattern={setActivePattern}
                    onBpmChange={setBpm}
                    onSwingChange={setSwing}
                    onTogglePlay={handleTogglePlay}
                    onClear={() => setGrid(createEmptyGrid())}
                    onRandomize={handleRandomize}
                    onLoadPreset={handleLoadPreset}
                />
                <StepGrid
                    grid={grid}
                    muted={muted}
                    solo={solo}
                    volumes={volumes}
                    instruments={instruments}
                    currentStep={currentStep}
                    onStepPointerDown={handleStepPointerDown}
                    onStepPointerEnter={handleStepPointerEnter}
                    onToggleMute={toggleMute}
                    onToggleSolo={toggleSolo}
                    onVolumeChange={handleVolumeChange}
                    onInstrumentChange={handleInstrumentChange}
                />
                <MasterEffects
                    reverb={reverb}
                    filterFreq={filterFreq}
                    activePattern={activePattern}
                    patternCount={patterns.length}
                    onReverbChange={setReverb}
                    onFilterChange={setFilterFreq}
                    onCopyToNext={handleCopyToNext}
                />
            </div>
        </div>
    );
}
