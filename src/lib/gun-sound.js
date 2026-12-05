// أصوات المسدس في «أشك»: طلقة فاضية = تكتكة، والطلقة المليانة = صوت انفجار قصير.
// كله متولّد في المتصفح بدون أي ملفات صوت.
export function playShot(live) {
  if (typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;

    if (live) {
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.85;
      noise.connect(noiseGain).connect(ctx.destination);
      noise.start(now);

      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.frequency.setValueAtTime(130, now);
      boom.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      boomGain.gain.setValueAtTime(0.7, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      boom.connect(boomGain).connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 0.34);
    } else {
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = "square";
      click.frequency.setValueAtTime(880, now);
      clickGain.gain.setValueAtTime(0.12, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      click.connect(clickGain).connect(ctx.destination);
      click.start(now);
      click.stop(now + 0.08);

      const rattle = ctx.createOscillator();
      const rattleGain = ctx.createGain();
      rattle.type = "triangle";
      rattle.frequency.setValueAtTime(320, now + 0.05);
      rattleGain.gain.setValueAtTime(0.08, now + 0.05);
      rattleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      rattle.connect(rattleGain).connect(ctx.destination);
      rattle.start(now + 0.05);
      rattle.stop(now + 0.2);
    }

    setTimeout(() => ctx.close().catch(() => null), 1400);
  } catch {
    /* الصوت تحسيني، لو المتصفح رفض التشغيل نكمل بدون صوت */
  }
}