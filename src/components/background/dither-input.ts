// Coordinates are CSS pixels relative to the fixed viewport, just like clientX/Y.
export interface DitherPosition {
	x: number;
	y: number;
}

// The backdrop can load after the experiment, or persist while the route changes.
export let walkerPosition: DitherPosition | undefined;

export function setWalkerPosition(position?: DitherPosition) {
	walkerPosition = position;
}
