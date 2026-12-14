// Hand-drawn power-up icons. Designed in a 32x32 box centred on (0,0), scaled to radius r.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawIcon(ctx, type, x, y, r, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  const k = r / 16;
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (type) {
    case 'freddo': {
      // plastic cup, iced coffee, foam, ice — no straw
      ctx.beginPath();
      ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(7.5, 14); ctx.lineTo(-7.5, 14); ctx.closePath();
      ctx.fillStyle = 'rgba(235,245,255,0.9)'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9, -4); ctx.lineTo(9, -4); ctx.lineTo(7.4, 13); ctx.lineTo(-7.4, 13); ctx.closePath();
      ctx.fillStyle = '#5a3216'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-9.6, -8); ctx.lineTo(9.6, -8); ctx.lineTo(9.1, -3); ctx.lineTo(-9.1, -3); ctx.closePath();
      ctx.fillStyle = '#e2c095'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(-6, 0, 5, 5); ctx.fillRect(1, 3, 5, 5); ctx.fillRect(-3, 7, 4, 4);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-11, -12); ctx.lineTo(11, -12); ctx.stroke();
      break;
    }
    case 'tsipouro': {
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-3, -16, 6, 4);
      ctx.fillStyle = 'rgba(205,228,240,0.9)'; ctx.fillRect(-2.5, -12, 5, 6);
      rr(ctx, -8, -7, 16, 22, 4); ctx.fillStyle = 'rgba(205,228,240,0.9)'; ctx.fill();
      ctx.fillStyle = '#b3261e'; ctx.fillRect(-8, 0, 16, 7);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ΤΣΙΠ', 0, 5.5);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-6, -5, 2, 16);
      break;
    }
    case 'ouzo': {
      ctx.fillStyle = '#1b3f8c'; ctx.fillRect(-7.5, -17, 5, 4);
      ctx.fillStyle = 'rgba(220,235,245,0.9)'; ctx.fillRect(-7, -13, 4, 7);
      rr(ctx, -11, -7, 12, 22, 3); ctx.fill();
      ctx.fillStyle = '#1e5bb8'; ctx.fillRect(-11, 0, 12, 7);
      ctx.fillStyle = '#fff'; ctx.fillRect(-9, 2, 8, 1.5);
      // cloudy glass
      ctx.beginPath(); ctx.moveTo(3, -1); ctx.lineTo(13, -1); ctx.lineTo(12, 15); ctx.lineTo(4, 15); ctx.closePath();
      ctx.fillStyle = 'rgba(230,240,250,0.5)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(3.4, 4); ctx.lineTo(12.6, 4); ctx.lineTo(12, 15); ctx.lineTo(4, 15); ctx.closePath();
      ctx.fillStyle = 'rgba(250,250,245,0.95)'; ctx.fill();
      break;
    }
    case 'melomakarono': {
      ctx.beginPath(); ctx.ellipse(0, 2, 14, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#6e3510'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(-2, -1, 10, 6, -0.2, 0, Math.PI * 2); ctx.fillStyle = '#9a4f18'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(-4, -3, 4, 1.8, -0.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,220,150,0.6)'; ctx.fill();
      ctx.fillStyle = '#d9a066';
      [[-6, 1], [2, -3], [6, 2], [-1, 4], [4, -6], [-8, -3], [8, -2]].forEach(([a, b]) => ctx.fillRect(a, b, 2.4, 2));
      break;
    }
    case 'kourabies': {
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.quadraticCurveTo(-13, -12, 0, -12); ctx.quadraticCurveTo(13, -12, 14, 8); ctx.closePath();
      ctx.fillStyle = '#fbf8f1'; ctx.fill();
      ctx.fillStyle = '#e8e1d2'; ctx.fillRect(-14, 7, 28, 3);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 10; i++) ctx.fillRect(Math.sin(i * 7 + time * 2) * 15, 10 + ((i * 5 + time * 10) % 7), 1.5, 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(-9, -3, 3, 2); ctx.fillRect(4, -6, 3, 2);
      break;
    }
    case 'flouri': {
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, 14);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#f5c542'); g.addColorStop(1, '#b8860b');
      circle(ctx, 0, 0, 14, g);
      ctx.strokeStyle = '#a0740a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#8a6200'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('€', 0, 1);
      break;
    }
    case 'rakomelo': {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 5, -9);
        ctx.quadraticCurveTo(i * 5 + 3, -12, i * 5, -15);
        ctx.quadraticCurveTo(i * 5 - 3, -18, i * 5, -20);
        ctx.stroke();
      }
      rr(ctx, -10, -7, 18, 20, 4); ctx.fillStyle = 'rgba(255,240,210,0.5)'; ctx.fill();
      rr(ctx, -9, -2, 16, 14, 3); ctx.fillStyle = '#e0951c'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(10, 3, 5, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(-7, 0, 2, 9);
      break;
    }
    case 'mrsclaus': {
      // lips
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-7, -11, 0, -4); ctx.quadraticCurveTo(7, -11, 14, 0); ctx.quadraticCurveTo(0, 3, -14, 0);
      ctx.fillStyle = '#e0245e'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.quadraticCurveTo(0, 15, 14, 0); ctx.quadraticCurveTo(0, 3, -14, 0);
      ctx.fillStyle = '#c2185b'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(4, 6, 4, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'mistletoe': {
      ctx.fillStyle = '#2e8b3a';
      ctx.save(); ctx.rotate(-0.6); ctx.beginPath(); ctx.ellipse(-7, -2, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(0.6); ctx.beginPath(); ctx.ellipse(7, -2, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#3fae4e';
      ctx.save(); ctx.rotate(-0.1); ctx.beginPath(); ctx.ellipse(0, -9, 4, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      circle(ctx, -3, 4, 3.4, '#e53935'); circle(ctx, 3, 4, 3.4, '#e53935'); circle(ctx, 0, 8.5, 3.4, '#e53935');
      circle(ctx, -4, 3, 1, '#ffcdd2'); circle(ctx, 2, 3, 1, '#ffcdd2');
      break;
    }
    case 'bonus': {
      ctx.save(); ctx.rotate(-0.15);
      rr(ctx, -15, -9, 30, 18, 2); ctx.fillStyle = '#3aa76d'; ctx.fill();
      ctx.strokeStyle = '#1f6b43'; ctx.lineWidth = 1.5; rr(ctx, -12.5, -6.5, 25, 13, 2); ctx.stroke();
      circle(ctx, 0, 0, 5.5, '#bfe8cf');
      ctx.fillStyle = '#1f6b43'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('€', 0, 0.5);
      ctx.restore();
      break;
    }
    case 'souvlaki': {
      ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(11, -6); ctx.lineTo(0, 16); ctx.closePath();
      ctx.fillStyle = '#e9c98d'; ctx.fill();
      ctx.fillStyle = '#d9b06c'; ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(0, 16); ctx.lineTo(-4, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.fillRect(-7, -15, 2.5, 10); ctx.fillRect(4, -16, 2.5, 11);
      ctx.beginPath(); ctx.ellipse(0, -8, 10, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#8b4513'; ctx.fill();
      circle(ctx, -5, -10, 2.4, '#e53935'); circle(ctx, 4, -11, 2.4, '#e53935');
      circle(ctx, 0, -12, 2, '#f5f5f5'); circle(ctx, 7, -8, 1.8, '#66bb6a');
      break;
    }
    case 'rudolph': {
      ctx.strokeStyle = '#d2b48c'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(-10, -16); ctx.moveTo(-8, -13); ctx.lineTo(-13, -12);
      ctx.moveTo(5, -8); ctx.lineTo(10, -16); ctx.moveTo(8, -13); ctx.lineTo(13, -12); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 10, 0, 0, Math.PI * 2); ctx.fillStyle = '#8b5a2b'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 6, 6, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#b07a45'; ctx.fill();
      circle(ctx, -3.5, -2, 2, '#fff'); circle(ctx, 3.5, -2, 2, '#fff');
      circle(ctx, -3.2, -1.6, 1, '#000'); circle(ctx, 3.8, -1.6, 1, '#000');
      const g = ctx.createRadialGradient(0, 8, 0, 0, 8, 9);
      g.addColorStop(0, 'rgba(255,60,60,0.9)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      circle(ctx, 0, 8, 9, g);
      circle(ctx, 0, 8, 4, '#ff2a2a'); circle(ctx, -1.3, 6.8, 1.2, '#ffb3b3');
      break;
    }
    case 'champagne': {
      ctx.save(); ctx.rotate(0.5);
      rr(ctx, -6, -4, 12, 20, 3); ctx.fillStyle = '#1f5a32'; ctx.fill();
      ctx.fillStyle = '#1f5a32'; ctx.fillRect(-3, -12, 6, 9);
      ctx.fillStyle = '#e8c547'; ctx.fillRect(-3.5, -15, 7, 7);
      ctx.fillStyle = '#f3efe0'; ctx.fillRect(-6, 3, 12, 6);
      ctx.restore();
      ctx.fillStyle = '#fff6c8';
      for (let i = 0; i < 6; i++) {
        const a = -2.4 + i * 0.25;
        const d = 12 + ((time * 30 + i * 5) % 8);
        circle(ctx, Math.cos(a) * d - 6, Math.sin(a) * d - 8, 1.4, '#fff6c8');
      }
      break;
    }
    case 'koulouri': {
      // Thessaloniki sesame ring
      ctx.beginPath(); ctx.arc(0, 1, 13, 0, Math.PI * 2); ctx.arc(0, 1, 5.5, 0, Math.PI * 2, true);
      ctx.fillStyle = '#c47a32'; ctx.fill('evenodd');
      ctx.beginPath(); ctx.arc(0, -1, 12, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff3d6';
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ctx.fillRect(Math.cos(a) * 9.3 - 0.8, 1 + Math.sin(a) * 9.3 - 0.5, 1.8, 1.1); }
      break;
    }
    case 'vegglaiko': {
      // sparkler
      ctx.strokeStyle = '#9e9e9e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, 13); ctx.lineTo(4, -4); ctx.stroke();
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, 16); ctx.lineTo(-7, 10); ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + time * 3;
        const d = 7 + ((time * 40 + i * 3) % 6);
        ctx.strokeStyle = i % 2 ? '#ffd54f' : '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(5, -5); ctx.lineTo(5 + Math.cos(a) * d, -5 + Math.sin(a) * d); ctx.stroke();
      }
      circle(ctx, 5, -5, 2.8, '#fffbe0');
      break;
    }
    case 'sano': {
      // hay bale for the reindeer
      rr(ctx, -13, -9, 26, 20, 4); ctx.fillStyle = '#e3b448'; ctx.fill();
      ctx.strokeStyle = '#b9862a'; ctx.lineWidth = 1.2;
      for (let i = -9; i <= 9; i += 4) { ctx.beginPath(); ctx.moveTo(i, -8); ctx.lineTo(i + 2, 10); ctx.stroke(); }
      ctx.strokeStyle = '#c62828'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -2); ctx.lineTo(13, -2); ctx.moveTo(-13, 5); ctx.lineTo(13, 5); ctx.stroke();
      ctx.strokeStyle = '#f2d27a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-6, -9); ctx.lineTo(-9, -15); ctx.moveTo(1, -9); ctx.lineTo(2, -15); ctx.moveTo(7, -9); ctx.lineTo(11, -14); ctx.stroke();
      break;
    }
    case 'meli': {
      // Cretan honey jar
      rr(ctx, -10, -6, 20, 20, 5); ctx.fillStyle = '#f2a20c'; ctx.fill();
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(-6, -2, 4, 12);
      ctx.fillStyle = '#8d5a2b'; ctx.fillRect(-11, -12, 22, 6);
      ctx.fillStyle = '#fff'; ctx.fillRect(-7, 2, 14, 7);
      ctx.fillStyle = '#8d5a2b'; ctx.font = 'bold 5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ΜΕΛΙ', 0, 7.5);
      ctx.beginPath(); ctx.moveTo(6, -6); ctx.quadraticCurveTo(9, 0, 7, 4); ctx.lineTo(9, 4); ctx.quadraticCurveTo(11, 0, 8, -6); ctx.fillStyle = '#f2a20c'; ctx.fill();
      break;
    }
    case 'pethera': {
      circle(ctx, 0, -9, 6, '#bdbdbd');
      circle(ctx, 0, 1, 11, '#bdbdbd');
      circle(ctx, 0, 3, 9, '#f1c27d');
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(-3.5, 2, 2.6, 0, Math.PI * 2); ctx.arc(3.5, 2, 2.6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, 2); ctx.lineTo(1, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-1.5, -0.5); ctx.moveTo(6, -2); ctx.lineTo(1.5, -0.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 10, 3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      break;
    }
    case 'logariasmos': {
      ctx.save(); ctx.rotate(0.12);
      rr(ctx, -10, -14, 20, 28, 2); ctx.fillStyle = '#fafafa'; ctx.fill();
      ctx.fillStyle = '#bdbdbd';
      for (let i = 0; i < 3; i++) ctx.fillRect(-7, -10 + i * 4, 14, 1.5);
      ctx.beginPath();
      ctx.moveTo(2, -2); ctx.lineTo(-5, 6); ctx.lineTo(0, 6); ctx.lineTo(-3, 13); ctx.lineTo(6, 3); ctx.lineTo(1, 3); ctx.closePath();
      ctx.fillStyle = '#f7c600'; ctx.fill();
      ctx.fillStyle = '#d32f2f'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('€€€', 0, -1);
      ctx.restore();
      break;
    }
    default:
      circle(ctx, 0, 0, 12, '#fff');
  }
  ctx.restore();
}

export function drawHeart(ctx, x, y, s, color = '#ff3b5c') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -1, -8, -8, -4, -8);
  ctx.bezierCurveTo(-1.5, -8, 0, -6, 0, -4.5);
  ctx.bezierCurveTo(0, -6, 1.5, -8, 4, -8);
  ctx.bezierCurveTo(8, -8, 8, -1, 0, 5);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function drawGift(ctx, x, y, s, color = '#e53935', ribbon = '#ffd54f') {
  const h = s / 2;
  ctx.fillStyle = color;
  ctx.fillRect(x - h, y - h + 2, s, s - 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x - h, y - h + 2, s, 3);
  ctx.fillStyle = ribbon;
  ctx.fillRect(x - 1.5, y - h + 2, 3, s - 2);
  ctx.fillRect(x - h, y - 1, s, 3);
  ctx.beginPath();
  ctx.ellipse(x - 3, y - h, 3.2, 2.2, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + 3, y - h, 3.2, 2.2, 0.5, 0, Math.PI * 2);
  ctx.fill();
}
