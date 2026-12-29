<script lang="ts">
	let { id }: { id: string } = $props();
</script>

<defs>
	<linearGradient id={id + '-wall'}>
		<stop stop-color="#b2a28f" />
		<stop offset=".06" stop-color="#e3d7c5" />
		<stop offset=".16" stop-color="#ede2d1" />
		<stop offset=".4" stop-color="#e4d8c7" />
		<stop offset=".465" stop-color="#dfd2bf" />
		<stop offset=".54" stop-color="#c1b19d" />
		<stop offset=".82" stop-color="#b5a490" />
		<stop offset=".95" stop-color="#bdad99" />
		<stop offset="1" stop-color="#a69887" />
	</linearGradient>
	<linearGradient id={id + '-shade'} x2="0" y2="1">
		<stop stop-color="white" stop-opacity=".65" />
		<stop offset=".55" stop-color="white" stop-opacity="0" />
		<stop offset=".84" stop-color="#886445" stop-opacity=".19" />
		<stop offset="1" stop-color="#493320" stop-opacity=".38" />
	</linearGradient>
	<linearGradient id={id + '-rim'} x2=".15" y2="1">
		<stop stop-color="#fffdf5" />
		<stop offset=".61" stop-color="#fff9ed" />
		<stop offset="1" stop-color="#fff3e1" />
	</linearGradient>
	<linearGradient id={id + '-dish'} x1=".25" y1="0" x2=".47" y2="1">
		<stop stop-color="#e5d9c8" />
		<stop offset=".27" stop-color="#f2e9db" />
		<stop offset="1" stop-color="#fffbed" />
	</linearGradient>
	<filter id={id + '-soften'} x="-25%" y="-25%" width="150%" height="150%">
		<feGaussianBlur stdDeviation=".048" />
	</filter>
	<radialGradient id={id + '-shadow'}>
		<stop stop-color="var(--mascot-shadow)" stop-opacity=".48" />
		<stop offset=".58" stop-color="var(--mascot-shadow)" stop-opacity=".26" />
		<stop offset="1" stop-color="var(--mascot-shadow)" stop-opacity="0" />
	</radialGradient>
</defs>
