// Build short, non-looping effects in memory when the first input unlocks audio.
type Effect = 'down' | 'up' | 'step';
function synthesize(audio: AudioContext, effect: Effect) {
	const isStep = effect === 'step';
	const isDown = effect === 'down';
	const rate = audio.sampleRate;
	const buffer = audio.createBuffer(1, Math.round(rate * (isStep ? 0.15 : 0.07)), rate);
	const samples = buffer.getChannelData(0);
	const cutoff = (frequency: number) => 1 - Math.exp((-2 * Math.PI * frequency) / rate);
	const high = cutoff(isStep ? 1350 : 4100);
	const low = cutoff(isStep ? 145 : 510);
	let bass = 0,
		air = 0,
		energy = 0;
	for (let i = 0; i < samples.length; i++) {
		const t = i / rate;
		const noise = Math.random() * 2 - 1;
		bass += (noise - bass) * low;
		air += (noise - air) * high;
		const grain = air - bass;
		if (isStep) {
			// A low heel impact followed by a softer, longer brush against fabric.
			const brush = Math.exp(-(((t - 0.069) / 0.033) ** 2));
			const heel = Math.exp(-(((t - 0.027) / 0.017) ** 2));
			samples[i] = bass * (heel + brush * 0.65) + grain * (0.09 * heel + 0.16 * brush);
		} else {
			// Fast switch contact, plastic housing resonance, then a quieter return tap.
			const phase = 2 * Math.PI * t * (isDown ? 1 : 1.36);
			const shell =
				0.3 * Math.sin(phase * 316) * Math.exp(-t * 105) +
				0.22 * Math.sin(phase * 763) * Math.exp(-t * 168);
			const tap = Math.exp(-Math.abs(t - (isDown ? 0.006 : 0.003)) * 720);
			samples[i] = shell + grain * (Math.exp(-t * 285) + 0.7 * tap);
		}
		samples[i] *= Math.min(
			1,
			t / (isStep ? 0.008 : 0.00035),
			(samples.length - 1 - i) / (0.004 * rate),
		);
		energy += samples[i] ** 2;
	}
	const level = isStep ? 0.009 : isDown ? 0.044 : 0.024;
	const gain = level / Math.sqrt(energy / samples.length);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i] * gain);
	return buffer;
}

export function keyPadAudio() {
	let audio: AudioContext | undefined;
	const clips = new Map<Effect, AudioBuffer>();
	let isMuted = false;
	function play(effect: Effect, volume = 1) {
		if (isMuted || typeof AudioContext === 'undefined') return;
		try {
			audio ??= new AudioContext();
			if (audio.state === 'suspended') void audio.resume().catch(() => {});
			const clip = clips.get(effect) ?? synthesize(audio, effect);
			clips.set(effect, clip);
			const source = audio.createBufferSource();
			source.buffer = clip;
			source.playbackRate.value = 1 + (Math.random() - 0.5) * (effect === 'step' ? 0.19 : 0.06);
			const gain = audio.createGain();
			gain.gain.value = volume;
			source.connect(gain).connect(audio.destination);
			source.start();
		} catch {
			// Input and movement still work when the browser blocks audio.
			return;
		}
	}
	return {
		key(isPressed: boolean) {
			play(isPressed ? 'down' : 'up');
		},
		step(effort: number) {
			play('step', 0.45 + 0.55 * effort);
		},
		setMuted(shouldMute: boolean) {
			isMuted = shouldMute;
		},
		dispose() {
			isMuted = true;
			clips.clear();
			if (audio && audio.state !== 'closed') void audio.close().catch(() => {});
		},
	};
}
