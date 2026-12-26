import { APP_NAME_EN, APP_NAME_ZH, APP_VERSION, MOOD_META, Note } from '../types/memo';

const PAPER_POSTER_BG: Record<Note['paperTone'], { card: string; grid: string; fold: string; foldShadow: string }> = {
  cream: { card: '#FFFDF8', grid: 'rgba(196, 166, 142, 0.22)', fold: '#F0E3D5', foldShadow: 'rgba(92, 65, 48, 0.14)' },
  butter: { card: '#FEF7DF', grid: 'rgba(196, 162, 102, 0.22)', fold: '#EFE1B2', foldShadow: 'rgba(92, 65, 48, 0.14)' },
  sakura: { card: '#FDEEEB', grid: 'rgba(208, 146, 152, 0.22)', fold: '#F1D4D2', foldShadow: 'rgba(92, 65, 48, 0.14)' },
  sage: { card: '#EFF6EE', grid: 'rgba(130, 168, 134, 0.22)', fold: '#D7E7D6', foldShadow: 'rgba(65, 86, 68, 0.14)' },
  mist: { card: '#EFF4FA', grid: 'rgba(130, 162, 194, 0.22)', fold: '#D7E3F0', foldShadow: 'rgba(58, 76, 98, 0.14)' },
};

function wrapChineseLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    const clean = para
      .replace(/^#{1,3}\s+/, '')
      .replace(/^>\s+/, '「')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`(.*?)`/g, '$1');

    const finalPara = para.startsWith('>') ? `${clean}」` : clean;
    let line = '';
    for (const ch of finalPara) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        out.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderStationeryPoster(
  note: Note,
  notebookName?: string
): Promise<string> {
  const width = 960;
  const paddingX = 76;
  const cardX = 64;
  const cardW = width - cardX * 2;
  const innerPad = 56;
  const contentMaxW = cardW - innerPad * 2;

  // First pass: measure height cleanly
  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d')!;
  const titleFont = '700 36px "Songti SC", "Noto Serif SC", Georgia, serif';
  const bodyFont = '400 24px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  const checkFont = '500 22px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';

  pctx.font = titleFont;
  const titleLines = wrapChineseLines(pctx, note.title || '无标题备忘', contentMaxW - 60).slice(0, 3);

  pctx.font = bodyFont;
  const bodyLines = note.content.trim()
    ? wrapChineseLines(pctx, note.content.trim(), contentMaxW).slice(0, 26)
    : [];

  const checklistSlice = note.checklist.slice(0, 12);

  const titleH = titleLines.length * 50;
  const bodyH = bodyLines.length > 0 ? bodyLines.length * 38 + 26 : 0;
  const checkH = checklistSlice.length > 0 ? checklistSlice.length * 42 + 44 : 0;
  const tagsH = note.tags.length > 0 ? 52 : 0;

  const cardH = Math.max(660, 175 + titleH + bodyH + checkH + tagsH + 115);
  const height = cardH + 190;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Warm apricot-blush studio backdrop echoing app.jpg
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FFF9F2');
  bgGrad.addColorStop(0.55, '#FCEEE4');
  bgGrad.addColorStop(1, '#F9DFD4');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft decorative ambient orbs
  const orb1 = ctx.createRadialGradient(130, 120, 10, 130, 120, 280);
  orb1.addColorStop(0, 'rgba(255, 224, 172, 0.35)');
  orb1.addColorStop(1, 'rgba(255, 224, 172, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(width - 120, height - 150, 10, width - 120, height - 150, 320);
  orb2.addColorStop(0, 'rgba(235, 168, 178, 0.28)');
  orb2.addColorStop(1, 'rgba(235, 168, 178, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Tactile stationery sheet card
  const cardY = 82;
  const palette = PAPER_POSTER_BG[note.paperTone];

  ctx.save();
  ctx.shadowColor = 'rgba(78, 52, 38, 0.14)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 20;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.restore();

  // Clip inside card for paper pattern & folded corner
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();

  // Paper pattern
  ctx.strokeStyle = palette.grid;
  ctx.fillStyle = palette.grid;
  ctx.lineWidth = 1;

  if (note.paperPattern === 'grid') {
    const step = 34;
    ctx.beginPath();
    for (let x = cardX; x < cardX + cardW; x += step) {
      ctx.moveTo(x, cardY);
      ctx.lineTo(x, cardY + cardH);
    }
    for (let y = cardY; y < cardY + cardH; y += step) {
      ctx.moveTo(cardX, y);
      ctx.lineTo(cardX + cardW, y);
    }
    ctx.stroke();
  } else if (note.paperPattern === 'dot') {
    const step = 32;
    for (let x = cardX + 24; x < cardX + cardW - 12; x += step) {
      for (let y = cardY + 24; y < cardY + cardH - 12; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (note.paperPattern === 'ruled') {
    const step = 38;
    ctx.beginPath();
    for (let y = cardY + 110; y < cardY + cardH - 60; y += step) {
      ctx.moveTo(cardX + innerPad, y);
      ctx.lineTo(cardX + cardW - innerPad, y);
    }
    ctx.stroke();
  }

  // Folded ear bookmark corner if folded
  if (note.folded) {
    const foldSize = 62;
    const fx = cardX + cardW - foldSize;
    const fy = cardY;
    ctx.fillStyle = '#F7E7DC';
    ctx.fillRect(fx, fy, foldSize, foldSize);

    ctx.save();
    ctx.shadowColor = palette.foldShadow;
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = -4;
    ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy + foldSize);
    ctx.lineTo(fx + foldSize, fy + foldSize);
    ctx.closePath();
    ctx.fillStyle = palette.fold;
    ctx.fill();
    ctx.restore();
  }

  // Subtle coil ring dots at top
  const ringCount = 7;
  const ringGap = (cardW - 180) / (ringCount - 1);
  for (let i = 0; i < ringCount; i++) {
    const rx = cardX + 90 + i * ringGap;
    const ry = cardY + 24;
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(138, 108, 92, 0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(rx - 3.5, cardY - 12, 7, 36, 3.5);
    ctx.fillStyle = '#B89E8E';
    ctx.fill();
  }

  // Date & Notebook header strip
  let cursorY = cardY + 86;
  const dateStr = new Date(note.updatedAt).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  });
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = '#8B6F60';
  const moodLabel = note.mood ? ` · ${MOOD_META[note.mood].label}` : '';
  const nbPart = notebookName ? `${notebookName} · ` : '';
  ctx.fillText(`${nbPart}${dateStr}${moodLabel}`, cardX + innerPad, cursorY);

  // Title
  cursorY += 54;
  ctx.font = titleFont;
  ctx.fillStyle = '#3A2B24';
  for (const tl of titleLines) {
    ctx.fillText(tl, cardX + innerPad, cursorY);
    cursorY += 50;
  }

  // Hairline divider
  cursorY += 4;
  ctx.strokeStyle = 'rgba(138, 108, 92, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + innerPad, cursorY);
  ctx.lineTo(cardX + cardW - innerPad, cursorY);
  ctx.stroke();
  cursorY += 42;

  // Body lines
  if (bodyLines.length > 0) {
    ctx.font = bodyFont;
    ctx.fillStyle = '#4B3A32';
    for (const bl of bodyLines) {
      if (bl) {
        ctx.fillText(bl, cardX + innerPad, cursorY);
      }
      cursorY += 38;
    }
    cursorY += 14;
  }

  // Checklist section
  if (checklistSlice.length > 0) {
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillStyle = '#8B6F60';
    ctx.fillText('待办清单', cardX + innerPad, cursorY);
    cursorY += 34;

    ctx.font = checkFont;
    for (const item of checklistSlice) {
      const boxX = cardX + innerPad;
      const boxY = cursorY - 19;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, 22, 22, 6);
      if (item.done) {
        ctx.fillStyle = '#C84B6E';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(boxX + 5, boxY + 11);
        ctx.lineTo(boxX + 9.5, boxY + 15.5);
        ctx.lineTo(boxX + 17, boxY + 6.5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#A88E7F';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = item.done ? '#998276' : '#3A2B24';
      const itemText = item.text.length > 32 ? `${item.text.slice(0, 32)}…` : item.text;
      ctx.fillText(itemText, boxX + 34, cursorY);
      if (item.done) {
        const tw = ctx.measureText(itemText).width;
        ctx.strokeStyle = 'rgba(153, 130, 118, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(boxX + 34, cursorY - 7);
        ctx.lineTo(boxX + 34 + tw, cursorY - 7);
        ctx.stroke();
      }
      cursorY += 42;
    }
  }

  // Tags
  if (note.tags.length > 0) {
    cursorY += 14;
    let tx = cardX + innerPad;
    ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    for (const tag of note.tags.slice(0, 5)) {
      const label = `#${tag}`;
      const tw = ctx.measureText(label).width;
      const pw = tw + 24;
      if (tx + pw > cardX + cardW - innerPad) break;
      ctx.beginPath();
      ctx.roundRect(tx, cursorY - 22, pw, 32, 16);
      ctx.fillStyle = 'rgba(200, 75, 110, 0.1)';
      ctx.fill();
      ctx.fillStyle = '#A83B5A';
      ctx.fillText(label, tx + 12, cursorY);
      tx += pw + 10;
    }
  }

  ctx.restore();

  // Crisp subtle card hairline border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.strokeStyle = 'rgba(138, 108, 92, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bottom studio signature with cropped MeowMemo icon
  const footerY = cardY + cardH + 56;
  try {
    const iconImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = './assets/icon-192.png';
    });
    ctx.drawImage(iconImg, paddingX, footerY - 26, 44, 44);
  } catch {
    // Icon optional fallback
  }

  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = '#4A382E';
  ctx.fillText(`${APP_NAME_ZH} ${APP_NAME_EN}`, paddingX + 58, footerY - 4);

  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillStyle = '#8B7366';
  ctx.fillText(`Notepad & Reminder · v${APP_VERSION}`, paddingX + 58, footerY + 18);

  return canvas.toDataURL('image/png');
}
