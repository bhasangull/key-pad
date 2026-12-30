<script lang="ts">
	import { onMount } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { type Lang, useTranslations } from '../../i18n';
	import { setWalkerPosition } from '../background/dither-input';
	import { keyPadAudio } from './key-pad-audio';
	import {
		directions,
		keyLift,
		keyRestHeight,
		keyShape,
		project,
		slidePastKeys,
		unproject,
	} from './key-pad-geometry';
	import KeyFace from './KeyFace.svelte';
	import KeyPadMascot from './KeyPadMascot.svelte';
	import KeyPaint from './KeyPaint.svelte';

	let { locale }: { locale: Lang } = $props();
	const t = $derived(useTranslations(locale));
	const id = $props.id();

	const targetPath = keyShape(keyRestHeight + keyLift);
	type Key = (typeof directions)[number];
	type Name = Key['name'];
	type Source = string | number;

	const rest = keyRestHeight;
	const speed = 2.8;
	const initial = unproject(-1.82, 0.91);
	const heights = $state({ up: rest, left: rest, down: rest, right: rest });
	const velocities = { up: 0, left: 0, down: 0, right: 0 };
	const audio = keyPadAudio();
	let muted = $state(false);
	let held = $state<{ source: Source; name: Name }[]>([]);
	let hover = $state<Name>();
	let actor = $state({ ...initial, gait: 0, angle: 0, facing: 0, strength: 0, impact: 0 });
	let blinks = $state(false);
	let sleeps = $state(false);
	let look = $state({ x: 0, y: 0 });
	let hasPointer = false;
	let sleepTimer: ReturnType<typeof setTimeout> | undefined;
	let vx = 0;
	let vy = 0;
	let targetAngle = $state(0);
	let turn = $derived(prefersReducedMotion.current ? 0 : targetAngle - actor.angle);
	const compass = ['s', 'se', 'e', 'ne', 'n', 'nw', 'w', 'sw'] as const;
	const sector = Math.PI / 4;
	const facingThreshold = sector / 2 + Math.PI / 30;
	const facing = $derived(
		compass[((actor.facing % compass.length) + compass.length) % compass.length],
	);
	let svg: SVGSVGElement;
	let width = $state(1024);
	let height = $state(768);
	let sceneTop = $state(0);
	let sceneLeft = $state(0);
	let viewportWidth = $state(1024);
	let viewportHeight = $state(768);
	let crowned = $state(false);
	let portrait: HTMLElement | undefined;
	let raf = 0;
	let last = 0;
	// Keep the keys at a comfortable size while the walkable area fills the viewport.
	const unit = $derived(Math.min(width / 5.6, height / 4.9, Math.max(40, (height - 252) / 3), 110));
	const viewWidth = $derived(width / unit);
	const viewHeight = $derived(height / unit);
	const centerX = 0;
	// Leave space below the keys for the two-line caption.
	const centerY = 0.12;
	// Share scene coordinates before the browser measures the viewport and during page transitions.
	const viewBox = $derived(
		`${centerX - viewWidth / 2} ${centerY - viewHeight / 2} ${viewWidth} ${viewHeight}`,
	);
	// The keys stay in the page layout. Map the four viewport edges into their coordinates.
	const originX = $derived(sceneLeft + width / 2);
	const originY = $derived(sceneTop + height / 2);
	const leftEdge = $derived(centerX - originX / unit + 0.21);
	const rightEdge = $derived(centerX + (viewportWidth - originX) / unit - 0.21);
	const topEdge = $derived(centerY - originY / unit + (crowned ? 0.59 : 0.47));
	const bottomEdge = $derived(centerY + (viewportHeight - originY) / unit - 0.09);
	const active = $derived(new Set(held.map(({ name }) => name)));
	const [actorX, actorY] = $derived(project(actor.x, actor.y));
	const clientX = $derived(originX + (actorX - centerX) * unit);
	const clientY = $derived(originY + (actorY - centerY - 0.23) * unit);
	$effect(() => {
		setWalkerPosition({ x: clientX, y: clientY });
		if (crowned || active.size === 0 || clientY > 150) return;
		const photo = portrait?.getBoundingClientRect();
		const x = photo ? photo.left + photo.width / 2 : viewportWidth / 2;
		const y = photo ? photo.top + photo.height / 2 : 32;
		if (Math.hypot(clientX - x, clientY - y) < (photo?.width ?? 40) / 2 + unit * 0.14)
			crowned = true;
	});

	function wake() {
		if (raf) return;
		last = performance.now();
		raf = requestAnimationFrame(tick);
	}

	function wakeMascot() {
		sleeps = false;
		clearTimeout(sleepTimer);
		sleepTimer = setTimeout(() => {
			if (active.size === 0) {
				sleeps = true;
				look = { x: 0, y: 0 };
			}
		}, 22_000);
	}

	function press(source: Source, name: Name) {
		if (held.some((item) => item.source === source)) return;
		if (!active.has(name)) {
			audio.key(true);
			if (!prefersReducedMotion.current) velocities[name] = -5.4;
		}
		wakeMascot();
		blinks = false;
		look = { x: 0, y: 0 };
		held = [...held, { source, name }];
		walk(1 / 60);
		wake();
	}

	function release(source: Source) {
		const released = held.find((item) => item.source === source);
		if (!released) return;
		held = held.filter((item) => item.source !== source);
		if (held.every((item) => item.name !== released.name)) audio.key(false);
		if (held.length === 0) wakeMascot();
		wake();
	}

	function clearInputs() {
		held = [];
		hover = undefined;
		resetGaze();
		wake();
	}

	function walk(dt: number) {
		let dx = 0;
		let dy = 0;
		for (const key of directions) {
			if (!active.has(key.name)) continue;
			dx += key.dx;
			dy += key.dy;
		}
		const length = Math.hypot(dx, dy);
		const goalX = length ? (speed * dx) / length : 0;
		const goalY = length ? (speed * dy) / length : 0;

		// Integrate the same velocity curve at every refresh rate.
		const drag = length ? 16 : 23;
		const blend = 1 - Math.exp(-drag * dt);
		const travelX = goalX * dt + ((vx - goalX) * blend) / drag;
		const travelY = goalY * dt + ((vy - goalY) * blend) / drag;
		vx += (goalX - vx) * blend;
		vy += (goalY - vy) * blend;
		if (length === 0 && Math.hypot(vx, vy) < 0.012) {
			vx = 0;
			vy = 0;
		}

		let screenX = actorX;
		let screenY = actorY;
		const steps = Math.max(1, Math.ceil(dt * 120));
		const [stepX, stepY] = project(travelX / steps, travelY / steps);
		for (let step = 0; step < steps; step++) {
			const [nextX, nextY] = slidePastKeys(screenX, screenY, stepX, stepY);
			screenX = Math.max(leftEdge, Math.min(rightEdge, nextX));
			screenY = Math.max(topEdge, Math.min(bottomEdge, nextY));
		}
		const { x, y } = unproject(screenX, screenY);
		const distance = Math.hypot(x - actor.x, y - actor.y);
		if (length > 0) {
			// Look along the slope while sliding, even when only D or A is held.
			const [lookX, lookY] =
				distance > 0.0001 ? [screenX - actorX, screenY - actorY] : project(dx, dy);
			const heading = Math.atan2(lookX, lookY);
			targetAngle =
				actor.angle + Math.atan2(Math.sin(heading - actor.angle), Math.cos(heading - actor.angle));
		}
		const reduced = prefersReducedMotion.current;
		const turn = targetAngle - actor.angle;
		const angle =
			reduced || Math.abs(turn) < 0.004
				? targetAngle
				: actor.angle + turn * (1 - Math.exp(-22 * dt));
		const delta = angle - actor.facing * sector;
		const difference = Math.atan2(Math.sin(delta), Math.cos(delta));
		const facing =
			Math.abs(difference) > facingThreshold ? Math.round(angle / sector) : actor.facing;
		const effort = dt > 0 ? Math.min(1, distance / (speed * dt)) : 0;
		const easedStrength = actor.strength + (effort - actor.strength) * (1 - Math.exp(-15 * dt));
		const strength = reduced || easedStrength < 0.004 ? 0 : easedStrength;
		const gait = actor.gait + distance * 13.5;
		const expectedStep = Math.hypot(travelX, travelY);
		const impactTarget =
			length > 0 && expectedStep > 0.004 && distance < expectedStep * 0.35 ? 1 : 0;
		const impact = reduced
			? 0
			: actor.impact + (impactTarget - actor.impact) * (1 - Math.exp(-19 * dt));
		const nextImpact = impact < 0.004 ? 0 : impact;
		// One carpet sample per stride keeps the rapid foot animation quiet.
		const stride = 2 * Math.PI;
		if (Math.floor(gait / stride) > Math.floor(actor.gait / stride)) {
			audio.step(effort);
		}
		actor = { x, y, angle, facing, strength, gait, impact: nextImpact };
		return Math.hypot(vx, vy) > 0 || angle !== targetAngle || strength > 0 || nextImpact > 0;
	}

	function tick(now: number) {
		const dt = Math.max(0, Math.min((now - last) / 1000, 0.08));
		last = now;
		const isWalking = walk(dt);
		let isSettling = false;
		for (const { name } of directions) {
			const isPressed = active.has(name);
			const target = rest + (isPressed ? -0.16 : hover === name ? keyLift : 0);
			if (prefersReducedMotion.current) {
				heights[name] = target;
				velocities[name] = 0;
				continue;
			}
			// Short integration steps keep the stiff spring stable on slower displays.
			let height = heights[name];
			let velocity = velocities[name];
			const steps = Math.max(1, Math.ceil(dt * 240));
			const interval = dt / steps;
			for (let step = 0; step < steps; step++) {
				const spring = isPressed ? 1950 : 1100;
				const damping = isPressed ? 84 : 43;
				velocity += (spring * (target - height) - damping * velocity) * interval;
				height += velocity * interval;
			}
			const isMoving = Math.abs(height - target) > 0.0005 || Math.abs(velocity) > 0.004;
			heights[name] = isMoving ? height : target;
			velocities[name] = isMoving ? velocity : 0;
			isSettling ||= isMoving;
		}
		raf = isSettling || isWalking || active.size > 0 ? requestAnimationFrame(tick) : 0;
	}

	const keyboardSource = (event: KeyboardEvent) => event.code || event.key;

	function onKeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
		if (
			event.isComposing ||
			(event.target instanceof Element &&
				event.target.closest(
					'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
				))
		)
			return;
		const letter = event.key.toLowerCase();
		const key = directions.find(
			({ name, letter: cap }) =>
				letter === cap.toLowerCase() || letter === 'arrow' + name || event.code === 'Key' + cap,
		);
		if (!key) return;
		event.preventDefault();
		press(keyboardSource(event), key.name);
	}

	function onKeyControl(event: KeyboardEvent, name: Name, isDown: boolean) {
		if (event.key !== ' ' && event.key !== 'Enter') return;
		event.preventDefault();
		if (isDown) press('button:' + name, name);
		else release('button:' + name);
	}

	function onPointerdown(event: PointerEvent, key: Name) {
		if (event.button !== 0) return;
		event.preventDefault();
		if (event.currentTarget instanceof Element)
			event.currentTarget.setPointerCapture(event.pointerId);
		press(event.pointerId, key);
	}

	function setHover(event: PointerEvent, name?: Name) {
		if (event.pointerType !== 'mouse') return;
		hover = name;
		wake();
	}

	function resetGaze() {
		hasPointer = false;
		look = { x: 0, y: 0 };
	}

	function trackPointer(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || prefersReducedMotion.current || active.size > 0) return;
		const dx = (event.clientX - clientX) / unit;
		const dy = (event.clientY - clientY) / unit + 0.05;
		const distance = Math.hypot(dx, dy);
		const isInView = dx * Math.sin(actor.angle) + dy * Math.cos(actor.angle) > 0;
		if (!isInView || distance > 1.3 || Math.cos(actor.angle) < -0.22) {
			if (hasPointer) resetGaze();
			return;
		}
		if (!hasPointer) wakeMascot();
		hasPointer = true;
		look = { x: dx * 0.014, y: dy * 0.01 };
	}

	function measure() {
		const rect = svg.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		sceneTop = rect.top;
		sceneLeft = rect.left;
		width = rect.width;
		height = rect.height;
		viewportWidth = document.documentElement.clientWidth;
		viewportHeight = window.innerHeight;
		const x = Math.max(leftEdge, Math.min(rightEdge, actorX));
		const y = Math.max(topEdge, Math.min(bottomEdge, actorY));
		if (x !== actorX || y !== actorY) actor = { ...actor, ...unproject(x, y) };
	}
	onMount(() => {
		portrait = document.querySelector<HTMLElement>('[data-profile-card] img') ?? undefined;
		audio.preload();
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(svg);
		let reopenEyes: ReturnType<typeof setTimeout> | undefined;
		let blinkTimer: ReturnType<typeof setTimeout>;
		function scheduleBlink() {
			blinkTimer = setTimeout(
				() => {
					if (!sleeps && !document.hidden && active.size === 0 && actor.strength < 0.015) {
						blinks = true;
						reopenEyes = setTimeout(() => (blinks = false), 120);
						if (!hasPointer && !prefersReducedMotion.current) {
							look = { x: (Math.random() - 0.5) * 0.021, y: -0.003 };
						}
					}
					scheduleBlink();
				},
				3000 + Math.random() * 4000,
			);
		}
		scheduleBlink();
		wakeMascot();
		return () => {
			clearTimeout(blinkTimer);
			clearTimeout(sleepTimer);
			clearTimeout(reopenEyes);
			observer.disconnect();
			setWalkerPosition();
			if (raf) cancelAnimationFrame(raf);
			audio.dispose();
		};
	});
</script>

<svelte:window
	onkeydown={onKeydown}
	onkeyup={(event) => release(keyboardSource(event))}
	onblur={clearInputs}
	onscroll={measure}
	onresize={measure}
	onpointermove={trackPointer}
/>

{#snippet mascot()}
	<g
		class="mascot"
		data-depth="mascot"
		data-walker
		data-facing={facing}
		data-x={actor.x}
		data-y={actor.y}
		transform={`translate(${actorX} ${actorY})`}
		aria-hidden="true"
	>
		<KeyPadMascot
			angle={actor.angle}
			{turn}
			gait={actor.gait}
			strength={actor.strength}
			{blinks}
			{sleeps}
			{look}
			impact={actor.impact}
			canBreathe={active.size === 0}
		/>
		{#if crowned}
			<g
				transform={`translate(0 ${-0.389 - Math.abs(Math.sin(actor.gait)) * actor.strength * 0.018}) rotate(-7)`}
			>
				<g class="crown" data-crown>
					<path
						d="M-.086 0 -.12 -.115 -.047 -.073 0 -.151 .052 -.073 .12 -.115 .086 0Z"
						stroke="#694329"
						stroke-linejoin="round"
						stroke-width=".014"
						fill="#ffcd58"
					/>
					<path d="M-.078 -.025H.078" stroke="#fff2b1" stroke-width=".013" stroke-linecap="round" />
					<circle cy="-.067" r=".021" fill="#e06c53" />
				</g>
			</g>
		{/if}
	</g>
{/snippet}

<section
	class="key-pad"
	style:height={`${unit * 3}px`}
	data-key-pad
	aria-label={t('lab.keyPad.title')}
>
	<svg
		role="group"
		class="scene"
		bind:this={svg}
		{viewBox}
		aria-label={t('lab.keyPad.directions')}
		onlostpointercapture={(event) => release(event.pointerId)}
		onpointercancel={(event) => release(event.pointerId)}
		onpointerup={(event) => release(event.pointerId)}
		onpointerleave={resetGaze}
	>
		<KeyPaint {id} />
		{#each directions as key (key.name)}
			{@const [x, y] = key.center}
			<ellipse
				cx={x + 0.04}
				cy={y + 0.1}
				rx="1.1"
				ry=".73"
				fill={'url(#' + id + '-shadow)'}
				pointer-events="none"
			/>
		{/each}
		{#each directions as key (key.name)}
			{@const [x, y] = key.center}
			{@const height = heights[key.name]}

			<g
				class="key"
				data-direction={key.name}
				data-held={active.has(key.name) ? '' : undefined}
				data-height={height}
				transform={`translate(${x} ${y})`}
				role="button"
				tabindex="0"
				aria-label={t(`lab.keyPad.${key.name}`) + ' (' + key.letter + ')'}
				onkeydown={(event) => onKeyControl(event, key.name, true)}
				onkeyup={(event) => onKeyControl(event, key.name, false)}
				onblur={() => release('button:' + key.name)}
				onpointerdown={(event) => onPointerdown(event, key.name)}
				onpointerenter={(event) => setHover(event, key.name)}
				onpointerleave={(event) => setHover(event)}
			>
				<path class="target" d={targetPath} fill="transparent" />
				<KeyFace {id} {key} {height} />
			</g>
		{/each}
	</svg>
	<svg class="scene walker-layer" {viewBox} aria-hidden="true">
		{@render mascot()}
	</svg>
	<button
		type="button"
		class="sound"
		aria-label={t(muted ? 'lab.keyPad.soundOff' : 'lab.keyPad.soundOn')}
		aria-pressed={!muted}
		onclick={() => {
			muted = !muted;
			audio.setMuted(muted);
		}}
	>
		<svg
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			stroke-linejoin="round"
			stroke-linecap="round"
			stroke-width="1.6"
			aria-hidden="true"
		>
			<path d="M3 9h4l5-4v14l-5-4H3z" />
			{#if muted}
				<path d="m16 10 5 5m-5 0 5-5" />
			{:else}
				<path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
			{/if}
		</svg>
	</button>
</section>

<style>
	:global(body):has(.key-pad) {
		overflow-x: clip;
	}
	:global(#main-content:focus-visible):has(.key-pad) {
		outline: none;
	}
	.key-pad {
		min-height: clamp(16rem, 50svh, 25rem);
		--scene-ink: #4c443f;
		--mascot: #fff8e9;
		--mascot-foot: #cb9b73;
		--mascot-shadow: #241b16;
		-webkit-user-select: none;
		user-select: none;
	}
	:global(.dark) .key-pad {
		--mascot-shadow: #050403;
	}
	.walker-layer {
		overflow: visible;
		z-index: 51;
	}
	@media (prefers-reduced-motion: no-preference) {
		.crown {
			animation: unlock 480ms ease-out;
		}
		@keyframes unlock {
			0% {
				opacity: 0;
				transform: translateY(-0.18px) scale(0.6);
			}
			60% {
				opacity: 1;
				transform: translateY(0.012px) scale(1.12);
			}
			100% {
				transform: translateY(0) scale(1);
			}
		}
	}
	.scene {
		position: absolute;
		top: var(--lab-heading, 0px);
		left: 50%;
		translate: -50% 0;
		width: 100vw;
		height: calc(100% - var(--lab-heading, 0px));
		pointer-events: none;
		-webkit-user-select: none;
		user-select: none;
	}
	.key {
		pointer-events: none;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		outline: none;
	}
	.target {
		pointer-events: all;
	}
	.key:focus-visible :global(.cap) {
		stroke: #997452;
		stroke-width: 0.038;
	}
	.sound {
		position: absolute;
		top: 0.25rem;
		right: 0;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		color: var(--muted);
		border-radius: 50%;
	}
	.sound:hover,
	.sound:focus-visible {
		color: var(--fg);
	}
</style>
