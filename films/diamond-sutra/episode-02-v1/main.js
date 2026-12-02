const W = 1920, H = 1080;
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const SANS = '"Noto Sans SC", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif SC", "Noto Sans SC", serif';
const CALLIG = '"Kaiti SC", "STKaiti", "Songti SC", "Noto Sans SC", serif';

function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOutCubic(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
function easeInOutCubic(t) { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }

function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic paper grain
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 256; grainCanvas.height = 256;
{
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(256, 256);
  const rand = mulberry32(202);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 122 + Math.floor(rand() * 28);
    img.data[i] = v; img.data[i + 1] = v - 4; img.data[i + 2] = v - 8;
    img.data[i + 3] = 14;
  }
  gctx.putImageData(img, 0, 0);
}
const grainPattern = ctx.createPattern(grainCanvas, 'repeat');

function drawTopBar(chapter, dark = false) {
  ctx.save();
  ctx.font = `500 22px ${SANS}`;
  ctx.fillStyle = dark ? 'rgba(232, 223, 206, 0.58)' : 'rgba(42, 37, 30, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('《金刚经》导读 · 02', 76, 66);
  ctx.textAlign = 'right';
  ctx.fillText(chapter, W - 76, 66);
  ctx.strokeStyle = dark ? 'rgba(212, 165, 86, 0.25)' : 'rgba(42, 37, 30, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(76, 84); ctx.lineTo(W - 76, 84); ctx.stroke();
  ctx.restore();
}

// Scene 1-2: Two conflicting speech bubbles ("下辈子变狗" vs "人死如灯灭") + fracture crack -> 3 model preview
function renderHook(t, s1, s2) {
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 90, W * 0.5, H * 0.5, W * 0.72);
  bg.addColorStop(0, '#f5f0e6');
  bg.addColorStop(1, '#e6ddcd');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, W, H);

  const inS2 = t >= s2.start;
  const p1 = clamp((t - s1.start) / Math.max(0.1, s1.duration));
  const p2 = inS2 ? clamp((t - s2.start) / Math.max(0.1, s2.duration)) : 0;

  if (!inS2 || p2 < 0.45) {
    const fadeOut = inS2 ? (1 - smoothstep(0.25, 0.45, p2)) : 1;
    const leftPop = easeOutCubic(clamp((p1 - 0.22) / 0.18));
    const rightPop = easeOutCubic(clamp((p1 - 0.55) / 0.18));
    const crackP = inS2 ? 1 : easeOutCubic(clamp((p1 - 0.80) / 0.16));
    const splitShift = crackP * 38;

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Header question
    ctx.textAlign = 'center';
    ctx.font = `600 46px ${SERIF}`;
    ctx.fillStyle = '#252019';
    ctx.fillText('中国人嘴里的生死俗话，为什么互相打架？', W * 0.5, 195);

    // Left figure & bubble: 劝人善良 -> "下辈子变狗"
    if (leftPop > 0.01) {
      const lx = 520 - splitShift;
      const ly = 480;
      ctx.save();
      ctx.globalAlpha = leftPop * fadeOut;
      // Bubble
      ctx.fillStyle = '#b4432c';
      ctx.beginPath(); ctx.roundRect(lx - 260, ly - 150, 520, 170, 24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(lx - 40, ly + 20); ctx.lineTo(lx - 85, ly + 64); ctx.lineTo(lx + 10, ly + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff8ec';
      ctx.textAlign = 'center';
      ctx.font = `600 50px ${SERIF}`;
      ctx.fillText('“不怕下辈子变狗吗？”', lx, ly - 55);
      ctx.font = `400 22px ${SANS}`;
      ctx.fillStyle = 'rgba(255, 248, 236, 0.8)';
      ctx.fillText('劝别人善良时 · 三世轮回逻辑', lx, ly - 10);

      // Minimalist silhouette head/shoulders
      ctx.fillStyle = '#3a332b';
      ctx.beginPath(); ctx.arc(lx - 90, ly + 125, 34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(lx - 90, ly + 235, 68, Math.PI, 0); ctx.fill();
      ctx.restore();
    }

    // Right figure & bubble: 安慰自己 -> "人死如灯灭"
    if (rightPop > 0.01) {
      const rx = 1400 + splitShift;
      const ry = 480;
      ctx.save();
      ctx.globalAlpha = rightPop * fadeOut;
      ctx.fillStyle = '#2c3a47';
      ctx.beginPath(); ctx.roundRect(rx - 260, ry - 150, 520, 170, 24); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + 40, ry + 20); ctx.lineTo(rx + 85, ry + 64); ctx.lineTo(rx - 10, ry + 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef3f7';
      ctx.textAlign = 'center';
      ctx.font = `600 50px ${SERIF}`;
      ctx.fillText('“反正人死如灯灭！”', rx, ry - 55);
      ctx.font = `400 22px ${SANS}`;
      ctx.fillStyle = 'rgba(238, 243, 247, 0.78)';
      ctx.fillText('安慰自己时 · 一世归零逻辑', rx, ry - 10);

      ctx.fillStyle = '#3a332b';
      ctx.beginPath(); ctx.arc(rx + 90, ry + 125, 34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(rx + 90, ry + 235, 68, Math.PI, 0); ctx.fill();
      ctx.restore();
    }

    // Jagged fracture crack down the middle
    if (crackP > 0.01) {
      const pts = [[960, 240], [946, 330], [978, 420], [940, 520], [976, 610], [950, 710], [964, 800]];
      const segs = Math.floor((pts.length - 1) * crackP);
      ctx.strokeStyle = '#1f1b16';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i <= segs; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      if (segs < pts.length - 1) {
        const frac = (pts.length - 1) * crackP - segs;
        ctx.lineTo(lerp(pts[segs][0], pts[segs + 1][0], frac), lerp(pts[segs][1], pts[segs + 1][1], frac));
      }
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Second half of s02: Introduce the 3 life-view geometric models
    const localP = smoothstep(0.45, 0.78, p2);
    ctx.save();
    ctx.globalAlpha = localP;
    ctx.textAlign = 'center';
    ctx.font = `600 46px ${SERIF}`;
    ctx.fillStyle = '#252019';
    ctx.fillText('人类文明史上的三种生死观', W * 0.5, 225);

    const items = [
      { title: '一世说', sub: '有限线段 · 死后归零', x: 460 },
      { title: '二世说', sub: '折线延续 · 天堂或阴间', x: 960 },
      { title: '三世说', sub: '闭环循环 · 六道轮回', x: 1460 },
    ];
    items.forEach((it, idx) => {
      const y = 520;
      ctx.fillStyle = 'rgba(255, 252, 245, 0.75)';
      ctx.strokeStyle = 'rgba(42, 37, 30, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(it.x - 190, y - 165, 380, 340, 18); ctx.fill(); ctx.stroke();

      ctx.strokeStyle = '#9c3c27';
      ctx.lineWidth = 4;
      if (idx === 0) {
        ctx.beginPath(); ctx.moveTo(it.x - 95, y - 40); ctx.lineTo(it.x + 95, y - 40); ctx.stroke();
        ctx.fillStyle = '#9c3c27';
        ctx.beginPath(); ctx.arc(it.x - 95, y - 40, 8, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(it.x + 95, y - 40, 8, 0, Math.PI * 2); ctx.fill();
      } else if (idx === 1) {
        ctx.beginPath(); ctx.moveTo(it.x - 95, y); ctx.lineTo(it.x - 10, y); ctx.lineTo(it.x + 95, y - 82); ctx.stroke();
        ctx.fillStyle = '#9c3c27';
        ctx.beginPath(); ctx.arc(it.x - 10, y, 8, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(it.x, y - 42, 64, 0, Math.PI * 2); ctx.stroke();
      }

      ctx.font = `600 38px ${SERIF}`;
      ctx.fillStyle = '#241f18';
      ctx.fillText(it.title, it.x, y + 82);
      ctx.font = `400 22px ${SANS}`;
      ctx.fillStyle = 'rgba(42, 37, 30, 0.65)';
      ctx.fillText(it.sub, it.x, y + 128);
    });
    ctx.restore();
  }

  drawTopBar('01 · 现实钩子', false);
}

// Scene 3: One-Life View — flickering candle -> blown out -> curling smoke + 生→死→0 timeline
function renderOneLife(t, s3) {
  const p = clamp((t - s3.start) / Math.max(0.1, s3.duration));
  const blowP = smoothstep(0.32, 0.40, p); // flame extinguishes at ~36%

  const bg = ctx.createRadialGradient(W * 0.5, 420, 30, W * 0.5, 440, 760);
  const glow = 1 - blowP;
  bg.addColorStop(0, `rgba(68, 45, 22, ${0.55 * glow + 0.08})`);
  bg.addColorStop(1, '#0b0c0f');
  ctx.fillStyle = '#0b0c0f';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const cx = W * 0.5, baseY = 535;
  // Candle body
  ctx.save();
  const cGrad = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
  cGrad.addColorStop(0, '#cfc2ab');
  cGrad.addColorStop(0.5, '#f2e8d5');
  cGrad.addColorStop(1, '#9e917c');
  ctx.fillStyle = cGrad;
  ctx.beginPath(); ctx.roundRect(cx - 26, baseY - 120, 52, 145, 6); ctx.fill();
  // Wick
  ctx.strokeStyle = '#2d2822';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, baseY - 120); ctx.lineTo(cx, baseY - 142); ctx.stroke();

  // Flame before extinguished
  if (glow > 0.02) {
    const sway = Math.sin(t * 7.5) * 4 + Math.cos(t * 13) * 2 + blowP * 32;
    const fy = baseY - 142;
    const fScale = glow * (0.96 + 0.05 * Math.sin(t * 11));
    ctx.save();
    ctx.translate(cx, fy);
    ctx.scale(fScale, fScale);
    const halo = ctx.createRadialGradient(sway * 0.4, -45, 8, sway * 0.4, -45, 160);
    halo.addColorStop(0, 'rgba(255, 198, 92, 0.55)');
    halo.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sway * 0.4, -45, 160, 0, Math.PI * 2); ctx.fill();

    // Outer flame
    ctx.fillStyle = '#f59c2d';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-24, -22, -20 + sway, -68, sway, -104);
    ctx.bezierCurveTo(20 + sway, -68, 24, -22, 0, 0);
    ctx.fill();

    // Inner bright core
    ctx.fillStyle = '#fff5d1';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(-11, -20, -9 + sway * 0.5, -45, sway * 0.5, -66);
    ctx.bezierCurveTo(9 + sway * 0.5, -45, 11, -20, 0, -6);
    ctx.fill();
    ctx.restore();
  }

  // Rising wisp of smoke after blown out
  if (blowP > 0.05) {
    const smokeAge = clamp((p - 0.34) / 0.66);
    ctx.save();
    ctx.strokeStyle = `rgba(195, 202, 212, ${0.42 * (1 - smokeAge * 0.35)})`;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const maxH = lerp(20, 260, easeOutCubic(smokeAge));
    for (let dy = 0; dy <= maxH; dy += 8) {
      const x = cx + Math.sin(dy * 0.032 - t * 2.4) * (8 + dy * 0.14);
      const y = baseY - 146 - dy;
      if (dy === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Minimalist timeline below: 生 ─────────── 死 [0]
  const lineP = easeOutCubic(clamp((p - 0.12) / 0.35));
  const x0 = 420, x1 = 1420, ly = 720;
  ctx.strokeStyle = 'rgba(220, 224, 232, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(x1, ly); ctx.stroke();

  const curX = lerp(x0, x1, lineP);
  ctx.strokeStyle = blowP > 0.5 ? '#8d99a8' : '#e5b24c';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x0, ly); ctx.lineTo(curX, ly); ctx.stroke();

  ctx.fillStyle = '#e5b24c';
  ctx.beginPath(); ctx.arc(x0, ly, 10, 0, Math.PI * 2); ctx.fill();
  ctx.font = `600 34px ${SERIF}`;
  ctx.fillStyle = '#ebe3d5';
  ctx.textAlign = 'center';
  ctx.fillText('生', x0, ly + 56);

  if (lineP > 0.85) {
    const zeroP = smoothstep(0.32, 0.50, p);
    ctx.fillStyle = '#8d99a8';
    ctx.beginPath(); ctx.arc(x1, ly, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillText('死', x1, ly + 56);

    // Cold "0" at endpoint
    ctx.save();
    ctx.globalAlpha = zeroP;
    ctx.font = `700 108px ${SANS}`;
    ctx.fillStyle = '#9fb0c4';
    ctx.fillText('0', x1 + 95, ly + 36);
    ctx.font = `400 26px ${SANS}`;
    ctx.fillStyle = 'rgba(180, 194, 210, 0.78)';
    ctx.fillText('肉体与精神彻底归零', W * 0.5, 825);
    ctx.restore();
  }

  // Title
  ctx.font = `600 44px ${SERIF}`;
  ctx.fillStyle = '#efe7d6';
  ctx.textAlign = 'center';
  ctx.fillText('一世说', W * 0.5, 175);
  ctx.restore();

  drawTopBar('02 · 一世说', true);
}

// Scene 4-5: Two-Life View Split Screen — Left: Western lightning & paradise light; Right: Chinese ink ancestral hall & floating ash
function renderTwoLives(t, s4, s5) {
  const inS5 = t >= s5.start;
  const p4 = clamp((t - s4.start) / Math.max(0.1, s4.duration));
  const p5 = inS5 ? clamp((t - s5.start) / Math.max(0.1, s5.duration)) : 0;

  const leftActive = inS5 ? 0.55 : 1.0;
  const rightActive = inS5 ? 1.0 : 0.30;

  // LEFT HALF: Western Christianity (Storm + Lightning flash -> Endless golden light band)
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W * 0.5, H); ctx.clip();
  const lbg = ctx.createLinearGradient(0, 0, 0, H);
  lbg.addColorStop(0, '#101521');
  lbg.addColorStop(0.55, '#1d2536');
  lbg.addColorStop(1, '#2f291e');
  ctx.fillStyle = lbg;
  ctx.fillRect(0, 0, W * 0.5, H);

  // Endless paradise golden light band on horizon
  const heavenP = inS5 ? 1 : smoothstep(0.42, 0.75, p4);
  const hGrad = ctx.createLinearGradient(0, 500, 0, 760);
  hGrad.addColorStop(0, `rgba(248, 214, 134, ${0.0})`);
  hGrad.addColorStop(0.45, `rgba(248, 214, 134, ${0.42 * heavenP * leftActive})`);
  hGrad.addColorStop(1, `rgba(248, 214, 134, ${0.05 * heavenP * leftActive})`);
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 500, W * 0.5, 260);

  // Radiant light rays
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(255, 232, 168, ${0.08 * heavenP * leftActive})`;
    ctx.beginPath();
    ctx.moveTo(480, 610);
    ctx.lineTo(120 + i * 160, 120);
    ctx.lineTo(190 + i * 160, 120);
    ctx.closePath();
    ctx.fill();
  }

  // Brief lightning bolt representing short earthly decades
  const boltPulse = (!inS5 && p4 > 0.28 && p4 < 0.62) ? (0.4 + 0.6 * Math.abs(Math.sin(t * 9))) : 0.22;
  ctx.strokeStyle = `rgba(220, 238, 255, ${boltPulse * leftActive})`;
  ctx.shadowColor = 'rgba(160, 210, 255, 0.9)';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(460, 175); ctx.lineTo(425, 290); ctx.lineTo(475, 320); ctx.lineTo(410, 465); ctx.lineTo(450, 495); ctx.lineTo(395, 585);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.globalAlpha = leftActive;
  ctx.font = `600 40px ${SERIF}`;
  ctx.fillStyle = '#f3dfb2';
  ctx.fillText('西方二世说 · 基督教', 480, 185);
  ctx.font = `400 24px ${SANS}`;
  ctx.fillStyle = 'rgba(235, 228, 214, 0.8)';
  ctx.fillText('今生如闪电 · 换永久天堂', 480, 770);
  ctx.restore();

  // RIGHT HALF: Ancient China (Ink-wash ancestral hall + gently rising paper ash)
  ctx.save();
  ctx.beginPath(); ctx.rect(W * 0.5, 0, W * 0.5, H); ctx.clip();
  const rbg = ctx.createLinearGradient(W * 0.5, 0, W * 0.5, H);
  rbg.addColorStop(0, '#181c1d');
  rbg.addColorStop(0.6, '#262b2b');
  rbg.addColorStop(1, '#141717');
  ctx.fillStyle = rbg;
  ctx.fillRect(W * 0.5, 0, W * 0.5, H);

  ctx.globalAlpha = rightActive;
  // Ancestral hall (祠堂) minimalist ink silhouette
  const hx = 1440, hy = 650;
  ctx.fillStyle = '#0f1212';
  // Sweeping eaves roof
  ctx.beginPath();
  ctx.moveTo(hx - 230, hy - 140);
  ctx.quadraticCurveTo(hx, hy - 185, hx + 230, hy - 140);
  ctx.lineTo(hx + 200, hy - 105);
  ctx.lineTo(hx - 200, hy - 105);
  ctx.closePath(); ctx.fill();
  // Pillars & hall base
  ctx.fillRect(hx - 155, hy - 105, 18, 130);
  ctx.fillRect(hx - 55, hy - 105, 18, 130);
  ctx.fillRect(hx + 37, hy - 105, 18, 130);
  ctx.fillRect(hx + 137, hy - 105, 18, 130);
  ctx.fillRect(hx - 210, hy + 25, 420, 22);

  // Subtle warm lantern glow inside hall
  const lg = ctx.createRadialGradient(hx, hy - 55, 8, hx, hy - 55, 110);
  lg.addColorStop(0, 'rgba(224, 118, 56, 0.55)');
  lg.addColorStop(1, 'rgba(224, 118, 56, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(hx, hy - 55, 110, 0, Math.PI * 2); ctx.fill();

  // Rising joss-paper ash particles (清明纸灰)
  const rand = mulberry32(505);
  for (let i = 0; i < 28; i++) {
    const baseX = W * 0.5 + 140 + rand() * 680;
    const speed = 28 + rand() * 44;
    const phase = rand() * 100;
    const y = 780 - ((t * speed + phase * 15) % 560);
    const x = baseX + Math.sin(t * 1.4 + phase) * 26;
    const sz = 4 + rand() * 7;
    const a = smoothstep(780, 680, y) * smoothstep(220, 340, y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.8 + phase);
    ctx.fillStyle = i % 4 === 0 ? `rgba(229, 178, 76, ${0.55 * a})` : `rgba(205, 200, 190, ${0.45 * a})`;
    ctx.fillRect(-sz * 0.5, -sz * 0.3, sz, sz * 0.6);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.font = `600 40px ${SERIF}`;
  ctx.fillStyle = '#e8dfd0';
  ctx.fillText('中国古人二世说 · 阴阳', 1440, 185);
  ctx.font = `400 24px ${SANS}`;
  ctx.fillStyle = 'rgba(232, 223, 208, 0.8)';
  ctx.fillText('魂归阴间 · 祖宗团聚 · 清明烧纸', 1440, 770);
  ctx.restore();

  // Center golden divider
  ctx.strokeStyle = 'rgba(229, 178, 76, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W * 0.5, 100); ctx.lineTo(W * 0.5, H - 150); ctx.stroke();

  drawTopBar('03 · 二世说对照', true);
}

// Scene 6-7: Real Ganges dusk photograph -> Rotating Six Realms Wheel -> Pull back to 3-model comparison locked on ring
function renderThreeLives(t, s6, s7) {
  const inS7 = t >= s7.start;
  const p6 = clamp((t - s6.start) / Math.max(0.1, s6.duration));
  const p7 = inS7 ? clamp((t - s7.start) / Math.max(0.1, s7.duration)) : 0;

  // Ganges dusk gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1c1210');
  bg.addColorStop(0.45, '#4a2618');
  bg.addColorStop(0.68, '#8a4826');
  bg.addColorStop(0.74, '#2b1914');
  bg.addColorStop(1, '#120d0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Real Ganges dusk photograph with gentle Ken Burns zoom & warm atmospheric overlay
  const ganges = loadedImages.ganges;
  const duskAlpha = inS7 ? (1 - smoothstep(0.35, 0.72, p7) * 0.55) : 1;
  if (ganges && ganges.complete && ganges.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.72 * duskAlpha;
    const zoom = lerp(1.02, 1.12, clamp((t - s6.start) / Math.max(1, (s7.end - s6.start))));
    const scale = Math.max(W / ganges.naturalWidth, H / ganges.naturalHeight) * zoom;
    const dw = ganges.naturalWidth * scale;
    const dh = ganges.naturalHeight * scale;
    ctx.drawImage(ganges, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    // Warm dusk color grading veil so wheel & typography pop crisply
    const veil = ctx.createRadialGradient(W * 0.5, H * 0.48, 80, W * 0.5, H * 0.5, W * 0.75);
    veil.addColorStop(0, 'rgba(24, 14, 10, 0.32)');
    veil.addColorStop(1, 'rgba(14, 10, 8, 0.74)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  } else {
    ctx.save();
    ctx.globalAlpha = duskAlpha;
    const sun = ctx.createRadialGradient(W * 0.5, 670, 15, W * 0.5, 670, 240);
    sun.addColorStop(0, 'rgba(255, 206, 128, 0.55)');
    sun.addColorStop(1, 'rgba(255, 140, 64, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(W * 0.5, 670, 240, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 16; i++) {
      const ry = 710 + i * 16;
      const rw = (280 - i * 10) + Math.sin(t * 2 + i) * 30;
      ctx.fillStyle = `rgba(245, 185, 108, ${0.24 - i * 0.012})`;
      ctx.fillRect(W * 0.5 - rw * 0.5, ry, rw, 2.5);
    }
    ctx.restore();
  }

  // Pull-back transition in second half of s07 to show all 3 models side by side
  const pullBack = inS7 ? easeInOutCubic(smoothstep(0.42, 0.72, p7)) : 0;
  const wheelCx = lerp(W * 0.5, 1420, pullBack);
  const wheelCy = lerp(495, 510, pullBack);
  const wheelR = lerp(255, 165, pullBack);
  const wheelAlpha = inS7 ? 1 : smoothstep(0.08, 0.28, p6);

  // Rotating Six Realms Wheel (六道圆环)
  ctx.save();
  ctx.globalAlpha = wheelAlpha;
  ctx.translate(wheelCx, wheelCy);

  const realms = ['天道', '阿修罗', '人道', '畜生', '饿鬼', '地狱'];
  const rot = t * 0.22;

  // Outer & inner rings
  ctx.strokeStyle = '#f3cb72';
  ctx.shadowColor = 'rgba(243, 203, 114, 0.65)';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, wheelR, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, wheelR * 0.44, 0, Math.PI * 2); ctx.stroke();
  ctx.shadowBlur = 0;

  // 6 sectors
  realms.forEach((name, i) => {
    const a0 = rot + (i * Math.PI * 2) / 6;
    const aMid = a0 + Math.PI / 6;
    ctx.strokeStyle = 'rgba(243, 203, 114, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * wheelR * 0.44, Math.sin(a0) * wheelR * 0.44);
    ctx.lineTo(Math.cos(a0) * wheelR, Math.sin(a0) * wheelR);
    ctx.stroke();

    const tx = Math.cos(aMid) * wheelR * 0.73;
    const ty = Math.sin(aMid) * wheelR * 0.73;
    ctx.font = `600 ${Math.round(lerp(28, 20, pullBack))}px ${SERIF}`;
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, tx, ty);
  });

  // Center text
  ctx.font = `600 ${Math.round(lerp(34, 24, pullBack))}px ${SERIF}`;
  ctx.fillStyle = '#f3cb72';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('三世轮回', 0, 0);
  ctx.restore();

  // Key clarification banner during early s07 ("三世轮回，不是佛教发明的，而是印度固有的生命观")
  if (inS7 && pullBack < 0.7) {
    const kAlpha = smoothstep(0.05, 0.18, p7) * (1 - smoothstep(0.42, 0.62, p7));
    ctx.save();
    ctx.globalAlpha = kAlpha;
    ctx.textAlign = 'center';
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillStyle = '#f5d07a';
    ctx.fillText('三世轮回 · 古印度固有生命观（非佛教发明）', W * 0.5, 175);
    ctx.restore();
  }

  // Three models floating side by side when pulled back (segment, bent line, highlighted ring)
  if (pullBack > 0.05) {
    ctx.save();
    ctx.globalAlpha = pullBack;
    ctx.textAlign = 'center';
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillStyle = '#f5ebd6';
    ctx.fillText('你对生死的底层理解，藏在今天的每一次选择里', W * 0.5, 185);

    // Model 1: Segment (一世说)
    const m1x = 460, my = 510;
    ctx.strokeStyle = 'rgba(218, 224, 232, 0.65)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(m1x - 120, my); ctx.lineTo(m1x + 120, my); ctx.stroke();
    ctx.fillStyle = '#cfd7e2';
    ctx.beginPath(); ctx.arc(m1x - 120, my, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(m1x + 120, my, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = `600 32px ${SERIF}`;
    ctx.fillText('一世说 · 归零', m1x, my + 220);

    // Model 2: Bent line (二世说)
    const m2x = 940;
    ctx.strokeStyle = 'rgba(218, 224, 232, 0.72)';
    ctx.beginPath(); ctx.moveTo(m2x - 120, my + 45); ctx.lineTo(m2x - 10, my + 45); ctx.lineTo(m2x + 120, my - 75); ctx.stroke();
    ctx.beginPath(); ctx.arc(m2x - 10, my + 45, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillText('二世说 · 延续', m2x, my + 220);

    // Model 3 label under highlighted ring
    ctx.fillStyle = '#f3cb72';
    ctx.fillText('三世说 · 轮回', wheelCx, my + 220);
    ctx.restore();
  }

  drawTopBar('04 · 三世说与收束', true);
}

let timeline = null;
const loadedImages = {};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().catch(() => {}).then(() => resolve(img)) : resolve(img));
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function init() {
  const res = await fetch('./timeline.json');
  timeline = await res.json();
  const [ganges] = await Promise.all([
    loadImage('./images/ganges-dusk.jpg'),
    document.fonts.load('300 24px "Noto Sans SC"'),
    document.fonts.load('400 24px "Noto Sans SC"'),
    document.fonts.load('500 24px "Noto Sans SC"'),
    document.fonts.load('600 24px "Noto Sans SC"'),
  ]);
  loadedImages.ganges = ganges;
  await document.fonts.ready;

  const byId = Object.fromEntries(timeline.scenes.map(s => [s.id, s]));

  window.render = async (t) => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    ctx.clearRect(0, 0, W, H);
    const s1 = byId.s01, s2 = byId.s02, s3 = byId.s03, s4 = byId.s04, s5 = byId.s05, s6 = byId.s06, s7 = byId.s07;
    if (t < s3.start) {
      renderHook(t, s1, s2);
    } else if (t < s4.start) {
      renderOneLife(t, s3);
    } else if (t < s6.start) {
      renderTwoLives(t, s4, s5);
    } else {
      renderThreeLives(t, s6, s7);
    }
    const foot = ctx.createLinearGradient(0, H - 105, 0, H);
    foot.addColorStop(0, 'rgba(10, 10, 10, 0)');
    foot.addColorStop(1, 'rgba(10, 10, 10, 0.14)');
    ctx.fillStyle = foot;
    ctx.fillRect(0, H - 105, W, 105);
    ctx.restore();
  };

  window.READY = true;
}

init();
