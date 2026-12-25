// A small music box. Both the score and the instruments live in the HTML build.
export const muteKey = "nila-star-collector:muted";
export type Cue = "start" | "tryAgain" | "star" | "finish";

// [delay in seconds, MIDI note, decay in seconds]
const tunes: Record<Cue, [number, number, number][]> = {
	start: [
		[0, 60, 0.32],
		[0.12, 64, 0.32],
		[0.24, 67, 0.36],
		[0.41, 74, 0.56],
		[0.41, 67, 0.54],
	],
	tryAgain: [
		[0, 64, 0.26],
		[0.18, 62, 0.25],
		[0.34, 67, 0.38],
	],
	star: [
		[0, 76, 0.36],
		[0.095, 79, 0.39],
		[0.2, 84, 0.58],
	],
	finish: [
		[0, 60, 0.65],
		[0, 67, 0.4],
		[0.15, 72, 0.35],
		[0.3, 76, 0.4],
		[0.45, 79, 0.55],
		[0.73, 65, 0.44],
		[0.73, 77, 0.4],
		[0.93, 67, 0.42],
		[0.93, 79, 0.41],
		[1.15, 60, 1.02],
		[1.15, 76, 0.93],
		[1.15, 84, 1.12],
		[1.29, 79, 0.95],
	],
};

function bell(
	out: AudioNode,
	at: number,
	pitch: number,
	duration: number,
	volume: number,
	attack = 0.009,
) {
	const ctx = out.context;
	const hz = 440 * 2 ** ((pitch - 69) / 12);
	// A rounded fundamental and a quieter, quickly fading upper partial.
	for (const ratio of [1, 2.005]) {
		const oscillator = ctx.createOscillator();
		const amp = ctx.createGain();
		const peak = ratio === 1 ? volume : volume * 0.2;
		const end = at + (ratio === 1 ? duration : duration * 0.55);
		oscillator.frequency.value = hz * ratio;
		amp.gain.setValueAtTime(0, at);
		amp.gain.linearRampToValueAtTime(peak, at + attack);
		amp.gain.exponentialRampToValueAtTime(peak * 0.001, end);
		oscillator.connect(amp).connect(out);
		oscillator.start(at);
		oscillator.stop(end);
	}
}

// "Petal Steps": sixteen bars in 6/8. Each row has a bass, two harp
// notes and a six-pulse melody (zero lets the previous note ring).
const score = [
	[48, 55, 64, 72, 0, 76, 79, 0, 76],
	[45, 52, 60, 74, 0, 72, 69, 0, 0],
	[41, 48, 57, 69, 0, 72, 76, 0, 74],
	[43, 50, 59, 67, 0, 0, 0, 69, 71],
	[48, 55, 64, 72, 0, 76, 79, 0, 81],
	[47, 55, 62, 79, 0, 74, 71, 0, 0],
	[45, 52, 60, 72, 0, 69, 0, 67, 64],
	[41, 48, 57, 65, 0, 0, 0, 0, 67],
	[50, 57, 65, 69, 0, 74, 77, 0, 76],
	[43, 50, 59, 74, 0, 71, 67, 0, 0],
	[40, 47, 55, 67, 0, 71, 76, 0, 79],
	[45, 52, 60, 81, 0, 0, 76, 0, 72],
	[41, 48, 57, 77, 0, 76, 72, 0, 69],
	[43, 50, 59, 71, 0, 74, 79, 0, 0],
	[48, 55, 64, 76, 0, 74, 72, 0, 0],
	[43, 50, 62, 0, 0, 67, 69, 0, 71],
];

async function renderGarden() {
	const pulse = 0.32;
	const rate = 24000;
	const frames = score.length * 6 * pulse * rate;
	const ctx = new OfflineAudioContext(1, frames + 2 * rate, rate);
	for (const [bar, [bass, fifth, third, ...melody]] of score.entries()) {
		const at = bar * 6 * pulse;
		bell(ctx.destination, at, bass, 1.96, 0.078, 0.058);
		bell(ctx.destination, at + pulse, fifth, 1.02, 0.043, 0.024);
		bell(ctx.destination, at + 3 * pulse, third, 1.48, 0.046, 0.036);
		bell(ctx.destination, at + 5 * pulse, fifth, 0.88, 0.027, 0.022);
		for (const [i, note] of melody.entries()) {
			if (!note) continue;
			const time = at + i * pulse;
			bell(
				ctx.destination,
				time,
				note,
				1.14,
				i % 3 === 0 ? 0.055 : 0.044,
				0.017,
			);
			bell(ctx.destination, time + 1.5 * pulse, note, 0.85, 0.008, 0.028);
		}
	}
	// Fold ringing tails over the start, so the loop has no seam.
	const samples = (await ctx.startRendering()).getChannelData(0);
	const loop = ctx.createBuffer(1, frames, rate);
	const data = loop.getChannelData(0);
	data.set(samples.subarray(0, frames));
	for (let i = frames; i < samples.length; i++) data[i - frames] += samples[i];
	return loop;
}

export class GardenAudio {
	private readonly ctx = new AudioContext();
	private readonly master = this.ctx.createGain();
	private readonly music = this.ctx.createGain();
	private effect?: GainNode;
	private click?: OscillatorNode;

	constructor() {
		this.master.connect(this.ctx.destination);
		this.music.connect(this.master);
		// Render once off the UI thread; no playback timer or network request.
		renderGarden()
			.then((buffer) => {
				if (this.ctx.state === "closed") return;
				const loop = this.ctx.createBufferSource();
				loop.buffer = buffer;
				loop.loop = true;
				loop.connect(this.music);
				loop.start();
			})
			.catch(() => {
				/* Effects and play remain available without music. */
			});
	}

	resume() {
		if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
	}

	pause() {
		// Do not replay an old chime or its ducking when the page returns.
		this.effect?.disconnect();
		this.click?.stop();
		this.music.gain.cancelScheduledValues(0);
		this.music.gain.value = 1;
		void this.ctx.suspend().catch(() => {});
	}

	dispose() {
		void this.ctx.close().catch(() => {});
	}

	tap() {
		const now = this.ctx.currentTime;
		this.click?.stop();
		const osc = this.ctx.createOscillator();
		this.click = osc;
		const amp = this.ctx.createGain();
		osc.frequency.setValueAtTime(825, now);
		osc.frequency.exponentialRampToValueAtTime(325, now + 0.048);
		amp.gain.setValueAtTime(0, now);
		amp.gain.linearRampToValueAtTime(0.14, now + 0.003);
		amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.057);
		osc.connect(amp).connect(this.master);
		osc.start(now);
		osc.stop(now + 0.06);
	}

	play(cue: Cue) {
		const now = this.ctx.currentTime;
		const at = now + 0.054; // give the button tap its own short attack
		if (this.effect) {
			this.effect.gain.setTargetAtTime(0, now, 0.006);
		}
		this.effect = this.ctx.createGain();
		this.effect.connect(this.master);
		let end = at;
		for (const [delay, pitch, duration] of tunes[cue]) {
			bell(
				this.effect,
				at + delay,
				pitch,
				duration,
				cue === "tryAgain" ? 0.105 : 0.155,
			);
			end = Math.max(end, at + delay + duration);
		}
		const level = this.music.gain;
		level.cancelScheduledValues(now);
		level.setTargetAtTime(0.32, now, 0.025);
		level.setTargetAtTime(1, end - 0.18, 0.15);
	}
}
