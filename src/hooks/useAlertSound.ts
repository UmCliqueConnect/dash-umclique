let ctx: AudioContext | null = null;

/** Alerta discreto: dois tons curtos e suaves (Web Audio, sem arquivo de áudio). */
export function playCriticalAlert(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime;
    [880, 660].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = start + i * 0.22;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  } catch {
    /* áudio indisponível */
  }
}

// Navegadores só liberam áudio após uma interação: destrava no primeiro toque/clique.
if (typeof window !== 'undefined') {
  const unlock = () => {
    ctx ??= new AudioContext();
    void ctx.resume();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}
