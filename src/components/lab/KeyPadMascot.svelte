<script lang="ts">
	let {
		angle,
		turn,
		gait,
		strength,
		blinks,
		sleeps,
		look,
		impact,
		canBreathe,
	}: {
		angle: number;
		turn: number;
		gait: number;
		strength: number;
		blinks: boolean;
		sleeps: boolean;
		look: { x: number; y: number };
		impact: number;
		canBreathe: boolean;
	} = $props();

	const front = $derived(Math.cos(angle));
	const side = $derived(Math.sin(angle));
	const waist = $derived(0.139 + 0.028 * Math.abs(front));
	const brow = $derived(0.035 + side * 0.027 - Math.max(0, -front) * 0.034);
	const bob = $derived(Math.abs(Math.sin(gait)) * strength * 0.018);
	const tilt = $derived(Math.max(-3, Math.min(3, turn * 4)) + side * strength * 1.4);
	const faceVisibility = $derived(Math.max(0, Math.min(1, (front + 0.24) / 0.2)));
	const feet = $derived(
		[-1, 1]
			.map((index) => {
				const phase = ((gait / (2 * Math.PI) + (index === -1 ? 0.5 : 0)) % 1) * 2;
				const reach = (phase < 1 ? 1 - 2 * phase : -Math.cos((phase - 1) * Math.PI)) * strength;
				const lift = phase > 1 ? Math.sin((phase - 1) * Math.PI) * strength * 0.041 : 0;
				return {
					x: index * front * 0.074 + reach * side * 0.102,
					y: -index * side * 0.032 + reach * front * 0.073 - lift,
					depth: -index * side + reach * front * 0.35,
				};
			})
			.toSorted((a, b) => a.depth - b.depth),
	);
	const eyes = $derived(
		[-1, 1].map((index) => ({
			index,
			x: side * 0.087 + index * front * 0.05,
			y: -0.281 + index * side * 0.014,
			visibility:
				faceVisibility * Math.max(0, Math.min(1, (front - index * side * 0.64 + 0.37) * 2.55)),
		})),
	);
</script>

{#snippet foot(x: number, y: number)}
	<ellipse data-foot cx={x} cy={y - 0.052} rx=".053" ry=".027" fill="var(--mascot-foot)" />
{/snippet}

<ellipse
	cy=".018"
	rx={0.177 - bob * 0.32}
	ry={0.047 - bob * 0.11}
	fill="var(--mascot-shadow)"
	opacity={0.2 - bob * 1.8}
/>
{@render foot(feet[0].x, feet[0].y)}
<g transform={`translate(0 ${-bob}) rotate(${tilt} 0 -.07)`}>
	<g transform={`matrix(${1 + impact * 0.045} 0 0 ${1 - impact * 0.065} 0 ${-0.004 * impact})`}>
	<g class="body" class:breathes={canBreathe && strength < 0.015}>
		<path
			data-bean
			d={`M${-waist * 0.82},-.231 C${-waist * 0.94},-.314 -.092,-.417 ${brow},-.42 C${waist * 0.68},-.421 ${waist * 0.99},-.34 ${waist},-.255 C${waist * 1.16},-.144 ${waist * 0.77},-.061 .034,-.055 C-.082,-.049 ${-waist * 1.08},-.106 ${-waist * 0.82},-.231Z`}
			fill="var(--mascot)"
			stroke="var(--scene-ink)"
			stroke-width=".017"
			stroke-linejoin="round"
		/>
		<path d={`M${-waist * 0.74},-.147 Q.016,-.085 ${waist * 0.78},-.146 Q${waist * 0.57},-.062 .025,-.068 Q${-waist * 0.57},-.059 ${-waist * 0.74},-.147Z`} fill="var(--mascot-foot)" opacity=".36" />
		{#if faceVisibility > 0}
			<g data-eyes class="gaze" style:transform={`translate(${look.x}px, ${look.y}px)`}>
				{#each eyes as eye (eye.index)}
					{#if eye.visibility > 0}
						<ellipse
							data-eye
							cx={eye.x}
							cy={eye.y}
							rx={0.0198 * Math.max(0.52, eye.visibility)}
							ry=".0264"
							class="eye"
							class:closed={blinks || sleeps}
							class:sleeps
							opacity={eye.visibility}
							fill="var(--scene-ink)"
						/>
					{/if}
				{/each}
			</g>
		{/if}
	</g>
	</g>
</g>
{@render foot(feet[1].x, feet[1].y)}

<style>
	.body {
		transform-origin: 0 -0.062px;
	}
	.eye { transform-box: fill-box; transform-origin: center; }
	.eye.closed { scale: 1 0.13; }
	@media (prefers-reduced-motion: no-preference) {
		.gaze { transition: transform 190ms ease-out; }
		.eye { transition: scale 65ms ease; }
		.eye.sleeps { transition-duration: 410ms; }
		.breathes {
			animation: breathe 3.65s ease-in-out infinite;
		}
		@keyframes breathe {
			50% {
				scale: 1 1.017;
			}
		}
	}
</style>
