import switchUrl from './switch.wav?inline';

// The short inline recording contains a downstroke and a separate return click.
function decodeSwitch(audio: AudioContext) {
	const encoded = switchUrl.slice(switchUrl.indexOf(',') + 1);
	const bytes = Uint8Array.from(atob(encoded), (c) => c.codePointAt(0)!);
	return audio.decodeAudioData(bytes.buffer);
}
function footstep(audio: AudioContext) {
	const rate = audio.sampleRate;
	const buffer = audio.createBuffer(1, Math.round(rate * 0.15), rate);
	const samples = buffer.getChannelData(0);
	const cutoff = (frequency: number) => 1 - Math.exp((-2 * Math.PI * frequency) / rate);
	const high = cutoff(1350);
	const low = cutoff(145);
	let bass = 0,
		air = 0,
		energy = 0;
	for (let i = 0; i < samples.length; i++) {
		const t = i / rate;
		const noise = Math.random() * 2 - 1;
		bass += (noise - bass) * low;
		air += (noise - air) * high;
		const grain = air - bass;

		// A low heel impact followed by a softer, longer brush against fabric.
		const brush = Math.exp(-(((t - 0.069) / 0.033) ** 2));
		const heel = Math.exp(-(((t - 0.027) / 0.017) ** 2));
		samples[i] = bass * (heel + brush * 0.65) + grain * (0.09 * heel + 0.16 * brush);
		samples[i] *= Math.min(1, t / 0.008, (samples.length - 1 - i) / (0.004 * rate));
		energy += samples[i] ** 2;
	}
	const level = 0.009;
	const gain = level / Math.sqrt(energy / samples.length);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i] * gain);
	return buffer;
}

export function keyPadAudio() {
	let audio: AudioContext | undefined;
	let keys: Promise<AudioBuffer> | undefined;
	let step: AudioBuffer | undefined;
	let isMuted = false;
	async function play(effect: 'down' | 'up' | 'step', volume: number) {
		if (isMuted || typeof AudioContext === 'undefined') return;
		try {
			audio ??= new AudioContext();
			if (audio.state === 'suspended') void audio.resume().catch(() => {});
			const clip =
				effect === 'step' ? (step ??= footstep(audio)) : await (keys ??= decodeSwitch(audio));
			if (isMuted || audio.state === 'closed') return;
			const source = audio.createBufferSource();
			source.buffer = clip;
			source.playbackRate.value = 1 + (Math.random() - 0.5) * (effect === 'step' ? 0.19 : 0.06);
			const gain = audio.createGain();
			gain.gain.value = volume;
			source.connect(gain).connect(audio.destination);
			if (effect === 'step') source.start();
			else source.start(0, effect === 'down' ? 0 : 0.08, 0.065);
		} catch {
			// Input and movement still work when the browser blocks audio.
			return;
		}
	}
	return {
		key(isPressed: boolean) {
			void play(isPressed ? 'down' : 'up', isPressed ? 0.9 : 0.58);
		},
		step(effort: number) {
			void play('step', 0.45 + 0.55 * effort);
		},
		setMuted(shouldMute: boolean) {
			isMuted = shouldMute;
		},
		dispose() {
			isMuted = true;
			keys = undefined;
			step = undefined;
			if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
		},
	};
}
