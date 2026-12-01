// Emberfall sound: tiny procedural WebAudio voices, no audio files.
// A thock for gathering, a blip for pickups, a low tear for wraith hits.
export function makeAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }
  return {
    hit() { tone(140, 0.09, 'triangle', 0.16, 70); },
    pickup() { tone(660, 0.11, 'sine', 0.12, 990); },
    craft() { tone(392, 0.16, 'sine', 0.14, 587); },
    eat() { tone(300, 0.12, 'sine', 0.1, 420); },
    hurt() { tone(190, 0.18, 'sawtooth', 0.12, 90); },
    wraith() { tone(520, 0.4, 'sine', 0.05, 260); },
    wallHit() { tone(110, 0.1, 'square', 0.08, 60); },
    dawn() { tone(523, 0.5, 'sine', 0.08, 784); },
  };
}
