export type FootstepSurface = 'grass' | 'wood' | 'stone';

export class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private bgmInterval: ReturnType<typeof setInterval> | null = null;
  public muted = false;

  public init(isPlayingActive: () => boolean): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    if (!this.bgmInterval) {
      const melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
      let idx = 0;
      this.bgmInterval = setInterval(() => {
        if (!this.muted && this.audioCtx && isPlayingActive()) {
          this.playTone(melody[idx % melody.length], 0.22, 'triangle', 0.016, 0);
          idx++;
        }
      }, 520);
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.05,
    delay = 0
  ): void {
    if (this.muted || !this.audioCtx) return;
    const now = this.audioCtx.currentTime + delay;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playNoiseBurst(filterFreq: number, q: number, duration: number, volume: number): void {
    if (this.muted || !this.audioCtx) return;
    const bufferSize = Math.floor(this.audioCtx.sampleRate * duration);
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.audioCtx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = this.audioCtx.createGain();
    const now = this.audioCtx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.audioCtx.destination);
    noise.start(now);
  }

  public playFootstep(surface: FootstepSurface): void {
    if (surface === 'wood') {
      this.playTone(135 + Math.random() * 20, 0.055, 'triangle', 0.055);
      this.playNoiseBurst(420, 2.2, 0.04, 0.05);
    } else if (surface === 'stone') {
      this.playTone(310 + Math.random() * 40, 0.04, 'square', 0.025);
      this.playNoiseBurst(1250, 3.0, 0.035, 0.05);
    } else {
      this.playNoiseBurst(1600 + Math.random() * 400, 1.4, 0.055, 0.055);
    }
  }

  public playJump(): void {
    if (this.muted || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playDoorOpen(): void {
    this.playTone(180, 0.09, 'square', 0.045, 0);
    this.playTone(130, 0.16, 'sawtooth', 0.04, 0.07);
    this.playTone(290, 0.12, 'triangle', 0.045, 0.15);
  }

  public playLockedDoor(): void {
    this.playTone(130, 0.08, 'square', 0.05, 0);
    this.playTone(105, 0.1, 'square', 0.05, 0.09);
  }

  public playUnlockChime(): void {
    this.playTone(523.25, 0.11, 'triangle', 0.06, 0);
    this.playTone(659.25, 0.11, 'triangle', 0.06, 0.09);
    this.playTone(783.99, 0.18, 'triangle', 0.07, 0.18);
  }

  public playSplash(): void {
    this.playNoiseBurst(520, 1.2, 0.22, 0.22);
    this.playTone(190, 0.16, 'sine', 0.07, 0.04);
  }

  public playSwimStroke(): void {
    this.playNoiseBurst(780 + Math.random() * 220, 1.5, 0.09, 0.06);
    this.playTone(240 + Math.random() * 35, 0.06, 'sine', 0.03, 0);
  }

  public playQuack(): void {
    if (this.muted || !this.audioCtx) return;
    this.playTone(420, 0.09, 'sawtooth', 0.045, 0);
    this.playTone(340, 0.11, 'sawtooth', 0.04, 0.07);
  }

  public playBlip(): void {
    this.playTone(540 + Math.random() * 90, 0.055, 'square', 0.03);
  }
}
