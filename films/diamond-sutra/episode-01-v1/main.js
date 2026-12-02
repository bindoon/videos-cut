const W = 1920, H = 1080;
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const SANS = '"Noto Sans SC", "PingFang SC", sans-serif';
const SERIF = '"Songti SC", "STSong", "Noto Serif SC", "Noto Sans SC", serif';
const CALLIG = '"Kaiti SC", "STKaiti", "Songti SC", "Noto Sans SC", serif';

function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOutCubic(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
function easeOutBack(t) { t = clamp(t); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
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

// Deterministic paper grain for parchment section
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 256; grainCanvas.height = 256;
{
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(256, 256);
  const rand = mulberry32(101);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 120 + Math.floor(rand() * 30);
    img.data[i] = v; img.data[i + 1] = v - 4; img.data[i + 2] = v - 10;
    img.data[i + 3] = 16;
  }
  gctx.putImageData(img, 0, 0);
}
const grainPattern = ctx.createPattern(grainCanvas, 'repeat');

// Precomputed ambient floating gold-dust particles
const DUST = [];
{
  const rand = mulberry32(777);
  for (let i = 0; i < 65; i++) {
    DUST.push({
      x: rand() * W,
      y: rand() * H,
      r: 1.2 + rand() * 2.8,
      vx: (rand() - 0.5) * 14,
      vy: -8 - rand() * 18,
      phase: rand() * Math.PI * 2,
      gold: rand() > 0.3,
    });
  }
}

function drawDust(t, alpha = 1) {
  ctx.save();
  for (const p of DUST) {
    const x = ((p.x + t * p.vx) % W + W) % W;
    const y = ((p.y + t * p.vy) % H + H) % H;
    const tw = 0.45 + 0.55 * Math.sin(t * 2.2 + p.phase);
    ctx.fillStyle = p.gold
      ? `rgba(242, 198, 108, ${0.42 * tw * alpha})`
      : `rgba(128, 210, 200, ${0.32 * tw * alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTopBar(chapter, dark = true) {
  ctx.save();
  ctx.font = `500 21px ${SANS}`;
  ctx.fillStyle = dark ? 'rgba(235, 224, 202, 0.52)' : 'rgba(42, 35, 26, 0.58)';
  ctx.textAlign = 'left';
  ctx.fillText('《金刚经》导读 · 01', 76, 62);
  ctx.textAlign = 'right';
  ctx.fillText(chapter, W - 76, 62);
  ctx.strokeStyle = dark ? 'rgba(229, 178, 76, 0.22)' : 'rgba(56, 42, 26, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(76, 78); ctx.lineTo(W - 76, 78); ctx.stroke();
  ctx.restore();
}

function drawBeam(x0, y0, x1, y1, width0, width1, colorRGB, alpha) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.save();
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, `rgba(${colorRGB}, ${alpha * 0.95})`);
  grad.addColorStop(0.5, `rgba(${colorRGB}, ${alpha * 0.45})`);
  grad.addColorStop(1, `rgba(${colorRGB}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * width0 * 0.5, y0 + ny * width0 * 0.5);
  ctx.lineTo(x1 + nx * width1 * 0.5, y1 + ny * width1 * 0.5);
  ctx.lineTo(x1 - nx * width1 * 0.5, y1 - ny * width1 * 0.5);
  ctx.lineTo(x0 - nx * width0 * 0.5, y0 - ny * width0 * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Cinematic circular portrait medallion with glowing rim + fallback calligraphy seal
function drawAvatarMedallion(img, cx, cy, r, name, sub, accent, pop = 1, active = 0, dark = true) {
  if (pop <= 0.01) return;
  ctx.save();
  const scale = lerp(0.62, 1.0, easeOutBack(pop)) * (1 + 0.07 * active);
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(pop * 1.4);

  // Outer radiant aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * (1.55 + 0.35 * active));
  aura.addColorStop(0, active > 0.2 ? 'rgba(243, 203, 114, 0.52)' : 'rgba(229, 178, 76, 0.22)');
  aura.addColorStop(1, 'rgba(229, 178, 76, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(0, 0, r * (1.55 + 0.35 * active), 0, Math.PI * 2); ctx.fill();

  // Clip circle for portrait
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  if (img && img.complete && img.naturalWidth > 0) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const sc = Math.max((r * 2) / iw, (r * 2) / ih) * 1.06;
    const dw = iw * sc, dh = ih * sc;
    ctx.drawImage(img, -dw * 0.5, -dh * 0.38, dw, dh);
    // Subtle rim shading
    const sh = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    sh.addColorStop(0, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(10,8,6,0.45)');
    ctx.fillStyle = sh;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  } else {
    const fg = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
    fg.addColorStop(0, '#3a3126');
    fg.addColorStop(1, '#191511');
    ctx.fillStyle = fg;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.font = `700 ${Math.round(r * 0.72)}px ${SERIF}`;
    ctx.fillStyle = '#f3cb72';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name[0], 0, 2);
  }
  ctx.restore();

  // Double metallic ring
  ctx.strokeStyle = active > 0.2 ? '#f7d57f' : accent;
  ctx.lineWidth = active > 0.2 ? 4 : 2.5;
  ctx.beginPath(); ctx.arc(0, 0, r + 2, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 203, 114, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r + 10, 0, Math.PI * 2); ctx.stroke();

  // Nameplate below medallion
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 28px ${SERIF}`;
  ctx.fillStyle = dark ? (active > 0.2 ? '#ffe091' : '#f3ead8') : '#241c14';
  ctx.fillText(name, 0, r + 42);
  if (sub) {
    ctx.font = `400 17px ${SANS}`;
    ctx.fillStyle = dark ? 'rgba(229, 214, 186, 0.68)' : 'rgba(62, 46, 30, 0.72)';
    ctx.fillText(sub, 0, r + 68);
  }
  ctx.restore();
}

// Rounded museum portrait card
function drawPortraitPhoto(img, x, y, w, h, radius, zoom = 1.0) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) * 0.5;
  const dy = y + (h - dh) * 0.20;
  ctx.drawImage(img, dx, dy, dw, dh);
  const vig = ctx.createLinearGradient(x, y + h * 0.50, x, y + h);
  vig.addColorStop(0, 'rgba(14, 12, 10, 0)');
  vig.addColorStop(1, 'rgba(14, 12, 10, 0.90)');
  ctx.fillStyle = vig;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

// Scene 1-2: Dark-gold cinematic opening — three volumetric light pillars, 6 named portraits popping in on cue, vortex collapse -> golden blade slash!
function renderHook(t, s1, s2) {
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.5, W * 0.78);
  bg.addColorStop(0, '#1e1a15');
  bg.addColorStop(0.55, '#12100e');
  bg.addColorStop(1, '#080709');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural radial grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(229, 178, 76, 0.06)';
  ctx.lineWidth = 1;
  for (let r = 180; r <= 780; r += 150) {
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.50, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  drawDust(t, 1.0);

  const inS2 = t >= s2.start;
  const p1 = clamp((t - s1.start) / Math.max(0.1, s1.duration));
  const p2 = inS2 ? clamp((t - s2.start) / Math.max(0.1, s2.duration)) : 0;

  // Phase 1A (first half of s01): High-impact dark-gold volumetric pillars + bold warning stamp
  const sixStart = s1.start + s1.duration * 0.44;
  const inSix = !inS2 && t >= sixStart;
  const cleave = inS2 ? easeOutCubic(clamp((p2 - 0.44) / 0.30)) : 0;
  const collapse = inS2 ? (1 - cleave) : smoothstep(0.84, 1.0, p1) * 0.55;
  const muddy = inS2 ? smoothstep(0.06, 0.36, p2) * (1 - smoothstep(0.44, 0.56, p2)) : 0;

  const cx = W * 0.5, cy = H * 0.50;
  const spread = lerp(490, 48, collapse);

  // Volumetric light shafts (道·青玉, 儒·玄墨银, 佛·金刚金)
  const beams = [
    { label: '道 · 青玉', x: cx - spread, rgb: '56, 184, 170', srcX: cx - spread * 1.25, srcY: 70 },
    { label: '儒 · 玄墨', x: cx,          rgb: '148, 168, 198', srcX: cx,                srcY: 60 },
    { label: '佛 · 金刚', x: cx + spread, rgb: '240, 182, 62',  srcX: cx + spread * 1.25, srcY: 70 },
  ];

  const beamAlphaScale = inSix ? 0.35 : 1.0;
  beams.forEach((b, idx) => {
    const sway = Math.sin(t * 1.1 + idx * 1.9) * 14 * (1 - collapse * 0.7);
    const a = lerp(0.75, 0.25, muddy) * beamAlphaScale;
    drawBeam(b.srcX + sway, b.srcY, b.x, H - 110, 64, 240, b.rgb, a);
    drawBeam(b.srcX + sway, b.srcY, b.x, H - 130, 12, 36, b.rgb, a * 0.95);

    if (!inSix && muddy < 0.35) {
      ctx.save();
      ctx.globalAlpha = clamp(1 - muddy * 2.4) * (inS2 ? cleave : 1);
      ctx.font = `600 30px ${SERIF}`;
      ctx.fillStyle = `rgb(${b.rgb})`;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x, H - 175);
      ctx.restore();
    }
  });

  // Opening title & sharp critical framing (first half of s01)
  if (!inS2 && !inSix) {
    const enter = easeOutCubic(clamp(p1 * 4.5));
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.textAlign = 'center';
    // Red-gold critical tag so viewer immediately knows we are debunking "三教合一"
    ctx.fillStyle = 'rgba(186, 48, 34, 0.90)';
    ctx.beginPath(); ctx.roundRect(cx - 175, 195, 350, 48, 24); ctx.fill();
    ctx.font = `600 22px ${SANS}`;
    ctx.fillStyle = '#fff3df';
    ctx.fillText('破除国学最大误区 · 01', cx, 227);

    // Big heroic title
    ctx.font = `700 72px ${SERIF}`;
    ctx.fillStyle = '#f8efd9';
    ctx.shadowColor = 'rgba(240, 182, 62, 0.35)';
    ctx.shadowBlur = 24;
    ctx.fillText('“三教合一”', cx, 355);
    ctx.shadowBlur = 0;

    // Crossed-out slash across "殊途同归" when narration mentions it
    const slashX = smoothstep(0.18, 0.36, p1);
    ctx.font = `600 50px ${SERIF}`;
    ctx.fillStyle = '#e8b85a';
    ctx.fillText('反而是对佛教最大的误读', cx, 438);

    // Three floating geometric rings under title
    const ringGlow = 0.55 + 0.45 * Math.sin(t * 2.6);
    beams.forEach((b, i) => {
      const rx = cx + (i - 1) * 320;
      const ry = 635;
      ctx.strokeStyle = `rgba(${b.rgb}, ${0.65 * ringGlow})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(rx, ry, 72, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(${b.rgb}, 0.10)`;
      ctx.beginPath(); ctx.arc(rx, ry, 72, 0, Math.PI * 2); ctx.fill();
      ctx.font = `600 36px ${SERIF}`;
      ctx.fillStyle = '#f4ebd8';
      ctx.fillText(['道', '儒', '佛'][i], rx, ry + 13);
    });

    // Subtle warning "≠ 混为一谈"
    if (slashX > 0.02) {
      ctx.globalAlpha = slashX;
      ctx.font = `600 38px ${SANS}`;
      ctx.fillStyle = '#e35d4b';
      ctx.fillText('≠', cx - 160, 648);
      ctx.fillText('≠', cx + 160, 648);
    }
    ctx.restore();
  }

  // Phase 1B (second half of s01): 6 named portraits popping in sequentially!
  // 孔子、老子、释迦牟尼、苏格拉底、耶稣、爱因斯坦
  if (inSix || (inS2 && p2 < 0.46)) {
    const sixP = inS2 ? 1.0 : clamp((t - sixStart) / Math.max(0.1, s1.end - sixStart));
    const pullIn = inS2 ? easeInOutCubic(clamp(p2 / 0.38)) : 0;
    const fadeOut = inS2 ? (1 - smoothstep(0.30, 0.46, p2)) : 1;

    const six = [
      { key: 'confucius',  name: '孔子',     sub: '儒家',   accent: '#9fb38d', at: 0.05 },
      { key: 'laozi',      name: '老子',     sub: '道家',   accent: '#52b8ac', at: 0.16 },
      { key: 'shakyamuni', name: '释迦牟尼', sub: '佛教',   accent: '#f0b63e', at: 0.27 },
      { key: 'socrates',   name: '苏格拉底', sub: '古希腊', accent: '#7fb3d5', at: 0.40 },
      { key: 'jesus',      name: '耶稣',     sub: '基督教', accent: '#d6a47e', at: 0.51 },
      { key: 'einstein',   name: '爱因斯坦', sub: '科学',   accent: '#b6a8d6', at: 0.62 },
    ];

    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.textAlign = 'center';
    ctx.font = `500 28px ${SANS}`;
    ctx.fillStyle = 'rgba(243, 203, 114, 0.85)';
    ctx.fillText('把古今中外的圣哲强行“打包成一回事”？', cx, 168);

    // Connect appeared nodes with glowing constellation arc
    const coords = six.map((_, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const baseX = cx + (col - 1) * 430;
      const baseY = row === 0 ? 355 : 665;
      return {
        x: lerp(baseX, cx, pullIn * 0.78),
        y: lerp(baseY, cy, pullIn * 0.78),
      };
    });

    ctx.strokeStyle = `rgba(229, 178, 76, ${0.28 * (1 - pullIn * 0.5)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started = false;
    six.forEach((p, i) => {
      if (sixP >= p.at) {
        if (!started) { ctx.moveTo(coords[i].x, coords[i].y); started = true; }
        else ctx.lineTo(coords[i].x, coords[i].y);
      }
    });
    ctx.stroke();

    six.forEach((p, i) => {
      const pop = clamp((sixP - p.at) / 0.14);
      const isCurrent = (!inS2 && sixP >= p.at && sixP < p.at + 0.16) ? 1 : 0;
      drawAvatarMedallion(
        loadedImages[p.key],
        coords[i].x, coords[i].y,
        92, p.name, p.sub, p.accent,
        pop, isCurrent, true
      );
    });
    ctx.restore();
  }

  // Muddy swirling vortex during "和稀泥" in s02
  if (muddy > 0.01) {
    ctx.save();
    for (let k = 0; k < 5; k++) {
      const ang = t * (1.2 + k * 0.3) + k * 1.4;
      const rx = cx + Math.cos(ang) * 42 * muddy;
      const ry = cy + Math.sin(ang) * 26 * muddy;
      const r = 160 + k * 52;
      const mg = ctx.createRadialGradient(rx, ry, 18, rx, ry, r);
      mg.addColorStop(0, `rgba(116, 112, 106, ${0.78 * muddy})`);
      mg.addColorStop(0.6, `rgba(82, 80, 76, ${0.42 * muddy})`);
      mg.addColorStop(1, 'rgba(82, 80, 76, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(rx, ry, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.font = `700 64px ${SERIF}`;
    ctx.fillStyle = `rgba(235, 228, 214, ${0.92 * muddy})`;
    ctx.fillText('“和稀泥”', cx, cy + 20);
    ctx.restore();
  }

  // Dramatic Diamond-Gold Blade Slash + shockwave ring + spark burst!
  if (inS2 && p2 > 0.40 && p2 < 0.88) {
    const slashT = clamp((p2 - 0.40) / 0.14);
    const slashFade = 1 - smoothstep(0.56, 0.86, p2);
    const yEnd = lerp(90, H - 120, easeOutCubic(slashT));

    ctx.save();
    // Shockwave ring expanding from center
    const waveP = clamp((p2 - 0.44) / 0.34);
    if (waveP > 0) {
      ctx.strokeStyle = `rgba(255, 224, 138, ${0.75 * (1 - waveP)})`;
      ctx.lineWidth = lerp(6, 1, waveP);
      ctx.beginPath(); ctx.arc(cx, cy, lerp(20, 560, easeOutCubic(waveP)), 0, Math.PI * 2); ctx.stroke();
    }

    // Golden energy blade
    ctx.strokeStyle = `rgba(255, 250, 228, ${0.98 * slashFade})`;
    ctx.shadowColor = 'rgba(245, 186, 56, 1.0)';
    ctx.shadowBlur = 36;
    ctx.lineWidth = lerp(12, 2.5, slashFade);
    ctx.beginPath(); ctx.moveTo(cx, 90); ctx.lineTo(cx, yEnd); ctx.stroke();

    // Sparks flying outward along blade
    const rand = mulberry32(999);
    for (let i = 0; i < 24; i++) {
      const sy = 160 + rand() * 720;
      if (sy > yEnd) continue;
      const dir = i % 2 === 0 ? 1 : -1;
      const dist = (20 + rand() * 190) * easeOutCubic(waveP);
      const sx = cx + dir * dist;
      const sz = 2 + rand() * 4;
      ctx.fillStyle = `rgba(255, 226, 132, ${0.9 * slashFade})`;
      ctx.beginPath(); ctx.arc(sx, sy + (rand() - 0.5) * 40 * waveP, sz, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Post-cleave crisp tagline
  if (inS2 && p2 > 0.56) {
    const tagA = smoothstep(0.56, 0.72, p2);
    ctx.save();
    ctx.globalAlpha = tagA;
    ctx.textAlign = 'center';
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillStyle = '#f7d88b';
    ctx.fillText('还原佛教最震撼的独特性', cx, 210);
    ctx.restore();
  }

  drawTopBar('01 · 暗金破题', true);
}

// Scene 3-4: Axial Age (Jaspers + 4 real museum portraits) -> Western Philosophy (3 real portraits + spines) -> Silk Road
function renderCivilization(t, s3, s4) {
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.5, W * 0.8);
  bg.addColorStop(0, '#1c1814');
  bg.addColorStop(1, '#0c0b0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawDust(t, 0.85);

  const inS4 = t >= s4.start;
  const p3 = clamp((t - s3.start) / Math.max(0.1, s3.duration));
  const p4 = inS4 ? clamp((t - s4.start) / Math.max(0.1, s4.duration)) : 0;

  if (!inS4 && p3 < 0.56) {
    const localP = p3 / 0.56;
    // Top badge with Karl Jaspers portrait medallion
    const jaspersPop = easeOutCubic(clamp(localP / 0.14));
    ctx.save();
    ctx.globalAlpha = jaspersPop;
    drawAvatarMedallion(loadedImages.jaspers, 575, 165, 44, '', '', '#d8b26a', jaspersPop, 0, true);
    ctx.textAlign = 'left';
    ctx.font = `600 30px ${SERIF}`;
    ctx.fillStyle = '#f2d080';
    ctx.fillText('德国哲学家 · 雅斯贝尔斯「轴心时代」', 645, 158);
    ctx.font = `400 20px ${SANS}`;
    ctx.fillStyle = 'rgba(232, 222, 204, 0.65)';
    ctx.fillText('三千年人类文明史影响最深远的四位圣者', 645, 192);
    ctx.restore();

    const sages = [
      { key: 'socrates',   name: '苏格拉底', sub: 'Socrates · 古希腊', accent: '#8cb4c9', at: 0.42 },
      { key: 'confucius',  name: '孔子',     sub: 'Confucius · 中国',  accent: '#9fb38d', at: 0.54 },
      { key: 'jesus',      name: '耶稣',     sub: 'Jesus · 希伯来',    accent: '#c9a68c', at: 0.66 },
      { key: 'shakyamuni', name: '释迦牟尼', sub: 'Śākyamuni · 古印度', accent: '#f0b63e', at: 0.78 },
    ];

    const cardW = 365, cardH = 515, gap = 46;
    const totalW = cardW * 4 + gap * 3;
    const startX = (W - totalW) * 0.5 + cardW * 0.5;
    const panX = lerp(24, -18, localP);

    sages.forEach((sg, i) => {
      const enter = easeOutCubic(clamp((localP - 0.12 - i * 0.10) / 0.18));
      const spokenBoost = smoothstep(sg.at - 0.04, sg.at + 0.06, localP) * (i === 3 ? 1 : (1 - smoothstep(sg.at + 0.14, sg.at + 0.24, localP) * 0.65));
      const cx = startX + i * (cardW + gap) + panX;
      const cy = 535 + (1 - enter) * 50 - spokenBoost * 14;
      const x0 = cx - cardW * 0.5, y0 = cy - cardH * 0.5;

      ctx.save();
      ctx.globalAlpha = enter;
      if (spokenBoost > 0.1) {
        ctx.shadowColor = i === 3 ? 'rgba(240, 182, 62, 0.75)' : 'rgba(220, 200, 160, 0.45)';
        ctx.shadowBlur = 32 * spokenBoost;
      }
      ctx.fillStyle = '#1b1815';
      ctx.beginPath(); ctx.roundRect(x0, y0, cardW, cardH, 16); ctx.fill();
      ctx.shadowBlur = 0;

      const photo = loadedImages[sg.key];
      if (photo && photo.complete && photo.naturalWidth > 0) {
        drawPortraitPhoto(photo, x0 + 5, y0 + 5, cardW - 10, cardH - 10, 12, lerp(1.02, 1.10, localP) + spokenBoost * 0.03);
      }

      // Glowing border
      ctx.strokeStyle = i === 3
        ? `rgba(245, 198, 88, ${0.55 + 0.45 * spokenBoost})`
        : `rgba(231, 222, 201, ${0.24 + 0.45 * spokenBoost})`;
      ctx.lineWidth = (i === 3 || spokenBoost > 0.3) ? 3.2 : 1.5;
      ctx.beginPath(); ctx.roundRect(x0, y0, cardW, cardH, 16); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = `600 38px ${SERIF}`;
      ctx.fillStyle = i === 3 ? '#f7d276' : '#f5ede0';
      ctx.fillText(sg.name, cx, y0 + cardH - 64);
      ctx.font = `400 20px ${SANS}`;
      ctx.fillStyle = 'rgba(238, 230, 212, 0.78)';
      ctx.fillText(sg.sub, cx, y0 + cardH - 26);
      ctx.restore();
    });
  } else if (!inS4) {
    // Part B: Western modern philosophers with real portraits + golden Mahayana neural-light thread
    const localP = clamp((p3 - 0.56) / 0.44);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `600 38px ${SERIF}`;
    ctx.fillStyle = '#f3e7cf';
    ctx.fillText('近现代西方哲学大师著作里，随处可见大乘佛教的影子', W * 0.5, 178);
    ctx.restore();

    const thinkers = [
      { key: 'schopenhauer', name: '叔本华',     sub: '意志与表象', col: '#3a3228', at: 0.08 },
      { key: 'heidegger',    name: '海德格尔',   sub: '存在与时间', col: '#2b3438', at: 0.24 },
      { key: 'wittgenstein', name: '维特根斯坦', sub: '语言与界限', col: '#342c36', at: 0.42 },
      { key: null,           name: '后现代主义', sub: '解构与空性', col: '#3c3020', at: 0.58 },
    ];

    const cw = 330, ch = 470, cgap = 48;
    const xStart = (W - (cw * 4 + cgap * 3)) * 0.5;

    // Connecting luminous golden wave behind cards
    const threadP = easeInOutCubic(clamp((localP - 0.15) / 0.65));
    if (threadP > 0) {
      ctx.save();
      ctx.strokeStyle = '#f0b844';
      ctx.shadowColor = 'rgba(240, 184, 68, 0.9)';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      const lx0 = xStart - 40, lx1 = lerp(lx0, xStart + cw * 4 + cgap * 3 + 40, threadP);
      for (let x = lx0; x <= lx1; x += 10) {
        const y = 780 + Math.sin((x - lx0) * 0.014 - t * 1.5) * 16;
        if (x === lx0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = `600 28px ${SERIF}`;
      ctx.fillStyle = `rgba(245, 206, 114, ${threadP})`;
      ctx.textAlign = 'center';
      ctx.fillText('大乘佛教思想的深远回响', W * 0.5, 845);
      ctx.restore();
    }

    thinkers.forEach((tk, i) => {
      const appear = easeOutCubic(clamp((localP - tk.at) / 0.18));
      if (appear <= 0.01) return;
      const x = xStart + i * (cw + cgap);
      const y = 250 + (1 - appear) * 42;
      const cx = x + cw * 0.5;

      ctx.save();
      ctx.globalAlpha = appear;
      ctx.fillStyle = tk.col;
      ctx.strokeStyle = 'rgba(240, 184, 68, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 16); ctx.fill(); ctx.stroke();

      if (tk.key && loadedImages[tk.key]) {
        drawPortraitPhoto(loadedImages[tk.key], x + 6, y + 6, cw - 12, ch - 12, 12, lerp(1.03, 1.09, localP));
      } else {
        // Postmodern deconstruction geometric prism art
        ctx.strokeStyle = 'rgba(245, 206, 114, 0.65)';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) {
          ctx.save();
          ctx.translate(cx, y + 200);
          ctx.rotate(t * 0.25 + k * 0.45);
          ctx.strokeRect(-58 + k * 8, -58 + k * 8, 116 - k * 16, 116 - k * 16);
          ctx.restore();
        }
      }

      ctx.textAlign = 'center';
      ctx.font = `600 36px ${SERIF}`;
      ctx.fillStyle = '#f8efd9';
      ctx.fillText(tk.name, cx, y + ch - 62);
      ctx.font = `400 20px ${SANS}`;
      ctx.fillStyle = '#f0c464';
      ctx.fillText(tk.sub, cx, y + ch - 24);
      ctx.restore();
    });
  } else {
    // Scene 4: Glowing Himalayan contours + golden light-particle arc (India -> China) + portraits of Shakyamuni vs Confucius & Laozi
    ctx.save();
    const peaks = [
      { col: '#1e1a16', stroke: 'rgba(229,178,76,0.22)', pts: [[0,760],[260,570],[510,670],[860,460],[1180,600],[1520,490],[1920,680],[1920,1080],[0,1080]] },
      { col: '#141210', stroke: 'rgba(229,178,76,0.14)', pts: [[0,830],[360,650],[720,730],[1080,580],[1460,660],[1920,750],[1920,1080],[0,1080]] },
    ];
    peaks.forEach(pk => {
      ctx.fillStyle = pk.col;
      ctx.beginPath();
      pk.pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pk.stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pk.pts.slice(0, 7).forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
      ctx.stroke();
    });

    // Golden transmission arc
    const arcP = easeInOutCubic(clamp(p4 * 1.25));
    const p0 = { x: 350, y: 580 }, pc = { x: 960, y: 185 }, p2 = { x: 1570, y: 560 };
    ctx.strokeStyle = 'rgba(243, 196, 88, 0.95)';
    ctx.shadowColor = 'rgba(243, 196, 88, 0.85)';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    const steps = 64;
    for (let i = 0; i <= Math.floor(steps * arcP); i++) {
      const u = i / steps;
      const x = (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * pc.x + u * u * p2.x;
      const y = (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * pc.y + u * u * p2.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Portraits at both ends: Shakyamuni (left) vs Confucius & Laozi (right)
    drawAvatarMedallion(loadedImages.shakyamuni, p0.x, p0.y - 30, 82, '释迦牟尼', '古印度 · 2500年前', '#f0b63e', smoothstep(0.0, 0.18, p4), 1, true);
    drawAvatarMedallion(loadedImages.confucius, p2.x - 105, p2.y - 30, 76, '孔子', '中土儒家', '#9fb38d', smoothstep(0.18, 0.36, p4), 0, true);
    drawAvatarMedallion(loadedImages.laozi, p2.x + 105, p2.y - 30, 76, '老子', '中土道家', '#52b8ac', smoothstep(0.24, 0.42, p4), 0, true);

    ctx.textAlign = 'center';
    ctx.font = `600 44px ${SERIF}`;
    ctx.fillStyle = `rgba(247, 212, 126, ${smoothstep(0.12, 0.38, p4)})`;
    ctx.fillText('若一模一样，何必翻山越岭、译经千年？', W * 0.5, 195);
    ctx.restore();
  }

  drawTopBar('02 · 文明坐标', true);
}

// Scene 5-6: Rich antique kraft scroll calligraphy + 3 Master Translators' portraits & seals -> "此无，故不译"
function renderKraftCalligraphy(t, s5, s6) {
  // Deep dark vignette around a glowing warm parchment scroll
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.48, 180, W * 0.5, H * 0.5, W * 0.78);
  bg.addColorStop(0, '#ead4ac');
  bg.addColorStop(0.58, '#d4b686');
  bg.addColorStop(0.88, '#9b7b50');
  bg.addColorStop(1, '#3a2c1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grainPattern;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(92, 62, 30, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(130, 125); ctx.lineTo(W - 130, 125);
  ctx.moveTo(130, 880); ctx.lineTo(W - 130, 880);
  ctx.stroke();

  const inS6 = t >= s6.start;
  const p5 = clamp((t - s5.start) / Math.max(0.1, s5.duration));
  const p6 = inS6 ? clamp((t - s6.start) / Math.max(0.1, s6.duration)) : 0;

  if (!inS6) {
    const titleChars = ['金', '刚', '般', '若', '波', '罗', '蜜', '经'];
    const highlightP = smoothstep(0.22, 0.40, p5);
    const colX = lerp(W * 0.5, W * 0.28, highlightP);

    ctx.strokeStyle = 'rgba(120, 78, 38, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(colX - 60, 150); ctx.lineTo(colX - 60, 855);
    ctx.moveTo(colX + 60, 150); ctx.lineTo(colX + 60, 855);
    ctx.stroke();

    titleChars.forEach((ch, i) => {
      const reveal = easeOutCubic(clamp((p5 - i * 0.03) / 0.12));
      const isParami = i >= 4 && i <= 6;
      const y = 228 + i * 80;
      ctx.save();
      ctx.globalAlpha = reveal;
      if (isParami && highlightP > 0.05) {
        ctx.fillStyle = `rgba(176, 46, 28, ${0.16 * highlightP})`;
        ctx.beginPath(); ctx.roundRect(colX - 52, y - 56, 104, 74, 8); ctx.fill();
      }
      ctx.font = `700 ${isParami ? Math.round(lerp(62, 72, highlightP)) : 62}px ${CALLIG}`;
      ctx.fillStyle = isParami
        ? `rgb(${Math.round(lerp(34, 168, highlightP))}, ${Math.round(lerp(28, 34, highlightP))}, ${Math.round(lerp(22, 24, highlightP))})`
        : '#221b14';
      ctx.textAlign = 'center';
      ctx.fillText(ch, colX, y);
      ctx.restore();
    });

    // Right side: Sanskrit pāramī + 3 Master Translator portraits (鸠摩罗什、玄奘、义净)
    if (highlightP > 0.02) {
      ctx.save();
      ctx.globalAlpha = highlightP;
      const rx = W * 0.64;
      ctx.textAlign = 'center';
      ctx.font = `italic 600 98px ${SERIF}`;
      ctx.fillStyle = '#9c281c';
      ctx.fillText('pāramī', rx, 310);

      ctx.font = `500 28px ${SANS}`;
      ctx.fillStyle = 'rgba(42, 31, 20, 0.82)';
      ctx.fillText('梵文音译 · 中国顶级译师全都不译成中文词', rx, 372);

      const masters = [
        { key: 'kumarajiva', name: '鸠摩罗什', sub: '后秦译师', at: 0.50 },
        { key: 'xuanzang',   name: '玄奘',     sub: '大唐三藏', at: 0.58 },
        { key: 'yijing',     name: '义净',     sub: '大唐译师', at: 0.66 },
      ];
      masters.forEach((m, idx) => {
        const pop = clamp((p5 - m.at) / 0.14);
        const mx = rx - 250 + idx * 250;
        const my = 560;
        drawAvatarMedallion(loadedImages[m.key], mx, my, 84, m.name, m.sub, '#a63224', pop, pop > 0.5 ? 0.5 : 0, false);
        // Small red seal stamp beside each master
        if (pop > 0.6) {
          ctx.save();
          ctx.globalAlpha = (pop - 0.6) * 2.5;
          ctx.fillStyle = '#a62c20';
          ctx.beginPath(); ctx.roundRect(mx + 60, my - 72, 34, 34, 4); ctx.fill();
          ctx.fillStyle = '#f2dec0';
          ctx.font = `700 20px ${SERIF}`;
          ctx.textAlign = 'center';
          ctx.fillText('译', mx + 77, my - 48);
          ctx.restore();
        }
      });
      ctx.restore();
    }
  } else {
    // Scene 6: "此无，故不译" + Xuanzang portrait seal + 4 Chinese classics
    const reveal = easeOutCubic(clamp(p6 * 2.0));
    const mainX = W * 0.64;
    const chars = ['此', '无', '，', '故', '不', '译'];

    ctx.save();
    ctx.strokeStyle = 'rgba(120, 78, 38, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mainX - 78, 165); ctx.lineTo(mainX - 78, 845);
    ctx.moveTo(mainX + 78, 165); ctx.lineTo(mainX + 78, 845);
    ctx.stroke();

    chars.forEach((ch, i) => {
      const cp = easeOutCubic(clamp((p6 - i * 0.04) / 0.16));
      ctx.save();
      ctx.globalAlpha = cp;
      ctx.font = `700 88px ${CALLIG}`;
      ctx.fillStyle = (i <= 1) ? '#9c281c' : '#221a13';
      ctx.textAlign = 'center';
      ctx.fillText(ch, mainX, 260 + i * 98);
      ctx.restore();
    });

    // Attribution + Xuanzang portrait medallion
    const attrX = mainX - 155;
    drawAvatarMedallion(loadedImages.xuanzang, attrX, 290, 58, '', '', '#a62c20', reveal, 0, false);
    const attrChars = ['玄', '奘', '五', '不', '译'];
    ctx.globalAlpha = reveal;
    ctx.font = `600 32px ${CALLIG}`;
    ctx.fillStyle = 'rgba(42, 31, 20, 0.85)';
    ctx.textAlign = 'center';
    attrChars.forEach((ch, i) => ctx.fillText(ch, attrX, 425 + i * 44));

    ctx.fillStyle = '#a62c20';
    ctx.beginPath(); ctx.roundRect(attrX - 24, 655, 48, 48, 4); ctx.fill();
    ctx.fillStyle = '#f0dcba';
    ctx.font = `700 28px ${SERIF}`;
    ctx.fillText('译', attrX, 689);

    // Left: 4 Chinese classics
    const classics = ['《论语》', '《道德经》', '《庄子》', '《韩非子》'];
    classics.forEach((book, idx) => {
      const itemP = easeOutCubic(clamp((p6 - 0.42 - idx * 0.06) / 0.16));
      if (itemP <= 0) return;
      const bx = 435;
      const by = 275 + idx * 124;
      ctx.save();
      ctx.globalAlpha = itemP;
      ctx.fillStyle = 'rgba(38, 28, 18, 0.09)';
      ctx.strokeStyle = 'rgba(62, 44, 24, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(bx - 180, by - 44, 360, 78, 12); ctx.fill(); ctx.stroke();
      ctx.font = `600 36px ${SERIF}`;
      ctx.fillStyle = '#231b13';
      ctx.textAlign = 'left';
      ctx.fillText(book, bx - 146, by + 9);
      ctx.font = `600 25px ${SANS}`;
      ctx.fillStyle = '#9c281c';
      ctx.textAlign = 'right';
      ctx.fillText('≠ 波罗蜜', bx + 148, by + 7);
      ctx.restore();
    });
    ctx.restore();
  }

  drawTopBar('03 · 经名拆解', false);
}

// Scene 7: Three luminous 3D-like prisms + 5 sage comparison ring at finale
function renderFinale(t, s7) {
  const p7 = clamp((t - s7.start) / Math.max(0.1, s7.duration));
  const bg = ctx.createRadialGradient(W * 0.56, H * 0.44, 70, W * 0.5, H * 0.5, W * 0.8);
  bg.addColorStop(0, '#221d16');
  bg.addColorStop(0.55, '#12100d');
  bg.addColorStop(1, '#080709');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  drawDust(t, 1.0);

  const inQuestion = p7 > 0.50;
  const qP = smoothstep(0.50, 0.64, p7);

  // Top thesis
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `600 44px ${SERIF}`;
  ctx.fillStyle = '#f7ebd4';
  ctx.fillText(
    inQuestion ? '释迦牟尼究竟讲了一个什么独一无二的道理？' : '文化的真正价值，在于它和别人有多不同',
    W * 0.5, 185
  );
  ctx.restore();

  if (!inQuestion || qP < 0.98) {
    ctx.save();
    ctx.globalAlpha = 1 - qP;
    const prisms = [
      { x: 480,  rgb: '56, 184, 170', stroke: '#5bd4c6', label: '道 · 自然无为' },
      { x: 960,  rgb: '148, 168, 198', stroke: '#a8bbd6', label: '儒 · 仁义礼智' },
      { x: 1440, rgb: '240, 182, 62',  stroke: '#f7d276', label: '佛 · 波罗蜜' },
    ];
    prisms.forEach((pr, idx) => {
      const isGold = idx === 2;
      drawBeam(pr.x, 90, pr.x, 790, 56, 220, pr.rgb, isGold ? 0.88 : 0.45);
      const cy = 500;
      const rot = Math.sin(t * 0.8 + idx) * 18;
      ctx.save();
      ctx.fillStyle = isGold ? 'rgba(240, 182, 62, 0.18)' : 'rgba(255, 255, 255, 0.05)';
      ctx.strokeStyle = pr.stroke;
      ctx.lineWidth = isGold ? 3.8 : 1.8;
      if (isGold) {
        ctx.shadowColor = 'rgba(247, 210, 118, 0.85)';
        ctx.shadowBlur = 28;
      }
      ctx.beginPath();
      ctx.moveTo(pr.x, cy - 165);
      ctx.lineTo(pr.x + 128 + rot * 0.3, cy + 68);
      ctx.lineTo(pr.x, cy + 142);
      ctx.lineTo(pr.x - 128 + rot * 0.3, cy + 68);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pr.x, cy - 165); ctx.lineTo(pr.x + rot * 0.5, cy + 142); ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.textAlign = 'center';
      ctx.font = `600 32px ${SERIF}`;
      ctx.fillStyle = isGold ? '#f7d276' : 'rgba(235, 228, 215, 0.78)';
      ctx.fillText(pr.label, pr.x, cy + 205);
      ctx.restore();
    });
    ctx.restore();
  }

  // Final suspense visual: Shakyamuni radiant center vs Confucius, Laozi, Socrates, Einstein
  if (qP > 0.02) {
    ctx.save();
    ctx.globalAlpha = qP;
    const cx = W * 0.5, cy = 515;

    // Radiant golden core behind Shakyamuni
    drawBeam(cx, 80, cx, 850, 80, 320, '240, 182, 62', 0.62 * qP);
    drawAvatarMedallion(loadedImages.shakyamuni, cx, cy, 128, '释迦牟尼', '《金刚般若波罗蜜经》', '#f7d276', qP, 1, true);

    const others = [
      { key: 'confucius', name: '孔子',     x: 340,  y: 440, at: 0.62 },
      { key: 'laozi',     name: '老子',     x: 560,  y: 625, at: 0.68 },
      { key: 'socrates',  name: '苏格拉底', x: 1360, y: 625, at: 0.74 },
      { key: 'einstein',  name: '爱因斯坦', x: 1580, y: 440, at: 0.80 },
    ];
    others.forEach(o => {
      const pop = clamp((p7 - o.at) / 0.12);
      drawAvatarMedallion(loadedImages[o.key], o.x, o.y, 72, o.name, '', 'rgba(218, 206, 186, 0.55)', pop, 0, true);
    });
    ctx.restore();
  }

  drawTopBar('04 · 差异落定', true);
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
  const res = await fetch('./timeline-v2.json');
  timeline = await res.json();
  const keys = [
    'socrates', 'confucius', 'jesus', 'shakyamuni',
    'laozi', 'einstein', 'jaspers',
    'schopenhauer', 'heidegger', 'wittgenstein',
    'kumarajiva', 'xuanzang', 'yijing',
  ];
  const results = await Promise.all([
    ...keys.map(k => loadImage(`./images/${k}.jpg`)),
    document.fonts.load('300 24px "Noto Sans SC"'),
    document.fonts.load('400 24px "Noto Sans SC"'),
    document.fonts.load('500 24px "Noto Sans SC"'),
    document.fonts.load('600 24px "Noto Sans SC"'),
  ]);
  keys.forEach((k, i) => { loadedImages[k] = results[i]; });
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
    } else if (t < s5.start) {
      renderCivilization(t, s3, s4);
    } else if (t < s7.start) {
      renderKraftCalligraphy(t, s5, s6);
    } else {
      renderFinale(t, s7);
    }
    const foot = ctx.createLinearGradient(0, H - 96, 0, H);
    foot.addColorStop(0, 'rgba(8, 8, 10, 0)');
    foot.addColorStop(1, 'rgba(8, 8, 10, 0.16)');
    ctx.fillStyle = foot;
    ctx.fillRect(0, H - 96, W, 96);
    ctx.restore();
  };

  window.READY = true;
}

init();
