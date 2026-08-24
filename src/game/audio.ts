export type GameAudio = {
  unlock: () => void;
  setEngine: (speed: number, inVehicle: boolean) => void;
  setSiren: (on: boolean) => void;
  setSkid: (amount: number) => void;
  setCity: (night: boolean, playing: boolean) => void;
  setMuted: (muted: boolean) => void;
  hit: (intensity?: number) => void;
  pickup: () => void;
  success: () => void;
  fail: () => void;
  enter: () => void;
  jump: () => void;
  wantedUp: () => void;
  cash: () => void;
  negOk: () => void;
  negFail: () => void;
  transact: () => void;
  repUp: () => void;
  shot: () => void;
  melee: () => void;
  reload: () => void;
  dispose: () => void;
};

export function createAudio(): GameAudio {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let sfx: GainNode | null = null;
  let engineOsc: OscillatorNode | null = null;
  let engineGain: GainNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;
  let sirenOsc: OscillatorNode | null = null;
  let sirenGain: GainNode | null = null;
  let sirenLfo: OscillatorNode | null = null;
  let skidGain: GainNode | null = null;
  let cityGain: GainNode | null = null;
  let lastHit = 0;
  let lastShot = 0;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx = new AC({ latencyHint: "interactive" });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    sfx = ctx.createGain();
    sfx.gain.value = 0.9;
    sfx.connect(master);
    master.connect(ctx.destination);

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 70;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();

    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc = ctx.createOscillator();
    sirenOsc.type = "triangle";
    sirenOsc.frequency.value = 620;
    sirenLfo = ctx.createOscillator();
    sirenLfo.type = "sine";
    sirenLfo.frequency.value = 2.4;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    sirenLfo.connect(lfoGain);
    lfoGain.connect(sirenOsc.frequency);
    sirenOsc.connect(sirenGain);
    sirenGain.connect(master);
    sirenOsc.start();
    sirenLfo.start();

    const skidOsc = ctx.createOscillator();
    skidOsc.type = "sawtooth";
    skidOsc.frequency.value = 180;
    const skidF = ctx.createBiquadFilter();
    skidF.type = "bandpass";
    skidF.frequency.value = 920;
    skidF.Q.value = 3.2;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidOsc.connect(skidF);
    skidF.connect(skidGain);
    skidGain.connect(master);
    skidOsc.start();

    const cityOsc = ctx.createOscillator();
    cityOsc.type = "sine";
    cityOsc.frequency.value = 62;
    cityGain = ctx.createGain();
    cityGain.gain.value = 0;
    const cityF = ctx.createBiquadFilter();
    cityF.type = "lowpass";
    cityF.frequency.value = 140;
    cityOsc.connect(cityF);
    cityF.connect(cityGain);
    cityGain.connect(master);
    cityOsc.start();

    return ctx;
  }

  function beep(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain = 0.12,
    slide = 0,
  ) {
    if (!ctx || !sfx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(sfx);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }

  function noiseBurst(dur: number, gain = 0.18) {
    if (!ctx || !sfx) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 480;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f);
    f.connect(g);
    g.connect(sfx);
    src.start();
  }

  const resume = () => {
    const c = ensure();
    if (c.state === "suspended") void c.resume();
  };

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ctx?.state === "suspended") void ctx.resume();
  });

  return {
    unlock: resume,
    setEngine(speed, inVehicle) {
      if (!ctx || !engineGain || !engineOsc || !engineFilter) return;
      const t = ctx.currentTime;
      if (!inVehicle) {
        engineGain.gain.setTargetAtTime(0, t, 0.08);
        return;
      }
      const abs = Math.abs(speed);
      const target = Math.min(0.12, 0.018 + abs * 0.0026);
      engineGain.gain.setTargetAtTime(target, t, 0.06);
      engineOsc.frequency.setTargetAtTime(52 + abs * 9.4, t, 0.08);
      engineFilter.frequency.setTargetAtTime(260 + abs * 30, t, 0.1);
    },
    setSiren(on) {
      if (!ctx || !sirenGain) return;
      sirenGain.gain.setTargetAtTime(on ? 0.042 : 0, ctx.currentTime, 0.12);
    },
    setSkid(amount) {
      if (!ctx || !skidGain) return;
      const a = Math.max(0, Math.min(1, amount));
      skidGain.gain.setTargetAtTime(a * 0.045, ctx.currentTime, 0.08);
    },
    setCity(night, playing) {
      if (!ctx || !cityGain) return;
      const g = playing && !muted ? (night ? 0.03 : 0.018) : 0;
      cityGain.gain.setTargetAtTime(g, ctx.currentTime, 0.4);
    },
    setMuted(on) {
      muted = on;
      if (master) master.gain.setTargetAtTime(on ? 0 : 0.35, ctx?.currentTime ?? 0, 0.05);
    },
    hit(intensity = 1) {
      const now = performance.now();
      if (now - lastHit < 90) return;
      lastHit = now;
      resume();
      noiseBurst(0.12, 0.1 * intensity);
      beep(120, 0.09, "square", 0.06 * intensity, -40);
    },
    pickup() {
      resume();
      beep(520, 0.08, "sine", 0.1, 80);
      setTimeout(() => beep(740, 0.1, "sine", 0.08, 40), 70);
    },
    success() {
      resume();
      beep(392, 0.12, "triangle", 0.1);
      setTimeout(() => beep(523, 0.12, "triangle", 0.1), 90);
      setTimeout(() => beep(659, 0.18, "triangle", 0.12), 180);
    },
    fail() {
      resume();
      beep(220, 0.2, "sawtooth", 0.08, -80);
      beep(140, 0.28, "sine", 0.07, -40);
    },
    enter() {
      resume();
      beep(180, 0.08, "square", 0.05);
      beep(90, 0.12, "sine", 0.06);
    },
    jump() {
      resume();
      beep(280, 0.07, "sine", 0.05, 60);
    },
    wantedUp() {
      resume();
      beep(880, 0.06, "square", 0.05);
      beep(440, 0.14, "triangle", 0.06);
    },
    cash() {
      resume();
      beep(660, 0.07, "sine", 0.09, 40);
      setTimeout(() => beep(880, 0.1, "triangle", 0.08), 60);
    },
    negOk() {
      resume();
      beep(494, 0.08, "triangle", 0.08);
      setTimeout(() => beep(622, 0.1, "sine", 0.07), 70);
    },
    negFail() {
      resume();
      beep(196, 0.16, "square", 0.06, -50);
    },
    transact() {
      resume();
      beep(330, 0.06, "square", 0.05);
      beep(440, 0.09, "sine", 0.06, 20);
    },
    repUp() {
      resume();
      beep(523, 0.07, "sine", 0.05, 30);
      setTimeout(() => beep(784, 0.12, "triangle", 0.06), 80);
    },
    shot() {
      resume();
      const t = ctx?.currentTime ?? 0;
      if (t - lastShot < 0.04) return;
      lastShot = t;
      beep(180, 0.05, "square", 0.07, -220);
      beep(90, 0.07, "sawtooth", 0.04);
    },
    melee() {
      resume();
      beep(140, 0.06, "square", 0.07);
      beep(70, 0.1, "sine", 0.05);
    },
    reload() {
      resume();
      beep(240, 0.05, "triangle", 0.04);
      setTimeout(() => beep(180, 0.08, "sine", 0.05), 80);
    },
    dispose() {
      try {
        engineOsc?.stop();
        sirenOsc?.stop();
        sirenLfo?.stop();
        void ctx?.close();
      } catch {
        /* ignore */
      }
      ctx = null;
    },
  };
}
