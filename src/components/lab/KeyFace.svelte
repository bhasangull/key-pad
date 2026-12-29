<script lang="ts">
	import { capPath, type directions, keyShape, legendMatrix } from './key-pad-geometry';
	let { id, key, height }: { id: string; key: (typeof directions)[number]; height: number } =
		$props();
	const shape = $derived(keyShape(height));
	const legends = {
		W: 'M-18 -14 L-11 13 Q-10 16 -8.5 13 L0 -8 L8.5 13 Q10 16 11 13 L18 -14',
		A: 'M-14 14 L-2 -13 Q0 -17 2 -13 L14 14 M-9 5 H9',
		S: 'M10 -11 C4 -17 -11 -16 -11 -8 C-11 2 11.5 -4 11.5 7 C11.5 16 -5 17 -12 11',
		D: 'M-11 -14 H-2 C18 -14 18 14 -2 14 H-11 Z',
	};
</script>

<g aria-hidden="true" pointer-events="none">
	{#if key.center[1] >= 0}
		<path d={shape} fill="#362415" opacity=".46" filter={'url(#' + id + '-soften)'} />
	{/if}
	<path d={shape} fill={'url(#' + id + '-wall)'} />
	<path d={shape} fill={'url(#' + id + '-shade)'} />
	<g transform={`translate(0 ${-height})`}>
		<path d={capPath} class="cap" fill={'url(#' + id + '-rim)'} />
		<path d={capPath} transform="scale(.9)" fill={'url(#' + id + '-dish)'} />
		<g transform={legendMatrix}>
			<g class="legend" transform="scale(.01)">
				<path d={legends[key.letter]} transform="translate(1 1.5)" stroke="#fff" opacity=".84" />
				<path d={legends[key.letter]} stroke="#665545" />
			</g>
		</g>
	</g>
</g>

<style>
	.cap {
		stroke: #fffdf8;
		stroke-width: 0.012;
	}
	.legend {
		fill: none;
		stroke-width: 5.6;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
</style>
