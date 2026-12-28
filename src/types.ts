export const STEPS = 16;
export const PATTERN_COUNT = 4;
export const SONG_CHAIN_LENGTH = 8;

export type TrackId = 'kick' | 'snare' | 'clap' | 'hihat' | 'openhat' | 'bass' | 'synth' | 'keys';
export type MelodicTrackId = 'bass' | 'synth' | 'keys';
export type DrumTrackId = 'kick' | 'snare' | 'clap' | 'hihat' | 'openhat';

export type DrumStyle = 'house' | '808' | 'trap' | 'lofi';

export type InstrumentPresetMap = {
    bass: 'saw' | 'sub' | 'acid';
    synth: 'lead' | 'pluck' | 'pad';
    keys: 'fm' | 'piano' | 'organ';
};

export type VelocityGrid = Record<TrackId, number[]>;
export type LengthGrid = Record<TrackId, number[]>;
export type GridState = Record<TrackId, boolean[]>;

// Piano roll notes per pattern, per melodic track, per step (array of note names like "C4")
export type PianoRollState = Record<MelodicTrackId, string[][]>;

export type PatternData = {
    grid: GridState;
    velocities: VelocityGrid;
    lengths?: LengthGrid;
    pianoRoll: PianoRollState;
};

export type ProjectData = {
    version: number;
    bpm: number;
    swing: number;
    patterns: PatternData[];
    activePattern: number;
    mode: 'pat' | 'song';
    songChain: number[];
    volumes: Record<TrackId, number>;
    pans: Record<TrackId, number>;
    pitches: Record<TrackId, number>;
    muted: Record<TrackId, boolean>;
    solo: Record<TrackId, boolean>;
    instruments: InstrumentPresetMap;
    drumStyles: Record<DrumTrackId, DrumStyle>;
    reverb: number;
    filterFreq: number;
    delay: number;
    drive: number;
};

export const isMelodicTrack = (id: TrackId): id is MelodicTrackId =>
    id === 'bass' || id === 'synth' || id === 'keys';

export const isDrumTrack = (id: TrackId): id is DrumTrackId =>
    !isMelodicTrack(id);

export const DRUM_STYLE_OPTIONS: { id: DrumStyle; label: string }[] = [
    { id: 'house', label: 'House' },
    { id: '808', label: '808' },
    { id: 'trap', label: 'Trap' },
    { id: 'lofi', label: 'Lo-Fi' },
];

export const DEFAULT_PIANO_NOTES: Record<MelodicTrackId, string[]> = {
    bass: ['C2'],
    synth: ['C4'],
    keys: ['C4', 'E4', 'G4'],
};

export const PIANO_ROLL_NOTES: Record<MelodicTrackId, string[]> = {
    bass: ['C3', 'B2', 'A#2', 'A2', 'G#2', 'G2', 'F#2', 'F2', 'E2', 'D#2', 'D2', 'C#2', 'C2'],
    synth: ['C5', 'B4', 'A#4', 'A4', 'G#4', 'G4', 'F#4', 'F4', 'E4', 'D#4', 'D4', 'C#4', 'C4'],
    keys: ['C5', 'B4', 'A#4', 'A4', 'G#4', 'G4', 'F#4', 'F4', 'E4', 'D#4', 'D4', 'C#4', 'C4'],
};
