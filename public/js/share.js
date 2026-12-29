// Share card: a 1080×1350 image with the score, OneCode branding and a QR code
// that leads to the game. Drawn on a canvas so it can be shared as a picture.
import { t, fmt } from './i18n.js';

export const GAME_URL = 'https://santanight.onecode.win';
const W = 1080;
const H = 1350;

const images = {};
function img(src) {
  if (!images[src]) {
    images[src] = new Promise((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = src;
    });
  }
  return images[src];
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function spaced(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px';
}

/**
 * opts: { score?, level?, season?, name?, ny? }  — no score means an invitation card.
 * opts.gold: the Legend of the Shift card ({ gold: true, name?, best?, wave? }).
 */
export async function renderCard(canvas, opts = {}) {
  const [logo, qr] = await Promise.all([img('/brand/onecode-logo.svg'), img('/brand/qr-santanight.svg')]);
  try {
    await Promise.all([document.fonts.load('800 100px Manrope'), document.fonts.load('700 40px Manrope')]);
  } catch {}
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const F = (w, s) => `${w} ${s}px Manrope, system-ui, sans-serif`;
  const hasScore = typeof opts.score === 'number';

  // Night sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, opts.gold ? '#0b0a1c' : '#19162e');
  sky.addColorStop(0.6, opts.gold ? '#1d2259' : opts.ny ? '#2b1846' : '#24204f');
  sky.addColorStop(1, opts.gold ? '#4a1236' : '#3a1f4d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars & snow (fixed pattern so every card looks the same)
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 140; i++) {
    const x = rnd() * W, y = rnd() * H * 0.9, r = 0.8 + rnd() * 2.6;
    ctx.globalAlpha = 0.25 + rnd() * 0.6;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon
  ctx.fillStyle = '#fff8dc';
  ctx.shadowColor = 'rgba(255,248,220,0.6)';
  ctx.shadowBlur = 60;
  ctx.beginPath();
  ctx.arc(960, 105, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Fireworks for New Year
  if (opts.ny) {
    const burst = (cx, cy, c) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      for (let a = 0; a < 12; a++) {
        const an = (a / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(an) * 26, cy + Math.sin(an) * 26);
        ctx.lineTo(cx + Math.cos(an) * 62, cy + Math.sin(an) * 62);
        ctx.stroke();
      }
    };
    burst(150, 200, '#ffd54f');
    burst(980, 420, '#ff6ba4');
  }

  // Rooftops along the bottom
  ctx.fillStyle = '#120f24';
  const roofs = [[0, 1268, 230], [210, 1250, 200], [400, 1280, 260], [650, 1256, 190], [830, 1272, 250]];
  for (const [x, y, w] of roofs) {
    ctx.fillRect(x, y, w, H - y);
    ctx.fillStyle = '#f4f8ff';
    ctx.fillRect(x, y - 8, w, 12);
    ctx.fillStyle = '#120f24';
  }
  ctx.fillRect(300, 1206, 46, 50);
  ctx.fillRect(720, 1214, 46, 50);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // OneCode presents
  if (logo) {
    const lw = 300, lh = lw * (logo.naturalHeight / logo.naturalWidth || 27.1 / 153.9);
    ctx.drawImage(logo, W / 2 - lw / 2, 70, lw, lh);
  }
  ctx.fillStyle = '#a9b2d6';
  ctx.font = F(600, 30);
  spaced(ctx, 4);
  ctx.fillText(t('presents').toUpperCase(), W / 2, 170);

  // Title
  spaced(ctx, -2);
  ctx.font = F(800, 124);
  const tg = ctx.createLinearGradient(0, 200, 0, 320);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.55, '#ffe9a8');
  tg.addColorStop(1, '#ffb300');
  ctx.fillStyle = '#b71c1c';
  ctx.fillText('Santa Claws', W / 2, 318);
  ctx.fillStyle = tg;
  ctx.fillText('Santa Claws', W / 2, 310);

  spaced(ctx, 10);
  ctx.font = F(800, 40);
  const sub = t('subtitle').toUpperCase();
  const sw = ctx.measureText(sub).width;
  ctx.fillStyle = '#cc3675';
  rrect(ctx, W / 2 - sw / 2 - 26, 352, sw + 52, 18, 9);
  ctx.fill();
  ctx.fillStyle = opts.ny ? '#ffd54f' : '#ffffff';
  ctx.fillText(sub, W / 2 + 5, 365);
  spaced(ctx, 0);

  // Middle: legend, score or invitation
  if (opts.gold) {
    const gold = ctx.createLinearGradient(0, 440, 0, 560);
    gold.addColorStop(0, '#fff6c8');
    gold.addColorStop(0.5, '#ffd54f');
    gold.addColorStop(1, '#c99a00');
    ctx.font = F(800, 96);
    ctx.fillText('😎🎅🏆', W / 2, 500);
    let size = 84;
    spaced(ctx, 4);
    ctx.font = F(800, size);
    while (ctx.measureText(t('cardLegend')).width > W - 120 && size > 50) ctx.font = F(800, (size -= 4));
    ctx.fillStyle = '#7a5a00';
    ctx.fillText(t('cardLegend'), W / 2, 612);
    ctx.fillStyle = gold;
    ctx.shadowColor = 'rgba(255,213,79,0.5)';
    ctx.shadowBlur = 36;
    ctx.fillText(t('cardLegend'), W / 2, 606);
    ctx.shadowBlur = 0;
    spaced(ctx, 0);
    ctx.fillStyle = '#ffffff';
    ctx.font = F(700, 40);
    ctx.fillText(t('cardLegendSub'), W / 2, 670);
    if (opts.name) {
      ctx.fillStyle = '#ff6ba4';
      ctx.font = F(800, 54);
      ctx.fillText(opts.name, W / 2, 742);
    }
    const lines = [];
    if (opts.best) lines.push(`${t('cardLegendBest')}: ${fmt(opts.best)}`);
    if (opts.wave) lines.push(t('cardLegendNight', { n: opts.wave }));
    if (lines.length) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = F(700, 34);
      ctx.fillText(lines.join(' · '), W / 2, opts.name ? 800 : 760);
    }
  } else if (hasScore) {
    ctx.fillStyle = '#ff6ba4';
    ctx.font = F(800, 38);
    spaced(ctx, 6);
    ctx.fillText((opts.name ? `${opts.name} · ` : '') + t('cardScored'), W / 2, 470);
    spaced(ctx, 0);
    let size = 190;
    const scoreText = fmt(opts.score);
    ctx.font = F(800, size);
    while (ctx.measureText(scoreText).width > W - 120 && size > 90) ctx.font = F(800, (size -= 10));
    ctx.fillStyle = '#ffd54f';
    ctx.shadowColor = 'rgba(255,213,79,0.45)';
    ctx.shadowBlur = 40;
    ctx.fillText(scoreText, W / 2, 470 + size * 0.86);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = F(700, 38);
    const meta = [t('cardPoints'), opts.level ? `${t('level')} ${opts.level}` : '', opts.season || ''].filter(Boolean).join(' · ');
    ctx.fillText(meta, W / 2, 740);
    ctx.fillStyle = '#fab4d4';
    ctx.font = F(800, 44);
    ctx.fillText(t('cardBeat'), W / 2, 806);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = F(800, 66);
    ctx.fillText(t('cardInvite'), W / 2, 560);
    ctx.fillStyle = '#fab4d4';
    ctx.font = F(700, 38);
    ctx.fillText(t('cardInviteSub'), W / 2, 630);
    ctx.font = F(800, 90);
    ctx.fillText(opts.ny ? '🥂 🎆 🎅' : '🎅 🎁 🛷', W / 2, 770);
  }

  // QR code
  const qs = 300, qx = W / 2 - qs / 2, qy = 856;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 30;
  rrect(ctx, qx - 18, qy - 18, qs + 36, qs + 36, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (qr) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, qx, qy, qs, qs);
    ctx.imageSmoothingEnabled = true;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = F(800, 36);
  ctx.fillText(`${t('cardScan')} · santanight.onecode.win`, W / 2, 1212);
  const footer = t('footer') + ' · onecode.gr';
  const drawFooter = (y) => {
    ctx.fillStyle = '#a9b2d6';
    ctx.font = F(600, 28);
    ctx.fillText(footer, W / 2, y);
  };
  if (!opts.gold) drawFooter(1318);

  if (opts.gold) {
    const fr = ctx.createLinearGradient(0, 0, W, H);
    fr.addColorStop(0, '#fff3b0');
    fr.addColorStop(0.35, '#d4a017');
    fr.addColorStop(0.65, '#ffe27a');
    fr.addColorStop(1, '#a87b00');
    ctx.strokeStyle = fr;
    ctx.lineWidth = 14;
    rrect(ctx, 22, 22, W - 44, H - 44, 36);
    ctx.stroke();
    ctx.lineWidth = 3;
    rrect(ctx, 42, 42, W - 84, H - 84, 26);
    ctx.stroke();
    // The footer sits in a gap of the inner frame line (same colour as the rooftops behind it)
    ctx.font = F(600, 28);
    const fw = ctx.measureText(footer).width;
    ctx.fillStyle = '#120f24';
    ctx.fillRect(W / 2 - fw / 2 - 22, 1290, fw + 44, 30);
    drawFooter(1312);
  }
  return canvas;
}

export function cardBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
