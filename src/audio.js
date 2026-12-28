/**
 * Zero-dependency Web Audio API retro Doom-style sound synthesizer.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playEvent(name, data) {
    if (this.muted || !this.ctx) return;
    switch (name) {
      case 'weapon_fire':
        if (data === 1) this.playShotgun();
        else if (data === 2) this.playPlasma();
        else this.playPistol();
        break;
      case 'explosion':
        this.playExplosion();
        break;
      case 'pickup':
        this.playPickup();
        break;
      case 'door_open':
        this.playDoor();
        break;
      case 'door_locked':
        this.playTone(135, 95, 0.14, 'square', 0.14);
        break;
      case 'player_hurt':
        this.playTone(160, 62, 0.18, 'sawtooth', 0.18);
        break;
      case 'enemy_hit':
        this.playTone(220, 110, 0.08, 'sawtooth', 0.11);
        break;
      case 'enemy_die':
        this.playTone(180, 42, 0.34, 'sawtooth', 0.2);
        break;
      case 'enemy_shoot':
        this.playTone(320, 120, 0.11, 'square', 0.08);
        break;
      case 'level_clear':
        this.playFanfare();
        break;
      case 'weapon_switch':
        this.playTone(280, 420, 0.06, 'triangle', 0.08);
        break;
      default:
        break;
    }
  }

  playTone(startFreq, endFreq, duration, type = 'square', gainAmt = 0.12) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(gainAmt, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  playNoise(duration, cutoffFreq, gainAmt = 0.2) {
    const t = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffFreq, t);
    filter.frequency.exponentialRampToValueAtTime(120, t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainAmt, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  playPistol() {
    this.playNoise(0.11, 2200, 0.22);
    this.playTone(190, 55, 0.09, 'sawtooth', 0.16);
  }

  playShotgun() {
    this.playNoise(0.32, 1600, 0.34);
    this.playTone(135, 34, 0.26, 'sawtooth', 0.26);
  }

  playPlasma() {
    this.playTone(980, 210, 0.11, 'sawtooth', 0.14);
    this.playTone(540, 140, 0.12, 'triangle', 0.09);
  }

  playExplosion() {
    this.playNoise(0.55, 900, 0.38);
    this.playTone(95, 22, 0.5, 'sawtooth', 0.3);
  }

  playPickup() {
    this.playTone(520, 780, 0.09, 'square', 0.1);
    setTimeout(() => {
      if (!this.muted && this.ctx) {
        this.playTone(780, 1040, 0.12, 'square', 0.1);
      }
    }, 65);
  }

  playDoor() {
    this.playNoise(0.45, 420, 0.14);
    this.playTone(92, 128, 0.42, 'sawtooth', 0.09);
  }

  playFanfare() {
    const notes = [330, 392, 494, 659];
    notes.forEach((n, idx) => {
      setTimeout(() => {
        if (!this.muted && this.ctx) {
          this.playTone(n, n * 1.02, 0.18, 'square', 0.12);
        }
      }, idx * 95);
    });
  }
}
