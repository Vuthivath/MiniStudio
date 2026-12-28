import * as Tone from 'tone';
import {
    DEFAULT_PIANO_NOTES,
    STEPS,
    isMelodicTrack,
    type DrumStyle,
    type DrumTrackId,
    type InstrumentPresetMap,
    type MelodicTrackId,
    type ProjectData,
    type TrackId,
} from '../types';

export type { TrackId, InstrumentPresetMap };

export const INSTRUMENT_OPTIONS: {
    [K in keyof InstrumentPresetMap]: { id: InstrumentPresetMap[K]; label: string }[];
} = {
    bass: [
        { id: 'saw', label: 'Saw' },
        { id: 'sub', label: 'Sub' },
        { id: 'acid', label: 'Acid' },
    ],
    synth: [
        { id: 'lead', label: 'Lead' },
        { id: 'pluck', label: 'Pluck' },
        { id: 'pad', label: 'Pad' },
    ],
    keys: [
        { id: 'fm', label: 'FM Keys' },
        { id: 'piano', label: 'Piano' },
        { id: 'organ', label: 'Organ' },
    ],
};

// Master chain: tracks -> panner -> masterFilter -> drive -> delay -> reverb -> limiter -> analyser -> destination
const limiter = new Tone.Limiter(-1).toDestination();
const analyser = new Tone.Analyser('waveform', 64);
limiter.connect(analyser);

const reverb = new Tone.Reverb({ decay: 2.2, wet: 0 }).connect(limiter);
const delay = new Tone.FeedbackDelay({ delayTime: '8n', feedback: 0.35, wet: 0 }).connect(reverb);
const drive = new Tone.Distortion({ distortion: 0, wet: 0 }).connect(delay);
const masterFilter = new Tone.Filter({ frequency: 20000, type: 'lowpass' }).connect(drive);

// Per-track panners routed into the master FX chain
const panners: Record<TrackId, Tone.Panner> = {
    kick: new Tone.Panner(0).connect(masterFilter),
    snare: new Tone.Panner(0).connect(masterFilter),
    clap: new Tone.Panner(0).connect(masterFilter),
    hihat: new Tone.Panner(0).connect(masterFilter),
    openhat: new Tone.Panner(0).connect(masterFilter),
    bass: new Tone.Panner(0).connect(masterFilter),
    synth: new Tone.Panner(0).connect(masterFilter),
    keys: new Tone.Panner(0).connect(masterFilter),
};

const kick = new Tone.MembraneSynth().connect(panners.kick);
const snare = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.005, decay: 0.15, sustain: 0 },
}).connect(panners.snare);
const clap = new Tone.NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 0.001, decay: 0.2, sustain: 0 },
}).connect(panners.clap);
clap.volume.value = -4;

const hihat = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.06, release: 0.01 },
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 4000,
}).connect(panners.hihat);
hihat.volume.value = -12;

const openhat = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.28, release: 0.05 },
    harmonicity: 5.1,
    modulationIndex: 28,
    resonance: 3500,
}).connect(panners.openhat);
openhat.volume.value = -12;

const bass = new Tone.MonoSynth({
    oscillator: { type: 'sawtooth' },
    filter: { Q: 2, type: 'lowpass', rolloff: -24 },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.2 },
    filterEnvelope: { attack: 0.01, decay: 0.15, sustain: 0.1, baseFrequency: 120, octaves: 2.5 },
}).connect(panners.bass);
bass.volume.value = -6;

const synth = new Tone.PolySynth(Tone.Synth).connect(panners.synth);
synth.volume.value = -8;

const keys = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3,
    modulationIndex: 8,
    envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.6 },
}).connect(panners.keys);
keys.volume.value = -8;

const instruments: Record<TrackId, { volume: { value: number } }> = {
    kick,
    snare,
    clap,
    hihat,
    openhat,
    bass,
    synth,
    keys,
};

const trackPitches: Record<TrackId, number> = {
    kick: 0,
    snare: 0,
    clap: 0,
    hihat: 0,
    openhat: 0,
    bass: 0,
    synth: 0,
    keys: 0,
};

function transposeNote(note: string, semitones: number): string {
    if (semitones === 0) return note;
    return Tone.Frequency(note).transpose(semitones).toNote();
}

export function setTrackInstrument<K extends keyof InstrumentPresetMap>(
    track: K,
    preset: InstrumentPresetMap[K],
) {
    if (track === 'bass') {
        if (preset === 'saw') {
            bass.set({
                oscillator: { type: 'sawtooth' },
                filter: { Q: 2, type: 'lowpass' },
                filterEnvelope: { baseFrequency: 120, octaves: 2.5, decay: 0.15 },
            });
        } else if (preset === 'sub') {
            bass.set({
                oscillator: { type: 'sine' },
                filter: { Q: 1, type: 'lowpass' },
                filterEnvelope: { baseFrequency: 80, octaves: 1.5, decay: 0.25 },
            });
        } else if (preset === 'acid') {
            bass.set({
                oscillator: { type: 'square' },
                filter: { Q: 8, type: 'lowpass' },
                filterEnvelope: { baseFrequency: 200, octaves: 3.5, decay: 0.12 },
            });
        }
    }

    if (track === 'synth') {
        if (preset === 'lead') {
            synth.set({
                oscillator: { type: 'sawtooth' },
                envelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.2 },
            });
        } else if (preset === 'pluck') {
            synth.set({
                oscillator: { type: 'triangle' },
                envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 },
            });
        } else if (preset === 'pad') {
            synth.set({
                oscillator: { type: 'sine' },
                envelope: { attack: 0.15, decay: 0.4, sustain: 0.6, release: 0.8 },
            });
        }
    }

    if (track === 'keys') {
        if (preset === 'fm') {
            keys.set({
                harmonicity: 3,
                modulationIndex: 8,
                envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.6 },
            });
        } else if (preset === 'piano') {
            keys.set({
                harmonicity: 1,
                modulationIndex: 2,
                envelope: { attack: 0.005, decay: 0.45, sustain: 0.05, release: 0.5 },
            });
        } else if (preset === 'organ') {
            keys.set({
                harmonicity: 2,
                modulationIndex: 1,
                envelope: { attack: 0.01, decay: 0.1, sustain: 0.8, release: 0.15 },
            });
        }
    }
}

export function setDrumStyle(track: DrumTrackId, style: DrumStyle) {
    if (track === 'kick') {
        if (style === 'house') {
            kick.set({ pitchDecay: 0.05, octaves: 10, envelope: { decay: 0.35 } });
        } else if (style === '808') {
            kick.set({ pitchDecay: 0.08, octaves: 6, envelope: { decay: 0.7 } });
        } else if (style === 'trap') {
            kick.set({ pitchDecay: 0.03, octaves: 12, envelope: { decay: 0.28 } });
        } else if (style === 'lofi') {
            kick.set({ pitchDecay: 0.06, octaves: 5, envelope: { decay: 0.22 } });
        }
    } else if (track === 'snare') {
        if (style === 'house') {
            snare.set({ noise: { type: 'white' }, envelope: { decay: 0.15 } });
        } else if (style === '808') {
            snare.set({ noise: { type: 'pink' }, envelope: { decay: 0.22 } });
        } else if (style === 'trap') {
            snare.set({ noise: { type: 'white' }, envelope: { decay: 0.1 } });
        } else if (style === 'lofi') {
            snare.set({ noise: { type: 'brown' }, envelope: { decay: 0.18 } });
        }
    } else if (track === 'clap') {
        if (style === 'house') {
            clap.set({ noise: { type: 'pink' }, envelope: { decay: 0.2 } });
        } else if (style === '808') {
            clap.set({ noise: { type: 'pink' }, envelope: { decay: 0.26 } });
        } else if (style === 'trap') {
            clap.set({ noise: { type: 'white' }, envelope: { decay: 0.14 } });
        } else if (style === 'lofi') {
            clap.set({ noise: { type: 'brown' }, envelope: { decay: 0.24 } });
        }
    } else if (track === 'hihat') {
        if (style === 'house') {
            hihat.set({ harmonicity: 5.1, modulationIndex: 32, resonance: 4000, envelope: { decay: 0.06 } });
        } else if (style === '808') {
            hihat.set({ harmonicity: 4.0, modulationIndex: 24, resonance: 3200, envelope: { decay: 0.08 } });
        } else if (style === 'trap') {
            hihat.set({ harmonicity: 6.5, modulationIndex: 40, resonance: 5500, envelope: { decay: 0.04 } });
        } else if (style === 'lofi') {
            hihat.set({ harmonicity: 3.5, modulationIndex: 20, resonance: 2200, envelope: { decay: 0.09 } });
        }
    } else if (track === 'openhat') {
        if (style === 'house') {
            openhat.set({ harmonicity: 5.1, modulationIndex: 28, resonance: 3500, envelope: { decay: 0.28 } });
        } else if (style === '808') {
            openhat.set({ harmonicity: 4.0, modulationIndex: 22, resonance: 2800, envelope: { decay: 0.4 } });
        } else if (style === 'trap') {
            openhat.set({ harmonicity: 6.2, modulationIndex: 36, resonance: 4800, envelope: { decay: 0.2 } });
        } else if (style === 'lofi') {
            openhat.set({ harmonicity: 3.2, modulationIndex: 18, resonance: 2000, envelope: { decay: 0.32 } });
        }
    }
}

export function triggerTrack(
    track: TrackId,
    time: number,
    velocity = 0.8,
    notes?: string[],
    duration?: number,
) {
    const pitchShift = trackPitches[track] || 0;
    const vel = Math.max(0.05, Math.min(1, velocity));
    const melodicDur: Tone.Unit.Time = duration && duration > 0 ? duration : '8n';

    switch (track) {
        case 'kick':
            kick.triggerAttackRelease(transposeNote('C1', pitchShift), duration && duration > 0 ? duration : '8n', time, vel);
            break;
        case 'snare':
            snare.triggerAttackRelease(duration && duration > 0 ? duration : '16n', time, vel);
            break;
        case 'clap':
            clap.triggerAttackRelease(duration && duration > 0 ? duration : '16n', time, vel);
            break;
        case 'hihat':
            hihat.triggerAttackRelease(transposeNote('C6', pitchShift), duration && duration > 0 ? duration : '32n', time, vel);
            break;
        case 'openhat':
            openhat.triggerAttackRelease(transposeNote('C6', pitchShift), duration && duration > 0 ? duration : '8n', time, vel);
            break;
        case 'bass': {
            const targetNote = notes && notes.length > 0 ? notes[0] : DEFAULT_PIANO_NOTES.bass[0];
            bass.triggerAttackRelease(transposeNote(targetNote, pitchShift), melodicDur, time, vel);
            break;
        }
        case 'synth': {
            const targetNotes = notes && notes.length > 0 ? notes : DEFAULT_PIANO_NOTES.synth;
            const transposed = targetNotes.map((n) => transposeNote(n, pitchShift));
            synth.triggerAttackRelease(transposed, melodicDur, time, vel);
            break;
        }
        case 'keys': {
            const targetNotes = notes && notes.length > 0 ? notes : DEFAULT_PIANO_NOTES.keys;
            const transposed = targetNotes.map((n) => transposeNote(n, pitchShift));
            keys.triggerAttackRelease(transposed, melodicDur, time, vel);
            break;
        }
    }
}

export async function previewNote(track: MelodicTrackId, note: string) {
    await startAudio();
    const now = Tone.now();
    triggerTrack(track, now, 0.75, [note]);
}

export function setTrackVolume(track: TrackId, db: number) {
    instruments[track].volume.value = db;
}

export function setTrackPan(track: TrackId, pan: number) {
    panners[track].pan.value = Math.max(-1, Math.min(1, pan));
}

export function setTrackPitch(track: TrackId, semitones: number) {
    trackPitches[track] = semitones;
}

export async function startAudio() {
    await Tone.start();
}

export function setMasterReverb(wet: number) {
    reverb.wet.value = wet;
}

export function setMasterFilter(freq: number) {
    masterFilter.frequency.value = freq;
}

export function setMasterDelay(wet: number) {
    delay.wet.value = wet;
}

export function setMasterDrive(amount: number) {
    drive.distortion = amount;
    drive.wet.value = amount > 0 ? Math.min(1, amount * 1.2) : 0;
}

export function getMasterAnalyser(): Tone.Analyser {
    return analyser;
}

// Convert AudioBuffer to downloadable WAV Blob
function audioBufferToWav(buffer: AudioBuffer): Blob {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const out = new ArrayBuffer(length);
    const view = new DataView(out);
    const channels: Float32Array[] = [];
    let offset = 0;
    let pos = 0;

    const setUint16 = (data: number) => {
        view.setUint16(pos, data, true);
        pos += 2;
    };
    const setUint32 = (data: number) => {
        view.setUint32(pos, data, true);
        pos += 4;
    };

    // RIFF identifier
    setUint32(0x46464952);
    setUint32(length - 8);
    setUint32(0x45564157);
    // fmt chunk
    setUint32(0x20746d66);
    setUint32(16);
    setUint16(1);
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan);
    setUint16(numOfChan * 2);
    setUint16(16);
    // data chunk
    setUint32(0x61746164);
    setUint32(length - pos - 4);

    for (let i = 0; i < buffer.numberOfChannels; i++) {
        channels.push(buffer.getChannelData(i));
    }

    while (pos < length) {
        for (let i = 0; i < numOfChan; i++) {
            let sample = Math.max(-1, Math.min(1, channels[i][offset]));
            sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
            view.setInt16(pos, sample, true);
            pos += 2;
        }
        offset++;
    }

    return new Blob([out], { type: 'audio/wav' });
}

export async function exportProjectToWav(project: ProjectData): Promise<Blob> {
    const barsToRender = project.mode === 'song' ? project.songChain : [project.activePattern];
    const stepDuration = 60 / project.bpm / 4; // 16th note in seconds
    const totalDuration = barsToRender.length * STEPS * stepDuration + 1.5; // extra tail for reverb/delay

    const hasSolo = Object.values(project.solo).some(Boolean);
    const trackIds = Object.keys(project.volumes) as TrackId[];

    const buffer = await Tone.Offline(({ transport }) => {
        transport.bpm.value = project.bpm;
        transport.swing = project.swing;
        transport.swingSubdivision = '16n';

        const offLimiter = new Tone.Limiter(-1).toDestination();
        const offReverb = new Tone.Reverb({ decay: 2.2, wet: project.reverb }).connect(offLimiter);
        const offDelay = new Tone.FeedbackDelay({
            delayTime: '8n',
            feedback: 0.35,
            wet: project.delay,
        }).connect(offReverb);
        const offDrive = new Tone.Distortion({
            distortion: project.drive,
            wet: project.drive > 0 ? Math.min(1, project.drive * 1.2) : 0,
        }).connect(offDelay);
        const offFilter = new Tone.Filter({ frequency: project.filterFreq, type: 'lowpass' }).connect(offDrive);

        const offPanners: Record<TrackId, Tone.Panner> = {
            kick: new Tone.Panner(project.pans.kick).connect(offFilter),
            snare: new Tone.Panner(project.pans.snare).connect(offFilter),
            clap: new Tone.Panner(project.pans.clap).connect(offFilter),
            hihat: new Tone.Panner(project.pans.hihat).connect(offFilter),
            openhat: new Tone.Panner(project.pans.openhat).connect(offFilter),
            bass: new Tone.Panner(project.pans.bass).connect(offFilter),
            synth: new Tone.Panner(project.pans.synth).connect(offFilter),
            keys: new Tone.Panner(project.pans.keys).connect(offFilter),
        };

        const offKick = new Tone.MembraneSynth().connect(offPanners.kick);
        offKick.volume.value = project.volumes.kick;
        const offSnare = new Tone.NoiseSynth({
            noise: { type: 'white' },
            envelope: { attack: 0.005, decay: 0.15, sustain: 0 },
        }).connect(offPanners.snare);
        offSnare.volume.value = project.volumes.snare;
        const offClap = new Tone.NoiseSynth({
            noise: { type: 'pink' },
            envelope: { attack: 0.001, decay: 0.2, sustain: 0 },
        }).connect(offPanners.clap);
        offClap.volume.value = project.volumes.clap;
        const offHihat = new Tone.MetalSynth({
            envelope: { attack: 0.001, decay: 0.06, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
        }).connect(offPanners.hihat);
        offHihat.volume.value = project.volumes.hihat;
        const offOpenhat = new Tone.MetalSynth({
            envelope: { attack: 0.001, decay: 0.28, release: 0.05 },
            harmonicity: 5.1,
            modulationIndex: 28,
            resonance: 3500,
        }).connect(offPanners.openhat);
        offOpenhat.volume.value = project.volumes.openhat;
        const offBass = new Tone.MonoSynth({
            oscillator: { type: project.instruments.bass === 'sub' ? 'sine' : project.instruments.bass === 'acid' ? 'square' : 'sawtooth' },
            filter: { Q: project.instruments.bass === 'acid' ? 8 : 2, type: 'lowpass', rolloff: -24 },
            envelope: { attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.2 },
            filterEnvelope: { attack: 0.01, decay: 0.15, sustain: 0.1, baseFrequency: 120, octaves: 2.5 },
        }).connect(offPanners.bass);
        offBass.volume.value = project.volumes.bass;
        const offSynth = new Tone.PolySynth(Tone.Synth).connect(offPanners.synth);
        offSynth.volume.value = project.volumes.synth;
        const offKeys = new Tone.PolySynth(Tone.FMSynth, {
            harmonicity: 3,
            modulationIndex: 8,
            envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.6 },
        }).connect(offPanners.keys);
        offKeys.volume.value = project.volumes.keys;

        barsToRender.forEach((patternIdx, barIdx) => {
            const patternData = project.patterns[patternIdx];
            if (!patternData) return;

            for (let step = 0; step < STEPS; step++) {
                const time = (barIdx * STEPS + step) * stepDuration;
                trackIds.forEach((id) => {
                    const isAudible = hasSolo ? project.solo[id] : !project.muted[id];
                    if (!isAudible || !patternData.grid[id][step]) return;

                    const vel = patternData.velocities[id][step] ?? 0.8;
                    const pitchShift = project.pitches[id] ?? 0;

                    if (id === 'kick') offKick.triggerAttackRelease(transposeNote('C1', pitchShift), '8n', time, vel);
                    else if (id === 'snare') offSnare.triggerAttackRelease('16n', time, vel);
                    else if (id === 'clap') offClap.triggerAttackRelease('16n', time, vel);
                    else if (id === 'hihat') offHihat.triggerAttackRelease(transposeNote('C6', pitchShift), '32n', time, vel);
                    else if (id === 'openhat') offOpenhat.triggerAttackRelease(transposeNote('C6', pitchShift), '8n', time, vel);
                    else if (isMelodicTrack(id)) {
                        const notes = patternData.pianoRoll[id][step];
                        const target = notes && notes.length > 0 ? notes : DEFAULT_PIANO_NOTES[id];
                        const transposed = target.map((n) => transposeNote(n, pitchShift));
                        if (id === 'bass') offBass.triggerAttackRelease(transposed[0], '8n', time, vel);
                        else if (id === 'synth') offSynth.triggerAttackRelease(transposed, '8n', time, vel);
                        else if (id === 'keys') offKeys.triggerAttackRelease(transposed, '8n', time, vel);
                    }
                });
            }
        });
    }, totalDuration);

    return audioBufferToWav(buffer.get() as AudioBuffer);
}
