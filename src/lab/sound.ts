import { audioContext } from "../opening";
export function soundtrack() {
  const audio = audioContext();
  const master = audio.createGain();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 512;
  const samples = new Uint8Array(analyser.fftSize);
  master.gain.value = 0;
  master.connect(analyser).connect(audio.destination);
  const voices = [55, 82.41, 110, 164.81, 220.12, 329.63].map((f, i) => {
    const osc = audio.createOscillator(),
      amp = audio.createGain();
    osc.frequency.value = f;
    amp.gain.value = 0.04;
    osc.connect(amp).connect(master);
    osc.start();
    const mod = audio.createOscillator(),
      depth = audio.createGain();
    mod.frequency.value = 0.22 + i * 0.086;
    depth.gain.value = 0.036;
    mod.connect(depth).connect(amp.gain);
    mod.start();
    return { osc, amp, f };
  });
  return {
    async enable(on: boolean) {
      if (on) await audio.resume();
      master.gain.setTargetAtTime(on ? 0.68 : 0, audio.currentTime, 0.1);
    },
    tune(scene: number, x: number, y: number) {
      const pitch =
        scene === 2
          ? 2 ** (x - 0.5)
          : [1, 0.75, 1, 0.89, 1.12, 0.67, 1.33, 0.84, 1.5][scene];
      voices.forEach(({ osc, amp, f }, i) => {
        osc.frequency.setTargetAtTime(f * pitch, audio.currentTime, 0.15);
        amp.gain.setTargetAtTime(
          scene === 2 && i > 2 ? 0.02 + y * 0.06 : 0.04,
          audio.currentTime,
          0.13,
        );
      });
    },
    amplitude() {
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += ((value - 128) / 128) ** 2;
      return Math.min(1, Math.sqrt(sum / samples.length) * 8);
    },
  };
}
