/** Optional audio cues via WebAudio, behind a setting. Browser-facing. */
export interface AudioCues {
  setEnabled(on: boolean): void;
  resume(): void;
  detect(): void;
  lock(): void;
  shoot(): void;
  threat(): void;
}

export function createAudioCues(enabled: boolean): AudioCues {
  let on = enabled;
  let actx: AudioContext | null = null;

  function ctx(): AudioContext | null {
    if (!on) return null;
    if (!actx) {
      try {
        actx = new AudioContext();
      } catch {
        return null;
      }
    }
    return actx;
  }

  function beep(freq: number, durSec: number, type: OscillatorType = 'sine', gain = 0.04): void {
    const ac = ctx();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(g);
    g.connect(ac.destination);
    const t = ac.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durSec);
    osc.start(t);
    osc.stop(t + durSec);
  }

  return {
    setEnabled(v) {
      on = v;
    },
    resume() {
      const ac = ctx();
      if (ac && ac.state === 'suspended') void ac.resume();
    },
    detect() {
      beep(660, 0.08, 'sine');
    },
    lock() {
      beep(880, 0.12, 'square', 0.03);
    },
    shoot() {
      beep(330, 0.18, 'sawtooth', 0.05);
    },
    threat() {
      // RWR launch warble: two quick tones.
      beep(1200, 0.09, 'square', 0.05);
      setTimeout(() => beep(900, 0.09, 'square', 0.05), 110);
    },
  };
}
