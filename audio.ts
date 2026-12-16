/**
 * audio.ts — Web Audio synthesized SFX + adaptive Thai-pentatonic ambient music + mute toggle.
 * No audio asset files at all — everything is synthesized at runtime.
 */

export type SfxId =
  | "move"
  | "hit"
  | "pickup"
  | "ui"
  | "explosion"
  | "win"
  | "lose"
  | "bell" // ระฆังวัด — ใช้ตอนสักการะสำเร็จ
  | "coin" // เหรียญ/เงิน
  | "bless" // เสียงเซ็นสิริมงคล — คอร์ดนุ่มๆ
  | "bad" // เหตุร้าย — เสียงต่ำหนัก
  | "chant" // ทำนายดวง — ปลายขึ้นลึกลับ
  | "step"; // เสียงก้าวเบาๆ (ไม่ได้ใช้ถี่ เก็บไว้)

const MUTE_KEY = "game.muted";

// localStorage can throw (storage disabled, private mode, third-party storage blocked
// inside a preview iframe) — a game must never fail to start because of that.
function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeMuted(v: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, v ? "1" : "0");
  } catch {
    // not persisted this session; the in-memory flag still works
  }
}

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicTimer: number | null = null;
  private disposed = false;
  muted = false;

  // browsers require a first user interaction before the AudioContext can start
  private readonly unlock = () => {
    this.ensureCtx();
    this.detachUnlock();
  };

  constructor() {
    this.muted = readMuted();
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
  }

  private detachUnlock(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
  }

  /**
   * Release everything. Call it from your teardown path (stopGame) next to input.dispose().
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachUnlock();
    this.stopMusic();
    this.master?.disconnect();
    this.master = null;
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx && ctx.state !== "closed") void ctx.close();
  }

  private ensureCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    writeMuted(this.muted);
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** ระฆัง: โน้ตซ้อนฮาร์มอนิกส์ดีเคย์ยาว */
  private bell(ctx: AudioContext, t: number, freq: number, gain: number, dur: number) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    g.connect(this.master!);
    for (const [ratio, amp] of [
      [1, 1],
      [2.76, 0.4],
      [5.4, 0.22],
      [8.9, 0.1],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = freq * ratio;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + dur);
    }
  }

  sfx(id: SfxId): void {
    if (this.disposed || this.muted) return; // muted: no context is created either
    const ctx = this.ensureCtx();
    if (!this.master) return;
    const t = ctx.currentTime;
    const spec: Partial<Record<SfxId, [type: OscillatorType, f0: number, f1: number, dur: number, gain: number]>> = {
      move: ["triangle", 220, 180, 0.08, 0.15],
      hit: ["square", 160, 60, 0.12, 0.3],
      pickup: ["sine", 660, 990, 0.12, 0.25],
      ui: ["sine", 440, 520, 0.05, 0.15],
      explosion: ["sawtooth", 120, 30, 0.4, 0.4],
      lose: ["sawtooth", 220, 55, 0.6, 0.3],
      coin: ["square", 1200, 1800, 0.09, 0.18],
      bad: ["sawtooth", 110, 45, 0.5, 0.32],
      chant: ["sine", 392, 587, 0.6, 0.2],
      step: ["triangle", 180, 140, 0.05, 0.08],
    };
    if (id === "bell") {
      this.bell(ctx, t, 261.6, 0.35, 2.2);
      this.bell(ctx, t + 0.08, 523.2, 0.2, 1.6);
      return;
    }
    if (id === "win") {
      // คอร์ดขึ้นสามโน้ต = สิริมงคล
      [523.25, 659.25, 783.99].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.22, t + i * 0.09 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.5);
        o.connect(g).connect(this.master!);
        o.start(t + i * 0.09);
        o.stop(t + i * 0.09 + 0.55);
      });
      return;
    }
    if (id === "bless") {
      [392, 493.88, 587.33].forEach((f) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g).connect(this.master!);
        o.start(t);
        o.stop(t + 1);
      });
      return;
    }
    const s = spec[id];
    if (!s) return;
    const [type, f0, f1, dur, g] = s;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    env.gain.setValueAtTime(g, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + dur);
  }

  /**
   * ดนตรีบรรเลงแบบสุ่มเพนทาโทนิกไทย (C - D - E - G - A) บนเสียงระนาดเอกจำลอง
   * พร้อมเบสสถานีนิ่ง เล่นซ้ำทุก 1.6-4 วิแบบสุ่ม
   */
  startMusic(): void {
    if (this.disposed || this.musicTimer !== null) return;
    const ctx = this.ensureCtx();
    // โน้ตเพนทาโทนิก (C major pentatonic) 2 ออกเตฟ
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const pluck = (freq: number, when: number, vol: number, dur: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, when + dur);
      o.connect(g).connect(this.master!);
      o.start(when);
      o.stop(when + dur + 0.05);
    };
    const tick = () => {
      if (this.disposed) return;
      const t = ctx.currentTime + 0.05;
      // เบสต่ำค้าง
      pluck(scale[0] / 2, t, 0.05, 2.2);
      if (Math.random() < 0.75) {
        const n = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          pluck(scale[Math.floor(Math.random() * scale.length)], t + i * (0.18 + Math.random() * 0.12), 0.09, 1.4);
        }
      }
      this.musicTimer = window.setTimeout(tick, 1400 + Math.random() * 2600);
    };
    tick();
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
