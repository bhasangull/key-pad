// CC0 recordings, trimmed, filtered and level-matched in key-pad-sfx.wav:
// bigmonmulgrew - https://freesound.org/people/bigmonmulgrew/sounds/378083/
// Froey_ - https://freesound.org/people/Froey_/sounds/760715/
const press = { offset: 0, duration: 0.065, gain: 0.9 };
const release = { offset: 0.08, duration: 0.065, gain: 0.58 };
const steps = [0.16, 0.32, 0.48].map((offset, index) => ({
	offset,
	duration: 0.14,
	gain: 0.75 * (index === 1 ? 0.49 : 0.62),
}));

async function loadSamples() {
	if (typeof OfflineAudioContext === 'undefined') return;
	try {
		const response = await fetch('/lab-media/key-pad-sfx.wav');
		if (!response.ok) return;
		const decoder = new OfflineAudioContext(1, 1, 32_000);
		return await decoder.decodeAudioData(await response.arrayBuffer());
	} catch {
		// The keypad remains playable without sound.
		return;
	}
}

export function keyPadAudio() {
	let context: AudioContext | undefined;
	let samples: Promise<AudioBuffer | undefined> | undefined;
	let previous = 0;
	let isMuted = false;

	async function play(clip: typeof press, rate: number, volume = 1) {
		if (isMuted || !samples || typeof AudioContext === 'undefined') return;
		context ??= new AudioContext();
		const audio = context;
		if (audio.state === 'suspended') void audio.resume().catch(() => {});
		const requested = performance.now();
		const buffer = await samples;
		if (!buffer || isMuted || audio.state === 'closed' || performance.now() - requested > 100)
			return;

		const source = audio.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = rate;
		const gain = audio.createGain();
		gain.gain.value = clip.gain * volume;
		source.connect(gain).connect(audio.destination);
		source.start(0, clip.offset, clip.duration);
	}

	return {
		preload() {
			samples = loadSamples();
		},
		key(isPressed: boolean) {
			void play(isPressed ? press : release, 0.98 + Math.random() * 0.04);
		},
		step(effort: number) {
			previous = (previous + 1 + Math.floor(Math.random() * (steps.length - 1))) % steps.length;
			void play(steps[previous], 1.02 + Math.random() * 0.08, 0.45 + 0.55 * effort);
		},
		setMuted(shouldMute: boolean) {
			isMuted = shouldMute;
			if (!isMuted && context?.state === 'suspended') void context.resume().catch(() => {});
		},
		dispose() {
			isMuted = true;
			if (context && context.state !== 'closed') void context.close().catch(() => {});
		},
	};
}
