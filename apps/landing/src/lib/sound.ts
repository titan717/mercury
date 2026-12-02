/* Optional terminal sounds. Off until the visitor turns them on with [M]. */
let ctx: AudioContext | null = null;
let on = false;
const subs = new Set<(v: boolean) => void>();

export const sound = {
  get enabled() {
    return on;
  },
  toggle() {
    on = !on;
    if (on && !ctx) {
      try {
        ctx = new AudioContext();
      } catch {
        on = false;
      }
    }
    subs.forEach((f) => f(on));
    if (on) this.blip(880, 0.05);
    return on;
  },
  subscribe(f: (v: boolean) => void) {
    subs.add(f);
    return () => void subs.delete(f);
  },
  blip(freq = 1320, dur = 0.018, vol = 0.035) {
    if (!on || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.01);
  },
  key() {
    this.blip(1800 + Math.random() * 600, 0.012, 0.02);
  },
  thunk() {
    this.blip(110, 0.18, 0.06);
  },
};
