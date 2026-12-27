import type { Driver } from "./drive";

// Road speed at each upshift, in m/s. A small downshift gap keeps a
// nearly constant cruise speed from repeatedly triggering shift sounds.
const shift = [14, 28, 42, 56, 70, 84, 98, 112];
export function selectGear(speed: number, gear: number) {
	if (speed < -0.15) return 0;
	gear = Math.max(1, gear);
	while (gear < shift.length && speed >= shift[gear - 1]) gear++;
	while (gear > 1 && speed < shift[gear - 2] - 2.2) gear--;
	return gear;
}
// Cylinder count, redline, exhaust colour and mechanical drive level.
const voices = [
	[4, 7200, 0.58, 0.36],
	[4, 8250, 0.77, 0.6],
	[6, 7450, 0.52, 0.48],
	[8, 6450, 0.36, 0.22],
	[10, 8950, 0.8, 0.72],
	[0, 11000, 0.38, 1],
];
export function revs(
	id: number,
	gear: number,
	speed: number,
	load: number,
	slide: number,
) {
	const redline = voices[id][1];
	const rate = Math.abs(speed) / shift[Math.max(0, gear - 1)];
	return Math.min(
		redline,
		Math.max(860 + load * 1350, redline * rate) + slide * load * 950,
	);
}
export function motor(context: AudioContext) {
	const bus = context.createGain();
	bus.gain.value = 0;
	bus.connect(context.destination);
	function tone(type: OscillatorType, output: AudioNode = bus) {
		const osc = context.createOscillator(),
			gain = context.createGain();
		gain.gain.value = 0;
		osc.type = type;
		osc.connect(gain).connect(output);
		osc.start();
		return { osc, gain: gain.gain };
	}
	function wave(levels: number[]) {
		const imag = Float32Array.from([0, ...levels]);
		return context.createPeriodicWave(new Float32Array(imag.length), imag);
	}
	const exhaust = context.createBiquadFilter();
	exhaust.type = "lowpass";
	exhaust.Q.value = 0.35;
	exhaust.connect(bus);
	const block = tone("sine", exhaust),
		firing = tone("sine", exhaust),
		drive = tone("sine"),
		spool = tone("sine");
	const air = context.createBuffer(
		1,
		context.sampleRate * 2,
		context.sampleRate,
	);
	const samples = air.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
	const noise = context.createBufferSource();
	noise.loop = true;
	noise.buffer = air;
	noise.start();
	function band(freq: number, q: number) {
		const filter = context.createBiquadFilter(),
			gain = context.createGain();
		filter.type = "bandpass";
		filter.frequency.value = freq;
		filter.Q.value = q;
		gain.gain.value = 0;
		noise.connect(filter).connect(gain).connect(bus);
		return { filter, gain: gain.gain };
	}
	const road = band(360, 0.7),
		intake = band(750, 1.1),
		rush = band(2050, 1.2);
	let current = -1,
		gear = 1,
		shiftUntil = 0,
		lastBoost = false,
		lastCurb = false,
		lastTap = -1;
	function tap(freq: number, level: number, duration: number) {
		const t = context.currentTime,
			osc = context.createOscillator(),
			gain = context.createGain();
		osc.frequency.setValueAtTime(freq, t);
		osc.frequency.exponentialRampToValueAtTime(freq * 0.4, t + duration);
		gain.gain.setValueAtTime(0.0001, t);
		gain.gain.linearRampToValueAtTime(level, t + 0.006);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
		osc.connect(gain).connect(bus);
		osc.start();
		osc.stop(t + duration);
	}
	function honk(pan: number, seed: number) {
		const t = context.currentTime,
			stereo = context.createStereoPanner(),
			gain = context.createGain();
		stereo.pan.value = pan * 0.82;
		const duration = 0.17 + 0.043 * (seed % 4);
		gain.connect(stereo).connect(bus);
		gain.gain.setValueAtTime(0, t);
		gain.gain.linearRampToValueAtTime(0.076, t + 0.012);
		gain.gain.setValueAtTime(0.065, t + duration - 0.04);
		gain.gain.linearRampToValueAtTime(0, t + duration);
		for (const ratio of [1, 1.253]) {
			const osc = context.createOscillator();
			osc.setPeriodicWave(wave([1, 0.66, 0.35, 0.18, 0.13, 0.07]));
			osc.frequency.value = (345 + (seed % 7) * 13) * ratio;
			osc.connect(gain);
			osc.start(t);
			osc.stop(t + duration);
		}
	}
	function tick(p: Driver, id: number, volume: number, wet: boolean) {
		const t = context.currentTime;
		const [cylinders, , color, whine] = voices[id];
		const speed = Math.abs(p.v),
			load = Math.min(1, (p.v < 0 ? p.brake : p.gas) + (p.boost ? 0.27 : 0));
		const slide = Math.min(1, Math.abs(p.angle) / 38) * p.blend;
		const target = (param: AudioParam, value: number, tau = 0.045) =>
			param.setTargetAtTime(value, t, tau);
		target(bus.gain, volume, 0.014);
		if (id !== current) {
			current = id;
			gear = selectGear(p.v, 1);
			block.osc.setPeriodicWave(
				wave([0.47, 1, color * 0.72, 0.42, 0.16, color * 0.38, 0.13, 0.09]),
			);
			firing.osc.setPeriodicWave(
				wave([
					1,
					color,
					0.46,
					color * 0.55,
					0.35,
					0.24,
					0.16,
					0.23,
					0.12,
					0.1,
					0.046,
				]),
			);
			shiftUntil = 0;
			lastBoost = false;
		}
		const next = selectGear(p.v, gear);
		if (cylinders && next !== gear && gear && next && speed > 6) {
			shiftUntil = t + 0.105;
			tap(next > gear ? 105 : 142, 0.055, 0.105);
		}
		gear = next;
		const rpm = revs(id, gear, speed, load, slide);
		const cut = t < shiftUntil ? 0.32 : 1;
		const shaft = rpm / 60;
		if (lastBoost && !p.boost) rush.gain.setValueAtTime(0.17, t);
		lastBoost = p.boost;
		target(block.osc.frequency, shaft * (id === 3 ? 0.75 : 1), 0.07);
		target(firing.osc.frequency, shaft * Math.max(1, cylinders / 2), 0.056);
		target(block.gain, cylinders ? (0.054 + 0.086 * load) * cut : 0, 0.022);
		target(firing.gain, cylinders ? (0.028 + 0.103 * load) * cut : 0, 0.022);
		target(exhaust.frequency, 250 + shaft * (2 + color * 5) + load * 1350);
		target(drive.osc.frequency, cylinders ? shaft * 5.02 : 92 + speed * 10.4);
		target(
			drive.gain,
			whine *
				(cylinders ? 0.009 : 0.03 + 0.043 * load) *
				Math.min(1, speed / 7),
		);
		target(spool.osc.frequency, 580 + speed * 6 + (p.boost ? 665 : 0), 0.16);
		target(spool.gain, p.boost ? 0.016 : 0.001 * load);
		target(road.filter.frequency, 260 + speed * 6);
		target(road.gain, Math.min(1, speed / 65) * (wet ? 0.12 : 0.065));
		target(intake.filter.frequency, 240 + shaft * 4);
		target(
			intake.gain,
			(cylinders ? 0.068 : 0.018) * load * cut + 0.012 * slide,
		);
		target(rush.gain, p.boost ? 0.105 : 0.004 * load, 0.085);
		return gear;
	}
	function curb(on: boolean, speed: number) {
		if (on !== lastCurb && speed > 2 && context.currentTime - lastTap > 0.17) {
			tap(on ? 125 : 90, Math.min(0.115, 0.04 + speed * 0.002), 0.145);
			lastTap = context.currentTime;
		}
		lastCurb = on;
	}
	return { context, tick, honk, curb };
}
