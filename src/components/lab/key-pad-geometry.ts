type Point = [number, number];
const cosine = Math.cos(Math.PI / 6);

const cornerSamples = 12;
const keyBaseHalf = 0.51;
export const keyRestHeight = 0.49;
export const keyLift = 0.018;
const keyPitch = 2 * keyBaseHalf + 0.085;

export const directions = [
	{ name: 'up', letter: 'W', dx: -1, dy: -1, center: project(0, -keyPitch) },
	{ name: 'left', letter: 'A', dx: -1, dy: 1, center: project(-keyPitch, 0) },
	{ name: 'down', letter: 'S', dx: 1, dy: 1, center: project(0, 0) },
	{ name: 'right', letter: 'D', dx: 1, dy: -1, center: project(keyPitch, 0) },
] as const;

export function project(x: number, y: number, z = 0): Point {
	return [(x - y) * cosine, (x + y) * 0.6 - z];
}

export function unproject(screenX: number, screenY: number) {
	const sum = screenY / 1.2;
	const difference = screenX / (2 * cosine);
	return { x: sum + difference, y: sum - difference };
}

function roundedSquare(half: number, radius: number): Point[] {
	const corners: Point[] = [
		[half, -half],
		[half, half],
		[-half, half],
		[-half, -half],
	];
	return corners.flatMap(([x, y], index) => {
		const [px, py] = corners.at(index - 1)!;
		const [nx, ny] = corners[(index + 1) % 4];
		const start: Point = [x + Math.sign(px - x) * radius, y + Math.sign(py - y) * radius];
		const end: Point = [x + Math.sign(nx - x) * radius, y + Math.sign(ny - y) * radius];
		return Array.from({ length: cornerSamples }, (_, sample): Point => {
			const t = sample / (cornerSamples - 1);
			const s = 1 - t;
			return [
				s * s * start[0] + 2 * s * t * x + t * t * end[0],
				s * s * start[1] + 2 * s * t * y + t * t * end[1],
			];
		});
	});
}

function hull(points: Point[]) {
	const sorted = points.toSorted(([ax, ay], [bx, by]) => ax - bx || ay - by);
	function turnsLeft(edge: Point[], [x, y]: Point) {
		const [ax, ay] = edge.at(-2)!;
		const [bx, by] = edge.at(-1)!;
		return (bx - ax) * (y - ay) > (by - ay) * (x - ax);
	}
	function chain(order: Point[]) {
		const edge: Point[] = [];
		for (const point of order) {
			while (edge.length > 1 && !turnsLeft(edge, point)) edge.pop();
			edge.push(point);
		}
		return edge.slice(0, -1);
	}
	return [...chain(sorted), ...chain(sorted.toReversed())];
}

function path(points: Point[]) {
	return 'M' + points.map(([x, y]) => x.toFixed(3) + ',' + y.toFixed(3)).join('L') + 'Z';
}

const face = roundedSquare(0.407, 0.185).map(([x, y]) => project(x, y));
const shoulder = roundedSquare(0.439, 0.195).map(([x, y]) => project(x, y, -0.052));
const base = roundedSquare(keyBaseHalf, 0.205).map(([x, y]) => project(x, y, 0.032));
const sole = roundedSquare(0.5, 0.2).map(([x, y]) => project(x, y));

export const capPath = path(face);
export const legendMatrix = `matrix(${cosine} .6 ${-cosine} .6 0 0)`;

function outline(height: number) {
	return hull([
		...base,
		...sole,
		...shoulder.map(([x, y]): Point => [x, y - height]),
		...face.map(([x, y]): Point => [x, y - height]),
	]);
}

export function keyShape(height: number) {
	return path(outline(height));
}

// Only bridge the A-S-D row. W needs its own outline so both inner
// corners remain accessible even while the keycaps move.
const raised = outline(keyRestHeight + keyLift + 0.015);
function makeCollider(keys: readonly (typeof directions)[number][]) {
	const points = hull(
		keys.flatMap(({ center }) => raised.map(([x, y]): Point => [x + center[0], y + center[1]])),
	);
	// Expand each edge by the walker's vertical capsule, anchored at its feet.
	return points.map(([x, y], i) => {
		const [nextX, nextY] = points[(i + 1) % points.length];
		const length = Math.hypot(nextX - x, nextY - y);
		const nx = (nextY - y) / length;
		const ny = (x - nextX) / length;
		const radius = 0.21;
		const spine = ny > 0 ? 0.29 : 0.135;
		return { nx, ny, limit: nx * x + ny * (y + spine) + radius };
	});
}

const upperMiddle = project(-keyPitch, 0)[1] + 0.18;
const lowerMiddle = project(keyPitch, 0)[1] + 0.18;
const colliders = [
	makeCollider(directions.filter(({ name }) => name !== 'up')),
	makeCollider(directions.filter(({ name }) => name === 'up')),
];

function contact(edges: (typeof colliders)[number], x: number, y: number) {
	let nearest = edges[0];
	let depth = Infinity;
	for (const edge of edges) {
		const gap = edge.limit - edge.nx * x - edge.ny * y;
		if (gap <= 0) return;
		if (gap < depth) {
			nearest = edge;
			depth = gap;
		}
	}
	return nearest;
}

export function isBlockedByKey(x: number, y: number) {
	return colliders.some((edges) => contact(edges, x, y));
}

export function slidePastKeys(x: number, y: number, dx: number, dy: number): Point {
	const nextX = x + dx;
	const nextY = y + dy;
	for (const edges of colliders) {
		const hit = contact(edges, nextX, nextY);
		if (!hit) continue;

		// Cancel movement into the wall and keep most of the motion along it.
		// Include the distance to first contact so a glancing step stays smooth.
		const { nx, ny, limit } = hit;
		const normal = Math.max(0, limit - nx * x - ny * y) + 0.00001;
		let tangent = (ny * dx - nx * dy) * 0.86;
		// At the vertical ends a horizontal step has no tangent at all.
		// Ease around the closer corner instead of pinning the walker there.
		if (Math.abs(nx) > 0.965 && Math.abs(dy) < Math.abs(dx) * 0.1) {
			const middle = nx > 0 && y > 0 ? lowerMiddle : upperMiddle;
			tangent = -Math.sign(nx) * (y >= middle ? 1 : -1) * Math.abs(dx) * 0.42;
		}
		const slideX = x + nx * normal + ny * tangent;
		const slideY = y + ny * normal - nx * tangent;
		return isBlockedByKey(slideX, slideY) ? [x, y] : [slideX, slideY];
	}
	return [nextX, nextY];
}
