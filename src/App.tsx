import { useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import {
    Download,
    FolderOpen,
    MoreVertical,
    Piano,
    Save,
} from 'lucide-react';
import {
    INSTRUMENT_OPTIONS,
    exportProjectToWav,
    setDrumStyle,
    setMasterDelay,
    setMasterDrive,
    setMasterFilter,
    setMasterReverb,
    setTrackInstrument,
    setTrackPan,
    setTrackPitch,
    setTrackVolume,
    startAudio,
    triggerTrack,
} from './audio/audioEngine';
import { HeaderMeter } from './components/HeaderMeter';
import { PianoRollModal } from './components/PianoRollModal';
import {
    DRUM_STYLE_OPTIONS,
    PATTERN_COUNT,
    SONG_CHAIN_LENGTH,
    STEPS,
    isMelodicTrack,
    type DrumStyle,
    type DrumTrackId,
    type GridState,
    type InstrumentPresetMap,
    type LengthGrid,
    type MelodicTrackId,
    type PatternData,
    type PianoRollState,
    type ProjectData,
    type TrackId,
    type VelocityGrid,
} from './types';

const STORAGE_KEY = 'ministudio_project_v2';

type Track = {
    id: TrackId;
    label: string;
    color: string;
};

const TRACKS: Track[] = [
    { id: 'kick', label: 'Kick', color: 'bg-[#9cd81d]' },
    { id: 'snare', label: 'Snare', color: 'bg-[#f59e0b]' },
    { id: 'clap', label: 'Clap', color: 'bg-[#f43f5e]' },
    { id: 'hihat', label: 'Hi-Hat', color: 'bg-[#06b6d4]' },
    { id: 'openhat', label: 'Open Hat', color: 'bg-[#14b8a6]' },
    { id: 'bass', label: 'Bass', color: 'bg-[#a855f7]' },
    { id: 'synth', label: 'Synth', color: 'bg-[#22c55e]' },
    { id: 'keys', label: 'Keys', color: 'bg-[#3b82f6]' },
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

const createDefaultVelocities = (): VelocityGrid => ({
    kick: Array(STEPS).fill(0.85),
    snare: Array(STEPS).fill(0.8),
    clap: Array(STEPS).fill(0.8),
    hihat: Array(STEPS).fill(0.7),
    openhat: Array(STEPS).fill(0.7),
    bass: Array(STEPS).fill(0.85),
    synth: Array(STEPS).fill(0.75),
    keys: Array(STEPS).fill(0.75),
});

const createDefaultLengths = (): LengthGrid => ({
    kick: Array(STEPS).fill(1),
    snare: Array(STEPS).fill(1),
    clap: Array(STEPS).fill(1),
    hihat: Array(STEPS).fill(1),
    openhat: Array(STEPS).fill(1),
    bass: Array(STEPS).fill(1),
    synth: Array(STEPS).fill(1),
    keys: Array(STEPS).fill(1),
});

const createEmptyPianoRoll = (): PianoRollState => ({
    bass: Array.from({ length: STEPS }, () => []),
    synth: Array.from({ length: STEPS }, () => []),
    keys: Array.from({ length: STEPS }, () => []),
});

const createEmptyPatternData = (): PatternData => ({
    grid: createEmptyGrid(),
    velocities: createDefaultVelocities(),
    lengths: createDefaultLengths(),
    pianoRoll: createEmptyPianoRoll(),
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

const createNumberRecord = (val = 0): Record<TrackId, number> => ({
    kick: val,
    snare: val,
    clap: val,
    hihat: val,
    openhat: val,
    bass: val,
    synth: val,
    keys: val,
});

function createDefaultProject(): ProjectData {
    return {
        version: 2,
        bpm: 120,
        swing: 0,
        patterns: [
            createEmptyPatternData(),
            createEmptyPatternData(),
            createEmptyPatternData(),
            createEmptyPatternData(),
        ],
        activePattern: 0,
        mode: 'pat',
        songChain: [0, 0, 0, 0, 0, 0, 0, 0],
        volumes: {
            kick: 0,
            snare: 0,
            clap: -4,
            hihat: -12,
            openhat: -12,
            bass: -6,
            synth: -8,
            keys: -8,
        },
        pans: createNumberRecord(0),
        pitches: createNumberRecord(0),
        muted: createBoolRecord(),
        solo: createBoolRecord(),
        instruments: {
            bass: 'saw',
            synth: 'lead',
            keys: 'fm',
        },
        drumStyles: {
            kick: 'house',
            snare: 'house',
            clap: 'house',
            hihat: 'house',
            openhat: 'house',
        },
        reverb: 0,
        filterFreq: 20000,
        delay: 0,
        drive: 0,
    };
}

function loadSavedProject(): ProjectData {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return createDefaultProject();
        const parsed = JSON.parse(raw) as Partial<ProjectData>;
        if (!parsed || !Array.isArray(parsed.patterns) || parsed.patterns.length !== PATTERN_COUNT) {
            return createDefaultProject();
        }
        return { ...createDefaultProject(), ...parsed };
    } catch {
        return createDefaultProject();
    }
}

export default function App() {
    const initialRef = useRef<ProjectData | null>(null);
    if (!initialRef.current) {
        initialRef.current = loadSavedProject();
    }
    const init = initialRef.current;

    const [patterns, setPatterns] = useState<PatternData[]>(init.patterns);
    const [activePattern, setActivePattern] = useState(init.activePattern);
    const [mode, setMode] = useState<'pat' | 'song'>(init.mode);
    const [songChain, setSongChain] = useState<number[]>(init.songChain);
    const [activeSongBar, setActiveSongBar] = useState(0);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentStep, setCurrentStep] = useState(-1);
    const [bpm, setBpm] = useState(init.bpm);
    const [swing, setSwing] = useState(init.swing);

    const [muted, setMuted] = useState<Record<TrackId, boolean>>(init.muted);
    const [solo, setSolo] = useState<Record<TrackId, boolean>>(init.solo);
    const [volumes, setVolumes] = useState<Record<TrackId, number>>(init.volumes);
    const [pans, setPans] = useState<Record<TrackId, number>>(init.pans);
    const [pitches, setPitches] = useState<Record<TrackId, number>>(init.pitches);
    const [instruments, setInstruments] = useState<InstrumentPresetMap>(init.instruments);
    const [drumStyles, setDrumStyles] = useState<Record<DrumTrackId, DrumStyle>>(init.drumStyles);

    const [reverb, setReverb] = useState(init.reverb);
    const [filterFreq, setFilterFreq] = useState(init.filterFreq);
    const [delay, setDelay] = useState(init.delay);
    const [drive, setDrive] = useState(init.drive);

    const [openMenuTrack, setOpenMenuTrack] = useState<TrackId | null>(null);
    const [pianoRollTrack, setPianoRollTrack] = useState<MelodicTrackId | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const isDrawingRef = useRef(false);
    const drawValueRef = useRef(true);
    const resizingRef = useRef<{ trackId: TrackId; stepIndex: number; startX: number; startLen: number } | null>(null);

    // Refs for audio scheduler
    const patternsRef = useRef(patterns);
    const activePatternRef = useRef(activePattern);
    const modeRef = useRef(mode);
    const songChainRef = useRef(songChain);
    const mutedRef = useRef(muted);
    const soloRef = useRef(solo);
    const songBarRef = useRef(0);

    patternsRef.current = patterns;
    activePatternRef.current = activePattern;
    modeRef.current = mode;
    songChainRef.current = songChain;
    mutedRef.current = muted;
    soloRef.current = solo;

    const currentPatternData = patterns[activePattern];
    const grid = currentPatternData.grid;
    const velocities = currentPatternData.velocities;

    const updateActivePattern = (updater: (prev: PatternData) => PatternData) => {
        setPatterns((prev) =>
            prev.map((p, idx) => (idx === activePattern ? updater(p) : p)),
        );
    };

    // Sync audio engine parameters
    useEffect(() => { setMasterReverb(reverb); }, [reverb]);
    useEffect(() => { setMasterFilter(filterFreq); }, [filterFreq]);
    useEffect(() => { setMasterDelay(delay); }, [delay]);
    useEffect(() => { setMasterDrive(drive); }, [drive]);

    useEffect(() => {
        Tone.getTransport().bpm.value = bpm;
    }, [bpm]);

    useEffect(() => {
        Tone.getTransport().swing = swing;
        Tone.getTransport().swingSubdivision = '16n';
    }, [swing]);

    // Apply initial audio engine settings on mount
    useEffect(() => {
        (Object.keys(volumes) as TrackId[]).forEach((id) => {
            setTrackVolume(id, volumes[id]);
            setTrackPan(id, pans[id]);
            setTrackPitch(id, pitches[id]);
        });
        (Object.keys(instruments) as MelodicTrackId[]).forEach((id) => {
            setTrackInstrument(id, instruments[id]);
        });
        (Object.keys(drumStyles) as DrumTrackId[]).forEach((id) => {
            setDrumStyle(id, drumStyles[id]);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Auto-save to localStorage
    useEffect(() => {
        const data: ProjectData = {
            version: 2,
            bpm,
            swing,
            patterns,
            activePattern,
            mode,
            songChain,
            volumes,
            pans,
            pitches,
            muted,
            solo,
            instruments,
            drumStyles,
            reverb,
            filterFreq,
            delay,
            drive,
        };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
            // ignore storage quota errors
        }
    }, [
        bpm,
        swing,
        patterns,
        activePattern,
        mode,
        songChain,
        volumes,
        pans,
        pitches,
        muted,
        solo,
        instruments,
        drumStyles,
        reverb,
        filterFreq,
        delay,
        drive,
    ]);

    // Global pointerup, pointermove (for resizing step length) & click-outside menu close
    useEffect(() => {
        const stopDrawing = () => {
            isDrawingRef.current = false;
            resizingRef.current = null;
        };
        const handlePointerMove = (e: PointerEvent) => {
            const r = resizingRef.current;
            if (!r) return;
            const deltaX = e.clientX - r.startX;
            // Each step pad is ~42px wide (w-9 = 36px + gap-1.5 = 6px)
            const deltaSteps = Math.round(deltaX / 42);
            const trackGrid = grid[r.trackId];
            let maxLen = STEPS - r.stepIndex;
            for (let k = r.stepIndex + 1; k < STEPS; k++) {
                if (trackGrid[k]) {
                    maxLen = k - r.stepIndex;
                    break;
                }
            }
            const nextLen = Math.max(1, Math.min(maxLen, r.startLen + deltaSteps));

            updateActivePattern((prev) => {
                const currentLengths = prev.lengths ?? createDefaultLengths();
                if (currentLengths[r.trackId][r.stepIndex] === nextLen) return prev;
                return {
                    ...prev,
                    lengths: {
                        ...currentLengths,
                        [r.trackId]: currentLengths[r.trackId].map((l, i) =>
                            i === r.stepIndex ? nextLen : l,
                        ),
                    },
                };
            });
        };
        const closeMenu = () => setOpenMenuTrack(null);
        window.addEventListener('pointerup', stopDrawing);
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('click', closeMenu);
        return () => {
            window.removeEventListener('pointerup', stopDrawing);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('click', closeMenu);
        };
    });

    // Tone.js Sequence scheduler
    useEffect(() => {
        const seq = new Tone.Sequence(
            (time, step) => {
                let playPatternIdx = activePatternRef.current;

                if (modeRef.current === 'song') {
                    if (step === 0) {
                        const nextBar = songBarRef.current % SONG_CHAIN_LENGTH;
                        songBarRef.current = (songBarRef.current + 1) % SONG_CHAIN_LENGTH;
                        playPatternIdx = songChainRef.current[nextBar];
                        Tone.getDraw().schedule(() => {
                            setActiveSongBar(nextBar);
                            setActivePattern(playPatternIdx);
                        }, time);
                    } else {
                        const currentBar = (songBarRef.current - 1 + SONG_CHAIN_LENGTH) % SONG_CHAIN_LENGTH;
                        playPatternIdx = songChainRef.current[currentBar];
                    }
                }

                const patternData = patternsRef.current[playPatternIdx];
                if (patternData) {
                    const hasSolo = Object.values(soloRef.current).some(Boolean);
                    TRACKS.forEach(({ id }) => {
                        const isAudible = hasSolo ? soloRef.current[id] : !mutedRef.current[id];
                        if (patternData.grid[id][step] && isAudible) {
                            const vel = patternData.velocities[id][step] ?? 0.8;
                            const stepLen = patternData.lengths?.[id]?.[step] ?? 1;
                            const stepSec = 60 / Tone.getTransport().bpm.value / 4;
                            const duration = stepLen > 1 ? stepSec * stepLen : undefined;
                            const notes = isMelodicTrack(id) ? patternData.pianoRoll[id][step] : undefined;
                            triggerTrack(id, time, vel, notes, duration);
                        }
                    });
                }

                Tone.getDraw().schedule(() => {
                    setCurrentStep(step);
                }, time);
            },
            Array.from({ length: STEPS }, (_, i) => i),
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
            songBarRef.current = 0;
            setIsPlaying(false);
            setCurrentStep(-1);
        } else {
            songBarRef.current = 0;
            setActiveSongBar(0);
            Tone.getTransport().start();
            setIsPlaying(true);
        }
    };

    // Keyboard shortcuts: Space (Play/Pause), 1-4 (Switch patterns)
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
                return;
            }
            if (event.code === 'Space') {
                event.preventDefault();
                handleTogglePlay();
            } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
                const idx = Number(event.code.replace('Digit', '')) - 1;
                setActivePattern(idx);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    });

    const handleStepPointerDown = (trackId: TrackId, stepIndex: number) => {
        const nextValue = !grid[trackId][stepIndex];
        isDrawingRef.current = true;
        drawValueRef.current = nextValue;

        updateActivePattern((prev) => ({
            ...prev,
            grid: {
                ...prev.grid,
                [trackId]: prev.grid[trackId].map((active, i) => (i === stepIndex ? nextValue : active)),
            },
        }));
    };

    const handleStepPointerEnter = (trackId: TrackId, stepIndex: number) => {
        if (!isDrawingRef.current) return;
        updateActivePattern((prev) => ({
            ...prev,
            grid: {
                ...prev.grid,
                [trackId]: prev.grid[trackId].map((active, i) =>
                    i === stepIndex ? drawValueRef.current : active,
                ),
            },
        }));
    };

    const handleStepWheel = (e: React.WheelEvent, trackId: TrackId, stepIndex: number) => {
        if (!grid[trackId][stepIndex]) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        updateActivePattern((prev) => ({
            ...prev,
            velocities: {
                ...prev.velocities,
                [trackId]: prev.velocities[trackId].map((v, i) =>
                    i === stepIndex ? Math.max(0.15, Math.min(1, Number((v + delta).toFixed(2)))) : v,
                ),
            },
        }));
    };

    const handleQuickFill = (trackId: TrackId, modeType: 'every2' | 'every4' | 'clear') => {
        updateActivePattern((prev) => ({
            ...prev,
            grid: {
                ...prev.grid,
                [trackId]: Array.from({ length: STEPS }, (_, i) => {
                    if (modeType === 'every2') return i % 2 === 0;
                    if (modeType === 'every4') return i % 4 === 0;
                    return false;
                }),
            },
        }));
        setOpenMenuTrack(null);
    };

    const handleResetProject = () => {
        if (isPlaying) {
            Tone.getTransport().stop();
            Tone.getTransport().position = 0;
            songBarRef.current = 0;
            setIsPlaying(false);
            setCurrentStep(-1);
        }
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch {
            // ignore
        }
        const bare = createDefaultProject();
        setBpm(bare.bpm);
        setSwing(bare.swing);
        setPatterns(bare.patterns);
        setActivePattern(bare.activePattern);
        setMode(bare.mode);
        setSongChain(bare.songChain);
        setActiveSongBar(0);
        setVolumes(bare.volumes);
        setPans(bare.pans);
        setPitches(bare.pitches);
        setMuted(bare.muted);
        setSolo(bare.solo);
        setInstruments(bare.instruments);
        setDrumStyles(bare.drumStyles);
        setReverb(bare.reverb);
        setFilterFreq(bare.filterFreq);
        setDelay(bare.delay);
        setDrive(bare.drive);
        setPianoRollTrack(null);
        (Object.keys(bare.volumes) as TrackId[]).forEach((id) => {
            setTrackVolume(id, bare.volumes[id]);
            setTrackPan(id, bare.pans[id]);
            setTrackPitch(id, bare.pitches[id]);
        });
        (Object.keys(bare.instruments) as MelodicTrackId[]).forEach((id) => {
            setTrackInstrument(id, bare.instruments[id]);
        });
        (Object.keys(bare.drumStyles) as DrumTrackId[]).forEach((id) => {
            setDrumStyle(id, bare.drumStyles[id]);
        });
    };

    const handleCopyToNext = () => {
        const nextIdx = (activePattern + 1) % PATTERN_COUNT;
        const copy: PatternData = {
            grid: Object.fromEntries(
                Object.entries(currentPatternData.grid).map(([k, v]) => [k, [...v]]),
            ) as GridState,
            velocities: Object.fromEntries(
                Object.entries(currentPatternData.velocities).map(([k, v]) => [k, [...v]]),
            ) as VelocityGrid,
            pianoRoll: {
                bass: currentPatternData.pianoRoll.bass.map((s) => [...s]),
                synth: currentPatternData.pianoRoll.synth.map((s) => [...s]),
                keys: currentPatternData.pianoRoll.keys.map((s) => [...s]),
            },
        };
        setPatterns((prev) => prev.map((p, idx) => (idx === nextIdx ? copy : p)));
        setActivePattern(nextIdx);
    };

    const buildProjectData = (): ProjectData => ({
        version: 2,
        bpm,
        swing,
        patterns,
        activePattern,
        mode,
        songChain,
        volumes,
        pans,
        pitches,
        muted,
        solo,
        instruments,
        drumStyles,
        reverb,
        filterFreq,
        delay,
        drive,
    });

    const handleSaveJson = () => {
        const blob = new Blob([JSON.stringify(buildProjectData(), null, 2)], {
            type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ministudio-project.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result)) as ProjectData;
                if (!parsed || !Array.isArray(parsed.patterns)) return;
                setBpm(parsed.bpm ?? 124);
                setSwing(parsed.swing ?? 0);
                setPatterns(parsed.patterns);
                setActivePattern(parsed.activePattern ?? 0);
                setMode(parsed.mode ?? 'pat');
                setSongChain(parsed.songChain ?? [0, 0, 1, 1, 0, 1, 2, 3]);
                if (parsed.volumes) setVolumes(parsed.volumes);
                if (parsed.pans) setPans(parsed.pans);
                if (parsed.pitches) setPitches(parsed.pitches);
                if (parsed.muted) setMuted(parsed.muted);
                if (parsed.solo) setSolo(parsed.solo);
                if (parsed.instruments) setInstruments(parsed.instruments);
                if (parsed.drumStyles) setDrumStyles(parsed.drumStyles);
                setReverb(parsed.reverb ?? 0);
                setFilterFreq(parsed.filterFreq ?? 20000);
                setDelay(parsed.delay ?? 0);
                setDrive(parsed.drive ?? 0);
            } catch {
                // invalid json
            }
        };
        reader.readAsText(file);
        e.target.value = '';
    };

    const handleExportWav = async () => {
        setIsExporting(true);
        try {
            const wavBlob = await exportProjectToWav(buildProjectData());
            const url = URL.createObjectURL(wavBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = mode === 'song' ? 'ministudio-song.wav' : `ministudio-p${activePattern + 1}.wav`;
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setIsExporting(false);
        }
    };

    const handleVolumeChange = (trackId: TrackId, value: number) => {
        setVolumes((prev) => ({ ...prev, [trackId]: value }));
        setTrackVolume(trackId, value);
    };

    const handlePanChange = (trackId: TrackId, value: number) => {
        setPans((prev) => ({ ...prev, [trackId]: value }));
        setTrackPan(trackId, value);
    };

    const handlePitchChange = (trackId: TrackId, value: number) => {
        setPitches((prev) => ({ ...prev, [trackId]: value }));
        setTrackPitch(trackId, value);
    };

    const handleInstrumentChange = <K extends keyof InstrumentPresetMap>(
        trackId: K,
        preset: InstrumentPresetMap[K],
    ) => {
        setInstruments((prev) => ({ ...prev, [trackId]: preset }));
        setTrackInstrument(trackId, preset);
    };

    const handleDrumStyleChange = (trackId: DrumTrackId, style: DrumStyle) => {
        setDrumStyles((prev) => ({ ...prev, [trackId]: style }));
        setDrumStyle(trackId, style);
    };

    const cycleSongChainSlot = (slotIdx: number) => {
        setSongChain((prev) =>
            prev.map((val, idx) => (idx === slotIdx ? (val + 1) % PATTERN_COUNT : val)),
        );
    };

    const filterLabel =
        filterFreq >= 1000 ? `${(filterFreq / 1000).toFixed(1)}kHz` : `${filterFreq}Hz`;
    const nextPatternIndex = (activePattern + 1) % PATTERN_COUNT;

    return (
        <div className="min-h-screen bg-[#242424] text-zinc-100 p-2 sm:p-4 md:p-6 flex flex-col items-center justify-start sm:justify-center">
            <div className="w-full sm:w-fit max-w-full bg-[#2d2d2d] border border-[#3a3a3a] rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-2xl">
                {/* Transport Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 mb-3 sm:mb-4 pb-3 border-b border-[#3a3a3a]">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl font-bold tracking-tight">MiniStudio</h1>
                            <HeaderMeter isPlaying={isPlaying} />
                        </div>

                        {/* Pattern selector */}
                        <div className="flex items-center gap-1 bg-[#242424] p-1 rounded-md border border-[#3a3a3a]">
                            {[0, 1, 2, 3].map((idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setActivePattern(idx)}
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

                        {/* PAT / SONG toggle */}
                        <div className="flex items-center bg-[#242424] p-0.5 rounded-md border border-[#3a3a3a] text-[10px] font-bold">
                            <button
                                onClick={() => setMode('pat')}
                                className={[
                                    'px-2 py-1 rounded transition cursor-pointer',
                                    mode === 'pat'
                                        ? 'bg-[#9cd81d] text-[#242424]'
                                        : 'text-zinc-400 hover:text-zinc-100',
                                ].join(' ')}>
                                PAT
                            </button>
                            <button
                                onClick={() => setMode('song')}
                                className={[
                                    'px-2 py-1 rounded transition cursor-pointer',
                                    mode === 'song'
                                        ? 'bg-[#9cd81d] text-[#242424]'
                                        : 'text-zinc-400 hover:text-zinc-100',
                                ].join(' ')}>
                                SONG
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 text-xs text-zinc-400">
                            <span>
                                BPM: <strong className="text-zinc-100">{bpm}</strong>
                            </span>
                            <input
                                type="range"
                                min={60}
                                max={180}
                                value={bpm}
                                onChange={(e) => setBpm(Number(e.target.value))}
                                className="volume-slider w-20"
                            />
                        </label>

                        <label className="flex items-center gap-2 text-xs text-zinc-400">
                            <span>
                                Swing: <strong className="text-zinc-100">{Math.round(swing * 100)}%</strong>
                            </span>
                            <input
                                type="range"
                                min={0}
                                max={0.8}
                                step={0.05}
                                value={swing}
                                onChange={(e) => setSwing(Number(e.target.value))}
                                className="volume-slider w-16"
                            />
                        </label>

                        <button
                            onClick={handleTogglePlay}
                            className="px-4 py-1.5 rounded-lg bg-[#9cd81d] hover:bg-[#b3ed32] text-[#242424] text-sm font-semibold transition cursor-pointer">
                            {isPlaying ? 'Stop' : 'Play'}
                        </button>

                        <button
                            onClick={() => updateActivePattern(() => createEmptyPatternData())}
                            className="px-3 py-1.5 rounded-lg bg-[#343434] hover:bg-[#404040] text-zinc-200 text-sm font-medium transition cursor-pointer">
                            Clear
                        </button>

                        <button
                            onClick={handleResetProject}
                            title="Reset entire project to empty defaults"
                            className="px-3 py-1.5 rounded-lg bg-[#343434] hover:bg-red-500/20 hover:text-red-300 text-zinc-300 text-sm font-medium transition cursor-pointer">
                            Reset
                        </button>
                    </div>
                </div>

                {/* Song Chain Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4 px-2 py-1.5 bg-[#242424]/70 rounded-lg border border-[#3a3a3a] overflow-x-auto">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Song Chain
                        </span>
                        <div className="flex items-center gap-1">
                            {songChain.map((patIdx, slotIdx) => (
                                <button
                                    key={slotIdx}
                                    onClick={() => cycleSongChainSlot(slotIdx)}
                                    title={`Bar ${slotIdx + 1}: Click to cycle pattern`}
                                    className={[
                                        'px-2 py-0.5 text-[11px] font-mono rounded border transition cursor-pointer',
                                        mode === 'song' && isPlaying && activeSongBar === slotIdx
                                            ? 'bg-[#9cd81d] text-[#242424] border-[#9cd81d] font-bold shadow-[0_0_8px_rgba(156,216,29,0.5)]'
                                            : 'bg-[#2f2f2f] text-zinc-300 border-[#424242] hover:bg-[#3a3a3a]',
                                    ].join(' ')}>
                                    P{patIdx + 1}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={handleSaveJson}
                            title="Save Project JSON"
                            className="flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-[#343434] hover:bg-[#404040] text-zinc-200 transition cursor-pointer">
                            <Save className="w-3 h-3" /> Save
                        </button>
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            title="Load Project JSON"
                            className="flex items-center gap-1 px-2 py-1 text-[11px] rounded bg-[#343434] hover:bg-[#404040] text-zinc-200 transition cursor-pointer">
                            <FolderOpen className="w-3 h-3" /> Load
                        </button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="application/json"
                            onChange={handleLoadJson}
                            className="hidden"
                        />
                        <button
                            onClick={handleExportWav}
                            disabled={isExporting}
                            title="Export current pattern or song chain as WAV"
                            className="flex items-center gap-1 px-2.5 py-1 text-[11px] rounded bg-[#343434] hover:bg-[#9cd81d] hover:text-[#242424] text-zinc-100 font-medium transition cursor-pointer disabled:opacity-50">
                            <Download className="w-3 h-3" /> {isExporting ? 'Rendering…' : 'Export WAV'}
                        </button>
                    </div>
                </div>

                {/* Step Grid */}
                <div className="overflow-x-auto pb-2 -mx-1 px-1">
                    <div className="flex items-center gap-3 min-w-max px-1.5 mb-1.5">
                        <div className="w-52 sm:w-60 shrink-0 text-[10px] text-zinc-500 pl-2 sticky left-0 z-20 bg-[#2d2d2d]">
                            Scroll pad: vel · Drag edge: len
                        </div>
                        <div className="flex gap-1.5">
                            {Array.from({ length: STEPS }).map((_, i) => (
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

                    <div className="space-y-2">
                        {TRACKS.map((track) => (
                            <div
                                key={track.id}
                                className="flex items-center gap-3 min-w-max bg-[#242424]/80 p-1.5 rounded-lg border border-[#3a3a3a]/80">
                                {/* Channel header */}
                                <div
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setOpenMenuTrack(openMenuTrack === track.id ? null : track.id);
                                    }}
                                    className="w-52 sm:w-60 sticky left-0 z-20 flex flex-col gap-1 pl-2.5 pr-2 py-1.5 bg-[#2d2d2d] rounded border border-[#3a3a3a] relative shrink-0 shadow-sm">
                                    <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l ${track.color}`} />
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-semibold tracking-wide uppercase text-zinc-200 pl-1">
                                            {track.label}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {isMelodicTrack(track.id) ? (
                                                <>
                                                    <select
                                                        value={instruments[track.id]}
                                                        onChange={(e) =>
                                                            handleInstrumentChange(
                                                                track.id as MelodicTrackId,
                                                                e.target.value as InstrumentPresetMap[typeof track.id],
                                                            )
                                                        }
                                                        className="text-[10px] bg-[#343434] text-zinc-200 border border-[#474747] rounded px-1 py-0.5 cursor-pointer focus:outline-none hover:bg-[#404040]">
                                                        {INSTRUMENT_OPTIONS[track.id].map((opt) => (
                                                            <option key={opt.id} value={opt.id}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        onClick={() => setPianoRollTrack(track.id as MelodicTrackId)}
                                                        title="Open Piano Roll"
                                                        className="p-0.5 rounded bg-[#343434] hover:bg-[#9cd81d] hover:text-[#242424] text-zinc-300 transition cursor-pointer">
                                                        <Piano className="w-3.5 h-3.5" />
                                                    </button>
                                                </>
                                            ) : (
                                                <select
                                                    value={drumStyles[track.id as DrumTrackId]}
                                                    onChange={(e) =>
                                                        handleDrumStyleChange(
                                                            track.id as DrumTrackId,
                                                            e.target.value as DrumStyle,
                                                        )
                                                    }
                                                    className="text-[10px] bg-[#343434] text-zinc-200 border border-[#474747] rounded px-1 py-0.5 cursor-pointer focus:outline-none hover:bg-[#404040]">
                                                    {DRUM_STYLE_OPTIONS.map((opt) => (
                                                        <option key={opt.id} value={opt.id}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}

                                            <button
                                                onClick={() => setSolo((p) => ({ ...p, [track.id]: !p[track.id] }))}
                                                className={[
                                                    'text-[10px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer',
                                                    solo[track.id]
                                                        ? 'bg-[#9cd81d] text-[#242424]'
                                                        : 'bg-[#343434] text-zinc-400 hover:text-white hover:bg-[#404040]',
                                                ].join(' ')}>
                                                S
                                            </button>
                                            <button
                                                onClick={() => setMuted((p) => ({ ...p, [track.id]: !p[track.id] }))}
                                                className={[
                                                    'text-[10px] font-bold px-1.5 py-0.5 rounded transition cursor-pointer',
                                                    muted[track.id]
                                                        ? 'bg-red-500 text-white'
                                                        : 'bg-[#343434] text-zinc-400 hover:text-white hover:bg-[#404040]',
                                                ].join(' ')}>
                                                M
                                            </button>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setOpenMenuTrack(openMenuTrack === track.id ? null : track.id);
                                                }}
                                                title="Quick Fill Menu"
                                                className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-[#404040] cursor-pointer">
                                                <MoreVertical className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Quick-fill dropdown */}
                                    {openMenuTrack === track.id && (
                                        <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="absolute right-1 top-7 z-30 w-40 bg-[#1f1f1f] border border-[#474747] rounded-md shadow-xl py-1 text-xs">
                                            <button
                                                onClick={() => handleQuickFill(track.id, 'every2')}
                                                className="w-full text-left px-3 py-1.5 hover:bg-[#343434] text-zinc-200 cursor-pointer">
                                                Fill every 2 steps
                                            </button>
                                            <button
                                                onClick={() => handleQuickFill(track.id, 'every4')}
                                                className="w-full text-left px-3 py-1.5 hover:bg-[#343434] text-zinc-200 cursor-pointer">
                                                Fill every 4 steps
                                            </button>
                                            <button
                                                onClick={() => handleQuickFill(track.id, 'clear')}
                                                className="w-full text-left px-3 py-1.5 hover:bg-red-500/20 text-red-400 cursor-pointer">
                                                Clear track
                                            </button>
                                        </div>
                                    )}

                                    {/* Vol / Pan / Pitch compact row */}
                                    <div className="grid grid-cols-3 gap-2 pl-1 pr-0.5 pt-0.5">
                                        <div className="flex items-center gap-1 min-w-0">
                                            <span className="text-[9px] font-mono text-zinc-500 shrink-0">V</span>
                                            <input
                                                type="range"
                                                min={-40}
                                                max={6}
                                                step={1}
                                                value={volumes[track.id]}
                                                onChange={(e) => handleVolumeChange(track.id, Number(e.target.value))}
                                                className="volume-slider w-full min-w-0"
                                                title={`Volume: ${volumes[track.id]} dB`}
                                            />
                                        </div>
                                        <div className="flex items-center gap-1 min-w-0">
                                            <span className="text-[9px] font-mono text-zinc-500 shrink-0">P</span>
                                            <input
                                                type="range"
                                                min={-1}
                                                max={1}
                                                step={0.1}
                                                value={pans[track.id]}
                                                onChange={(e) => handlePanChange(track.id, Number(e.target.value))}
                                                className="volume-slider w-full min-w-0"
                                                title={`Pan: ${pans[track.id] === 0 ? 'C' : pans[track.id] < 0 ? `L${Math.round(Math.abs(pans[track.id]) * 100)}` : `R${Math.round(pans[track.id] * 100)}`}`}
                                            />
                                        </div>
                                        <div className="flex items-center gap-1 min-w-0">
                                            <span className="text-[9px] font-mono text-zinc-500 shrink-0">±</span>
                                            <input
                                                type="range"
                                                min={-12}
                                                max={12}
                                                step={1}
                                                value={pitches[track.id]}
                                                onChange={(e) => handlePitchChange(track.id, Number(e.target.value))}
                                                className="volume-slider w-full min-w-0"
                                                title={`Pitch: ${pitches[track.id] > 0 ? `+${pitches[track.id]}` : pitches[track.id]} st`}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Step Pads */}
                                <div className="flex gap-1.5">
                                    {grid[track.id].map((isActive, stepIdx) => {
                                        const isCurrent = currentStep === stepIdx;
                                        const isBeatGroupAlt = Math.floor(stepIdx / 4) % 2 === 1;
                                        const isBeatDivider = stepIdx > 0 && stepIdx % 4 === 0;
                                        const vel = velocities[track.id][stepIdx] ?? 0.8;
                                        const stepLen = currentPatternData.lengths?.[track.id]?.[stepIdx] ?? 1;
                                        // Calculate visual width for elongated FL Studio-style step bar
                                        let extraWidth = 0;
                                        if (stepLen > 1) {
                                            for (let k = 1; k < stepLen; k++) {
                                                const nextIdx = stepIdx + k;
                                                if (nextIdx >= STEPS || grid[track.id][nextIdx]) break;
                                                extraWidth += 42; // w-9 (36px) + gap-1.5 (6px)
                                                if (nextIdx % 4 === 0) extraWidth += 8; // ml-2 divider
                                            }
                                        }

                                        return (
                                            <div
                                                key={stepIdx}
                                                className={[
                                                    'relative w-9 h-12 shrink-0',
                                                    isBeatDivider ? 'ml-2' : '',
                                                ].join(' ')}>
                                                <button
                                                    onPointerDown={() => handleStepPointerDown(track.id, stepIdx)}
                                                    onPointerEnter={() => handleStepPointerEnter(track.id, stepIdx)}
                                                    onWheel={(e) => handleStepWheel(e, track.id, stepIdx)}
                                                    title={
                                                        isActive
                                                            ? `Step ${stepIdx + 1} • Vel ${Math.round(vel * 100)}% • Len ${stepLen}`
                                                            : `Step ${stepIdx + 1}`
                                                    }
                                                    style={
                                                        isActive
                                                            ? {
                                                                  opacity: 0.45 + vel * 0.55,
                                                                  width: stepLen > 1 ? `${36 + extraWidth}px` : undefined,
                                                                  zIndex: stepLen > 1 ? 10 : undefined,
                                                              }
                                                            : undefined
                                                    }
                                                    className={[
                                                        'relative w-9 h-12 rounded-md overflow-hidden transition-all duration-75 cursor-pointer border active:scale-[0.98]',
                                                        isActive
                                                            ? `${track.color} border-white/40 shadow-md`
                                                            : isBeatGroupAlt
                                                              ? 'bg-[#363636] hover:bg-[#424242] border-[#484848]/80'
                                                              : 'bg-[#2a2a2a] hover:bg-[#343434] border-[#3a3a3a]',
                                                        isCurrent ? 'brightness-125 ring-1 ring-white/80' : '',
                                                    ].join(' ')}>
                                                    {isActive && (
                                                        <span
                                                            style={{ width: `${Math.round(vel * 100)}%` }}
                                                            className="absolute bottom-0.5 left-0 h-1 bg-[#1f1f1f]/60 rounded-r pointer-events-none"
                                                        />
                                                    )}
                                                </button>
                                                {isActive && (
                                                    <div
                                                        onPointerDown={(e) => {
                                                            e.stopPropagation();
                                                            resizingRef.current = {
                                                                trackId: track.id,
                                                                stepIndex: stepIdx,
                                                                startX: e.clientX,
                                                                startLen: stepLen,
                                                            };
                                                        }}
                                                        style={{
                                                            left: stepLen > 1 ? `${36 + extraWidth - 8}px` : undefined,
                                                        }}
                                                        title="Drag to stretch step length"
                                                        className="absolute top-0 right-0 z-20 w-2 h-full cursor-ew-resize hover:bg-white/30 rounded-r"
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom Master FX Strip */}
                <div className="mt-4 pt-3 border-t border-[#3a3a3a] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
                    <div className="flex flex-wrap items-center gap-5">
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
                                onChange={(e) => setReverb(Number(e.target.value))}
                                className="volume-slider w-20"
                            />
                        </label>

                        <label className="flex items-center gap-2">
                            <span>
                                Delay: <strong className="text-zinc-100">{Math.round(delay * 100)}%</strong>
                            </span>
                            <input
                                type="range"
                                min={0}
                                max={0.75}
                                step={0.02}
                                value={delay}
                                onChange={(e) => setDelay(Number(e.target.value))}
                                className="volume-slider w-20"
                            />
                        </label>

                        <label className="flex items-center gap-2">
                            <span>
                                Drive: <strong className="text-zinc-100">{Math.round(drive * 100)}%</strong>
                            </span>
                            <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.02}
                                value={drive}
                                onChange={(e) => setDrive(Number(e.target.value))}
                                className="volume-slider w-20"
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
                                onChange={(e) => setFilterFreq(Number(e.target.value))}
                                className="volume-slider w-24"
                            />
                        </label>
                    </div>

                    <button
                        onClick={handleCopyToNext}
                        className="px-3 py-1 text-xs rounded-md bg-[#343434] hover:bg-[#404040] text-zinc-200 transition cursor-pointer">
                        Copy P{activePattern + 1} → P{nextPatternIndex + 1}
                    </button>
                </div>
            </div>

            {pianoRollTrack && (
                <PianoRollModal
                    trackId={pianoRollTrack}
                    trackLabel={TRACKS.find((t) => t.id === pianoRollTrack)?.label ?? pianoRollTrack}
                    notes={currentPatternData.pianoRoll[pianoRollTrack]}
                    currentStep={currentStep}
                    onChange={(nextNotes) => {
                        updateActivePattern((prev) => ({
                            ...prev,
                            pianoRoll: {
                                ...prev.pianoRoll,
                                [pianoRollTrack]: nextNotes,
                            },
                            grid: {
                                ...prev.grid,
                                [pianoRollTrack]: nextNotes.map((stepNotes) => stepNotes.length > 0),
                            },
                        }));
                    }}
                    onClose={() => setPianoRollTrack(null)}
                />
            )}
        </div>
    );
}
