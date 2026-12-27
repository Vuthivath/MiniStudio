import * as Tone from 'tone';

export type TrackId = 'kick' | 'snare' | 'clap' | 'hihat' | 'openhat' | 'bass' | 'synth' | 'keys';

export type InstrumentPresetMap = {
    bass: 'saw' | 'sub' | 'acid';
    synth: 'lead' | 'pluck' | 'pad';
    keys: 'fm' | 'piano' | 'organ';
};

export const INSTRUMENT_OPTIONS: {
    [K in keyof InstrumentPresetMap]: {id: InstrumentPresetMap[K]; label: string}[];
} = {
    bass: [
        {id: 'saw', label: 'Saw'},
        {id: 'sub', label: 'Sub'},
        {id: 'acid', label: 'Acid'},
    ],
    synth: [
        {id: 'lead', label: 'Lead'},
        {id: 'pluck', label: 'Pluck'},
        {id: 'pad', label: 'Pad'},
    ],
    keys: [
        {id: 'fm', label: 'FM Keys'},
        {id: 'piano', label: 'Piano'},
        {id: 'organ', label: 'Organ'},
    ],
};

// Master limiter prevents distortion when lots of tracks hit at once
const limiter = new Tone.Limiter(-1).toDestination();

const reverb = new Tone.Reverb({decay: 2.2, wet: 0}).connect(limiter);

const masterFilter = new Tone.Filter({frequency: 20000, type: 'lowpass'}).connect(reverb);

const kick = new Tone.MembraneSynth().connect(limiter);

const snare = new Tone.NoiseSynth({
    noise: {type: 'white'},
    envelope: {attack: 0.005, decay: 0.15, sustain: 0},
}).connect(limiter);

const clap = new Tone.NoiseSynth({
    noise: {type: 'pink'},
    envelope: {attack: 0.001, decay: 0.2, sustain: 0},
}).connect(limiter);
clap.volume.value = -4;

const hihat = new Tone.MetalSynth({
    envelope: {attack: 0.001, decay: 0.06, release: 0.01},
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 4000,
}).connect(limiter);
hihat.volume.value = -12;

const openhat = new Tone.MetalSynth({
    envelope: {attack: 0.001, decay: 0.28, release: 0.05},
    harmonicity: 5.1,
    modulationIndex: 28,
    resonance: 3500,
}).connect(limiter);
openhat.volume.value = -12;

const bass = new Tone.MonoSynth({
    oscillator: {type: 'sawtooth'},
    filter: {Q: 2, type: 'lowpass', rolloff: -24},
    envelope: {attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.2},
    filterEnvelope: {attack: 0.01, decay: 0.15, sustain: 0.1, baseFrequency: 120, octaves: 2.5},
}).connect(limiter);
bass.volume.value = -6;

const synth = new Tone.PolySynth(Tone.Synth).connect(limiter);
synth.volume.value = -8;

const keys = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 8,
    envelope: {attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.6},
}).connect(limiter);
keys.volume.value = -8;

const instruments: Record<TrackId, {volume: {value: number}}> = {
    kick,
    snare,
    clap,
    hihat,
    openhat,
    bass,
    synth,
    keys,
};

export function setTrackInstrument<K extends keyof InstrumentPresetMap>(track: K, preset: InstrumentPresetMap[K]) {
    if (track === 'bass') {
        if (preset === 'saw') {
            bass.set({
                oscillator: {type: 'sawtooth'},
                filter: {Q: 2, type: 'lowpass'},
                filterEnvelope: {baseFrequency: 120, octaves: 2.5, decay: 0.15},
            });
        } else if (preset === 'sub') {
            bass.set({
                oscillator: {type: 'sine'},
                filter: {Q: 1, type: 'lowpass'},
                filterEnvelope: {baseFrequency: 80, octaves: 1.5, decay: 0.25},
            });
        } else if (preset === 'acid') {
            bass.set({
                oscillator: {type: 'square'},
                filter: {Q: 8, type: 'lowpass'},
                filterEnvelope: {baseFrequency: 200, octaves: 3.5, decay: 0.12},
            });
        }
    }

    if (track === 'synth') {
        if (preset === 'lead') {
            synth.set({
                oscillator: {type: 'sawtooth'},
                envelope: {attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.2},
            });
        } else if (preset === 'pluck') {
            synth.set({
                oscillator: {type: 'triangle'},
                envelope: {attack: 0.005, decay: 0.12, sustain: 0, release: 0.1},
            });
        } else if (preset === 'pad') {
            synth.set({
                oscillator: {type: 'sine'},
                envelope: {attack: 0.15, decay: 0.4, sustain: 0.6, release: 0.8},
            });
        }
    }

    if (track === 'keys') {
        if (preset === 'fm') {
            keys.set({
                harmonicity: 3,
                modulationIndex: 8,
                envelope: {attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.6},
            });
        } else if (preset === 'piano') {
            keys.set({
                harmonicity: 1,
                modulationIndex: 2,
                envelope: {attack: 0.005, decay: 0.45, sustain: 0.05, release: 0.5},
            });
        } else if (preset === 'organ') {
            keys.set({
                harmonicity: 2,
                modulationIndex: 1,
                envelope: {attack: 0.01, decay: 0.1, sustain: 0.8, release: 0.15},
            });
        }
    }
}

export function triggerTrack(track: TrackId, time: number) {
    switch (track) {
        case 'kick':
            kick.triggerAttackRelease('C1', '8n', time);
            break;
        case 'snare':
            snare.triggerAttackRelease('16n', time);
            break;
        case 'clap':
            clap.triggerAttackRelease('16n', time);
            break;
        case 'hihat':
            hihat.triggerAttackRelease('C6', '32n', time);
            break;
        case 'openhat':
            openhat.triggerAttackRelease('C6', '8n', time);
            break;
        case 'bass':
            bass.triggerAttackRelease('C2', '8n', time);
            break;
        case 'synth':
            synth.triggerAttackRelease('C4', '8n', time);
            break;
        case 'keys':
            keys.triggerAttackRelease(['C4', 'E4', 'G4'], '8n', time);
            break;
    }
}

export function setTrackVolume(track: TrackId, db: number) {
    instruments[track].volume.value = db;
}

export async function startAudio() {
    await Tone.start();
}

export function setMasterReverb(wet: number) {
    reverb.wet.value = wet; // 0 (dry) to 1 (washy)
}

export function setMasterFilter(freq: number) {
    masterFilter.frequency.value = freq; // 200 Hz (muffled) to 20000 Hz (wide open)
}
