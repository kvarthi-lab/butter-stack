import {
  FloatingText,
  GamePhase,
  Pancake,
  Particle,
  SpatulaMood,
  ToppingAnimState,
  ToppingsState,
} from './types';

export const WORLD_W = 450;
export const WORLD_H = 800;
export const PLATE_Y = 675; // screen y when cameraY = 0
export const PLATE_WIDTH = 248;

export interface RenderState {
  phase: GamePhase;
  time: number;
  cameraY: number;
  cameraScale: number;
  cameraOffsetY: number;
  screenShakeX: number;
  screenShakeY: number;
  stack: Pancake[];
  activePancake: Pancake | null;
  fallingMiss: Pancake | null;
  toppledStack: Pancake[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  spatulaX: number;
  spatulaY: number;
  spatulaTilt: number;
  spatulaMood: SpatulaMood;
  spatulaBounce: number;
  towerLeanAngle: number; // subtle sway angle in radians
  windVelocity: number; // signed -1..1
  showWind: boolean;
  toppings: ToppingsState;
  toppingAnim: ToppingAnimState;
  dropGuideAlpha: number;
  perfectRing: { x: number; y: number; radius: number; alpha: number } | null;
  previewCenterX: number;
  previewBaseY: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  time: number,
  cameraY: number,
  windVelocity: number,
  showWind: boolean
): void {
  // Soft butter yellow morning sky gradient warming slightly with height
  const heightRatio = Math.min(Math.max(-cameraY / 900, 0), 1);
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  if (heightRatio < 0.5) {
    bg.addColorStop(0, '#FFF8CC');
    bg.addColorStop(0.55, '#FFF4B3');
    bg.addColorStop(1, '#FCE795');
  } else {
    bg.addColorStop(0, '#FFF6DA');
    bg.addColorStop(0.55, '#FFF0B8');
    bg.addColorStop(1, '#FADFA0');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle sunlit morning diagonal rays
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i++) {
    const rayX = -60 + i * 155 + Math.sin(time * 0.25 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(rayX, 0);
    ctx.lineTo(rayX + 68, 0);
    ctx.lineTo(rayX - 85, WORLD_H);
    ctx.lineTo(rayX - 155, WORLD_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle floating warm cream polka / kitchen wall motif scrolling with parallax
  ctx.save();
  const parallaxY = (-cameraY * 0.14) % 90;
  ctx.fillStyle = 'rgba(232, 185, 86, 0.12)';
  for (let row = -1; row < 11; row++) {
    for (let col = 0; col < 7; col++) {
      const offsetX = row % 2 === 0 ? 0 : 40;
      const cx = col * 80 + offsetX - 10;
      const cy = row * 90 + parallaxY;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Soft floating warm flour dust motes
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const seed = i * 37.7;
    const baseSpeed = showWind ? windVelocity * 55 : 0;
    const mx = ((seed * 19 + time * (8 + (i % 4) * 3) + baseSpeed * time) % (WORLD_W + 40) + (WORLD_W + 40)) % (WORLD_W + 40) - 20;
    const my = ((seed * 29 + Math.sin(time * 0.9 + i) * 18) % (WORLD_H - 120) + (WORLD_H - 120)) % (WORLD_H - 120);
    const r = 2 + (i % 3) * 1.4;
    ctx.fillStyle = `rgba(255, 253, 240, ${0.42 + Math.sin(time * 1.5 + i) * 0.18})`;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Soft animated breeze streaks during Wind daily challenge
  if (showWind && Math.abs(windVelocity) > 0.08) {
    ctx.save();
    const dir = windVelocity >= 0 ? 1 : -1;
    const strength = Math.min(Math.abs(windVelocity), 1);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 + strength * 0.34})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = 130 + i * 92 + Math.sin(time * 2 + i * 1.4) * 12;
      const travel = ((time * (180 + i * 28) * strength * dir + i * 130) % (WORLD_W + 180) + (WORLD_W + 180)) % (WORLD_W + 180) - 90;
      const len = 38 + strength * 48 + (i % 2) * 18;
      ctx.lineWidth = 2.5 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(travel, y);
      ctx.quadraticCurveTo(
        travel + dir * len * 0.5,
        y + Math.sin(time * 4 + i) * 6,
        travel + dir * len,
        y
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Height milestone cozy dashed bunting lines far up in the sky
  ctx.save();
  ctx.strokeStyle = 'rgba(181, 126, 62, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.font = '700 11px Nunito, sans-serif';
  ctx.fillStyle = 'rgba(143, 91, 42, 0.45)';
  ctx.textAlign = 'right';
  const stepPx = 10 * 24; // every 10 pancakes roughly
  for (let m = 1; m <= 8; m++) {
    const worldY = -m * stepPx;
    const screenY = PLATE_Y + worldY - cameraY;
    if (screenY > 60 && screenY < WORLD_H - 90) {
      ctx.beginPath();
      ctx.moveTo(24, screenY);
      ctx.lineTo(WORLD_W - 24, screenY);
      ctx.stroke();
      ctx.fillText(`${m * 10} stack`, WORLD_W - 28, screenY - 5);
    }
  }
  ctx.restore();
}

export function drawCounterAndPlate(ctx: CanvasRenderingContext2D, centerX: number, plateTopY: number): void {
  // Cozy warm wooden breakfast table surface below plate
  const tableTop = plateTopY + 14;
  if (tableTop < WORLD_H + 120) {
    const counterGrad = ctx.createLinearGradient(0, tableTop, 0, Math.max(WORLD_H, tableTop + 180));
    counterGrad.addColorStop(0, '#F5CE87');
    counterGrad.addColorStop(0.18, '#EBC074');
    counterGrad.addColorStop(1, '#DDA856');
    ctx.fillStyle = counterGrad;
    ctx.fillRect(-120, tableTop, WORLD_W + 240, 260);

    // Cute soft cream gingham stripes along counter edge
    ctx.save();
    ctx.fillStyle = 'rgba(255, 248, 224, 0.34)';
    for (let x = -120; x < WORLD_W + 240; x += 48) {
      ctx.fillRect(x, tableTop, 24, 260);
    }
    ctx.fillStyle = 'rgba(217, 152, 68, 0.2)';
    for (let y = tableTop; y < tableTop + 260; y += 36) {
      ctx.fillRect(-120, y, WORLD_W + 240, 14);
    }
    ctx.restore();

    // Soft lip highlight on counter top edge
    ctx.fillStyle = '#FFE4AC';
    ctx.fillRect(-120, tableTop - 3, WORLD_W + 240, 6);
    ctx.strokeStyle = '#9E662C';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-120, tableTop - 3);
    ctx.lineTo(WORLD_W + 120, tableTop - 3);
    ctx.stroke();
  }

  // Contact shadow underneath plate
  ctx.save();
  ctx.fillStyle = 'rgba(122, 72, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(centerX, plateTopY + 26, PLATE_WIDTH * 0.44, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Porcelain plate base foot
  ctx.fillStyle = '#EDE4D3';
  ctx.strokeStyle = '#734525';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(centerX, plateTopY + 18, PLATE_WIDTH * 0.36, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Outer curved porcelain plate body
  const plateGrad = ctx.createLinearGradient(0, plateTopY - 8, 0, plateTopY + 22);
  plateGrad.addColorStop(0, '#FFFDF7');
  plateGrad.addColorStop(0.6, '#F7F0E2');
  plateGrad.addColorStop(1, '#E6DAC4');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.ellipse(centerX, plateTopY + 8, PLATE_WIDTH * 0.5, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner vintage cinnamon rim ring
  ctx.strokeStyle = '#E38A55';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(centerX, plateTopY + 5, PLATE_WIDTH * 0.43, 15.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Glossy plate inner well
  ctx.fillStyle = '#FFFEF9';
  ctx.beginPath();
  ctx.ellipse(centerX, plateTopY + 3, PLATE_WIDTH * 0.37, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular rim shine arc
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(centerX - 66, plateTopY + 1, 22, Math.PI * 0.92, Math.PI * 1.24);
  ctx.stroke();

  ctx.restore();
}

export function drawPancake(ctx: CanvasRenderingContext2D, p: Pancake, shadowBelow = true): void {
  const hw = p.width / 2;
  const h = p.thickness;

  ctx.save();
  ctx.translate(p.x, p.y - h / 2);
  ctx.rotate(p.rotation);
  ctx.scale(p.scaleX, p.scaleY);

  // Subtle ambient shadow underneath onto the pancake/plate below
  if (shadowBelow) {
    ctx.fillStyle = 'rgba(115, 58, 18, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, h / 2 + 2, hw * 0.94, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slight browning warmth shift per pancake
  const hueShift = p.tint * 8;
  const sideBottom = `rgb(${216 + hueShift}, ${141 + hueShift * 0.6}, ${56})`;
  const creamBand = '#FFE9B5';
  const topLight = `rgb(${248 + hueShift * 0.4}, ${194 + hueShift * 0.4}, ${96})`;
  const topMid = `rgb(${232 + hueShift * 0.5}, ${156 + hueShift * 0.4}, ${58})`;
  const topRim = `rgb(${204 + hueShift * 0.5}, ${122 + hueShift * 0.3}, ${40})`;

  // Fluffy lower rounded body
  const bodyGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyGrad.addColorStop(0, topMid);
  bodyGrad.addColorStop(0.32, creamBand);
  bodyGrad.addColorStop(0.68, '#F6CA78');
  bodyGrad.addColorStop(1, sideBottom);

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-hw, -h / 2, p.width, h, h * 0.48);
  ctx.fill();

  // Golden toasted top oval cap
  const topCapGrad = ctx.createRadialGradient(-hw * 0.2, -h * 0.42, 6, 0, -h * 0.25, hw * 1.05);
  topCapGrad.addColorStop(0, topLight);
  topCapGrad.addColorStop(0.65, topMid);
  topCapGrad.addColorStop(1, topRim);

  ctx.fillStyle = topCapGrad;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.26, hw * 0.96, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft cream fluffy mid-band highlight
  ctx.fillStyle = 'rgba(255, 245, 208, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.06, hw * 0.91, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny golden batter speckles
  for (const spot of p.spots) {
    ctx.fillStyle = `rgba(176, 102, 32, ${spot.alpha})`;
    ctx.beginPath();
    ctx.ellipse(spot.x * p.width, spot.y * h + h * 0.12, spot.r * 1.3, spot.r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy soft cartoon specular highlight on top-left shoulder
  ctx.strokeStyle = 'rgba(255, 250, 224, 0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-hw * 0.62, -h * 0.27);
  ctx.quadraticCurveTo(-hw * 0.4, -h * 0.42, -hw * 0.14, -h * 0.38);
  ctx.stroke();

  // Crisp outer rounded contour stroke drawn last for clean cartoon look
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-hw, -h / 2, p.width, h, h * 0.48);
  ctx.stroke();

  // Subtle golden sparkle sheen on perfectly landed pancakes
  if (p.perfect) {
    ctx.strokeStyle = 'rgba(255, 232, 128, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-hw + 3, -h / 2 + 2.5, p.width - 6, h - 5, h * 0.42);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSpatula(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt: number,
  mood: SpatulaMood,
  time: number,
  bounce: number
): void {
  ctx.save();
  const idleBob = Math.sin(time * 4.2) * 3.5;
  ctx.translate(x, y + idleBob - bounce * 10);
  ctx.rotate(tilt);

  // Drop shadow behind spatula
  ctx.save();
  ctx.translate(4, 6);
  ctx.fillStyle = 'rgba(110, 62, 24, 0.11)';
  drawRoundedRect(ctx, -11, -155, 22, 108, 11);
  ctx.fill();
  drawRoundedRect(ctx, -40, -52, 80, 58, 16);
  ctx.fill();
  ctx.restore();

  // Rounded coral-berry handle going upward
  const handleGrad = ctx.createLinearGradient(-11, -155, 11, -155);
  handleGrad.addColorStop(0, '#F07D6B');
  handleGrad.addColorStop(0.5, '#E2624E');
  handleGrad.addColorStop(1, '#C94D3B');
  ctx.fillStyle = handleGrad;
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2.6;
  drawRoundedRect(ctx, -11, -155, 22, 98, 11);
  ctx.fill();
  ctx.stroke();

  // Glossy stripe on handle
  ctx.fillStyle = 'rgba(255, 225, 215, 0.45)';
  drawRoundedRect(ctx, -6, -142, 4.5, 62, 2.5);
  ctx.fill();

  // Hanging hole cutout
  ctx.fillStyle = '#FFF4B3';
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -4.5, -144, 9, 14, 4.5);
  ctx.fill();
  ctx.stroke();

  // Warm cream neck ferrule connecting handle to blade
  ctx.fillStyle = '#FFF4DC';
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2.4;
  drawRoundedRect(ctx, -14, -64, 28, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Cute rounded silver-cream spatula head
  const bladeGrad = ctx.createLinearGradient(-40, -50, 40, 10);
  bladeGrad.addColorStop(0, '#FFFFFF');
  bladeGrad.addColorStop(0.55, '#F0EAE0');
  bladeGrad.addColorStop(1, '#D8CFC2');
  ctx.fillStyle = bladeGrad;
  ctx.strokeStyle = '#6B3A1E';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-26, -50);
  ctx.lineTo(26, -50);
  ctx.quadraticCurveTo(40, -50, 42, -32);
  ctx.lineTo(44, -6);
  ctx.quadraticCurveTo(44, 8, 28, 8);
  ctx.lineTo(-28, 8);
  ctx.quadraticCurveTo(-44, 8, -44, -6);
  ctx.lineTo(-42, -32);
  ctx.quadraticCurveTo(-40, -50, -26, -50);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two cute subtle vent lines along top shoulder
  ctx.fillStyle = '#CFC3B4';
  drawRoundedRect(ctx, -28, -43, 18, 5, 2.5);
  ctx.fill();
  drawRoundedRect(ctx, 10, -43, 18, 5, 2.5);
  ctx.fill();

  // Metallic lip edge at bottom
  ctx.fillStyle = '#DED4C6';
  ctx.beginPath();
  ctx.roundRect(-38, 1, 76, 5, 2.5);
  ctx.fill();

  // Specular cheek highlight on blade
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(-28, -28, 6, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(242, 134, 128, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-22, -13, 6.5, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(22, -13, 6.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes & blink cycle
  const blinking = mood === 'idle' && (time % 4.1) > 3.92;
  ctx.strokeStyle = '#4A2A18';
  ctx.fillStyle = '#4A2A18';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';

  if (mood === 'perfect') {
    // Joyful happy crescent eyes ^ ^
    ctx.beginPath();
    ctx.arc(-13, -18, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(13, -18, 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (mood === 'oops') {
    // Cute X / startled eyes
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(-9, -17);
    ctx.moveTo(-9, -24);
    ctx.lineTo(-16, -17);
    ctx.moveTo(9, -24);
    ctx.lineTo(16, -17);
    ctx.moveTo(16, -24);
    ctx.lineTo(9, -17);
    ctx.stroke();
  } else if (blinking) {
    ctx.beginPath();
    ctx.moveTo(-17, -21);
    ctx.lineTo(-9, -21);
    ctx.moveTo(9, -21);
    ctx.lineTo(17, -21);
    ctx.stroke();
  } else {
    const lookY = mood === 'worried' ? -18.5 : -20.5;
    ctx.beginPath();
    ctx.arc(-13, lookY, 4.1, 0, Math.PI * 2);
    ctx.arc(13, lookY, 4.1, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle dots
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-14.2, lookY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.arc(11.8, lookY - 1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute mouth expression
  ctx.strokeStyle = '#4A2A18';
  ctx.fillStyle = '#D96459';
  ctx.lineWidth = 2.4;
  if (mood === 'perfect') {
    ctx.beginPath();
    ctx.arc(0, -13, 8.5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'worried') {
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.quadraticCurveTo(-4, -13, 0, -9);
    ctx.quadraticCurveTo(4, -5, 8, -9);
    ctx.stroke();
  } else if (mood === 'oops') {
    ctx.beginPath();
    ctx.ellipse(0, -10, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'happy') {
    ctx.beginPath();
    ctx.arc(0, -14, 7, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -14.5, 5.8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBlueberry(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, scale: number): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft shadow
  ctx.fillStyle = 'rgba(70, 42, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.72, r * 0.82, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plump indigo berry
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.12, 0, 0, r * 1.15);
  grad.addColorStop(0, '#7286D4');
  grad.addColorStop(0.45, '#43519C');
  grad.addColorStop(1, '#262F66');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#1E254D';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Little crown calyx
  ctx.fillStyle = '#202652';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.56, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy specular highlight
  ctx.fillStyle = 'rgba(210, 224, 255, 0.8)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.24, r * 0.26, r * 0.15, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawStrawberrySlice(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  scale: number
): void {
  if (scale <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Soft shadow
  ctx.fillStyle = 'rgba(85, 36, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.45, size * 0.65, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute heart-shaped berry slice
  ctx.fillStyle = '#E63B4B';
  ctx.strokeStyle = '#6B242A';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.68);
  ctx.bezierCurveTo(-size * 0.88, size * 0.22, -size * 0.85, -size * 0.62, -size * 0.28, -size * 0.62);
  ctx.quadraticCurveTo(0, -size * 0.42, 0, -size * 0.28);
  ctx.quadraticCurveTo(0, -size * 0.42, size * 0.28, -size * 0.62);
  ctx.bezierCurveTo(size * 0.85, -size * 0.62, size * 0.88, size * 0.22, 0, size * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner blush pink flesh
  ctx.fillStyle = '#FFC6CC';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.44);
  ctx.bezierCurveTo(-size * 0.56, size * 0.14, -size * 0.52, -size * 0.36, -size * 0.18, -size * 0.36);
  ctx.quadraticCurveTo(0, -size * 0.2, size * 0.18, -size * 0.36);
  ctx.bezierCurveTo(size * 0.52, -size * 0.36, size * 0.56, size * 0.14, 0, size * 0.44);
  ctx.closePath();
  ctx.fill();

  // Pale cream core diamond
  ctx.fillStyle = '#FFF5F2';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.02, size * 0.14, size * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny golden strawberry seeds
  ctx.fillStyle = '#FFE084';
  const seeds = [
    [-0.36, -0.14],
    [0.36, -0.14],
    [-0.28, 0.12],
    [0.28, 0.12],
    [0, 0.28],
  ];
  for (const [sx, sy] of seeds) {
    ctx.beginPath();
    ctx.ellipse(sx * size, sy * size, 1.35, 2.2, sx > 0 ? 0.2 : -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute tiny green leaf crown
  ctx.fillStyle = '#53A65B';
  ctx.strokeStyle = '#315C34';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(-size * 0.18, -size * 0.56, size * 0.24, size * 0.11, -0.35, 0, Math.PI * 2);
  ctx.ellipse(size * 0.18, -size * 0.56, size * 0.24, size * 0.11, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawToppings(
  ctx: CanvasRenderingContext2D,
  stack: Pancake[],
  toppings: ToppingsState,
  anim: ToppingAnimState,
  time: number
): void {
  if (stack.length === 0) return;
  const topP = stack[stack.length - 1];
  const topSurfaceY = topP.y - topP.thickness;
  const hw = topP.width / 2;

  // 1. MAPLE SYRUP (animated pour stream + glossy pool + side drips down the stack)
  if (toppings.mapleSyrup && anim.syrupProgress > 0.01) {
    const p = Math.min(anim.syrupProgress, 1);
    const pourX = topP.x + Math.sin(time * 3) * 4 * (1 - p);

    // Falling amber syrup pour stream during animation
    if (p < 0.72) {
      const streamAlpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.17;
      ctx.save();
      ctx.globalAlpha = Math.max(0, streamAlpha);
      const streamTop = topSurfaceY - 175;
      const streamBottom = topSurfaceY + 2;
      const streamGrad = ctx.createLinearGradient(pourX - 8, 0, pourX + 8, 0);
      streamGrad.addColorStop(0, '#B85A14');
      streamGrad.addColorStop(0.45, '#E48924');
      streamGrad.addColorStop(0.85, '#B25210');
      ctx.fillStyle = streamGrad;
      ctx.beginPath();
      ctx.moveTo(pourX - 7, streamTop);
      ctx.quadraticCurveTo(pourX - 4, (streamTop + streamBottom) * 0.5, pourX - 10 * (0.4 + p * 0.6), streamBottom);
      ctx.lineTo(pourX + 10 * (0.4 + p * 0.6), streamBottom);
      ctx.quadraticCurveTo(pourX + 4, (streamTop + streamBottom) * 0.5, pourX + 7, streamTop);
      ctx.closePath();
      ctx.fill();

      // Glossy highlight inside pour stream
      ctx.strokeStyle = 'rgba(255, 224, 148, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pourX - 2, streamTop + 12);
      ctx.lineTo(pourX - 2, streamBottom - 10);
      ctx.stroke();
      ctx.restore();
    }

    // Spreading pool across top pancake + dripping rounded tongues down sides
    const poolScale = Math.min(p / 0.55, 1);
    const dripProg = Math.max(0, (p - 0.28) / 0.72);
    const easedDrip = 1 - Math.pow(1 - dripProg, 3);

    ctx.save();
    ctx.translate(topP.x, topSurfaceY);
    const maxDrip = Math.min(stack.length * topP.thickness * 0.78, 92);

    const drips = [
      { x: -hw * 0.64, w: 12, len: maxDrip * 0.62 },
      { x: -hw * 0.34, w: 15, len: maxDrip * 0.96 },
      { x: -hw * 0.04, w: 12, len: maxDrip * 0.48 },
      { x: hw * 0.28, w: 16, len: maxDrip * 0.88 },
      { x: hw * 0.58, w: 11, len: maxDrip * 0.55 },
    ];

    const syrGrad = ctx.createLinearGradient(0, -4, 0, maxDrip);
    syrGrad.addColorStop(0, '#D47218');
    syrGrad.addColorStop(0.45, '#B85412');
    syrGrad.addColorStop(1, '#8C380B');

    ctx.fillStyle = syrGrad;
    ctx.strokeStyle = '#6B2A09';
    ctx.lineWidth = 2;

    // Pool cap across top
    const poolW = hw * 0.9 * poolScale;
    ctx.beginPath();
    ctx.ellipse(0, 6, poolW, 13 * poolScale + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Animated rounded drips flowing downward
    if (dripProg > 0.01) {
      for (const d of drips) {
        const curLen = Math.max(8, d.len * easedDrip);
        const dx = d.x * poolScale;
        ctx.beginPath();
        ctx.moveTo(dx - d.w * 0.5, 4);
        ctx.lineTo(dx - d.w * 0.42, curLen - d.w * 0.35);
        ctx.arc(dx, curLen - d.w * 0.3, d.w * 0.52, Math.PI, 0, true);
        ctx.lineTo(dx + d.w * 0.5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glossy specular shine on each syrup drip
        ctx.fillStyle = 'rgba(255, 224, 150, 0.58)';
        ctx.beginPath();
        ctx.ellipse(dx - d.w * 0.16, Math.min(curLen * 0.5, curLen - d.w * 0.6), d.w * 0.13, Math.max(4, curLen * 0.24), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = syrGrad;
      }
    }

    // Specular shine across pool top
    ctx.strokeStyle = 'rgba(255, 232, 168, 0.72)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-poolW * 0.55, 1.5);
    ctx.quadraticCurveTo(-poolW * 0.2, -3.5, poolW * 0.18, -1.5);
    ctx.stroke();

    ctx.restore();
  }

  // 2. WHIPPED CREAM (animated fluffy swirl + soft drizzle ribbon!)
  if (toppings.whippedCream && anim.creamProgress > 0.01) {
    const cp = Math.min(anim.creamProgress, 1);
    const bounce =
      cp < 0.6
        ? cp / 0.6
        : 1 + Math.sin(((cp - 0.6) / 0.4) * Math.PI * 2) * 0.12 * (1 - cp);
    const dropOffset = (1 - Math.min(cp / 0.5, 1)) * -60;

    ctx.save();
    ctx.translate(topP.x, topSurfaceY + dropOffset);
    ctx.scale(0.85 + 0.15 * bounce, bounce);

    // Scalloped cream drizzle ribbon on top edge
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.96)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const ribW = hw * 0.74;
    ctx.moveTo(-ribW, 6);
    ctx.bezierCurveTo(-ribW * 0.55, 15, -ribW * 0.22, -2, 0, 10);
    ctx.bezierCurveTo(ribW * 0.22, 18, ribW * 0.55, -1, ribW, 6);
    ctx.stroke();

    // Base shadow under whipped cream swirl
    ctx.fillStyle = 'rgba(130, 82, 42, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiered fluffy soft-serve swirl cloud
    const creamStroke = '#C9B39B';
    const tiers = [
      { y: -4, rx: 38, ry: 15, fill: '#FFFDF8' },
      { y: -17, rx: 29, ry: 13, fill: '#FFFBF2' },
      { y: -28, rx: 19, ry: 11, fill: '#FFFFFF' },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = tier.fill;
      ctx.strokeStyle = creamStroke;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, tier.y, tier.rx, tier.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute inner puff curve
      ctx.strokeStyle = 'rgba(220, 200, 178, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-tier.rx * 0.2, tier.y + 1, tier.rx * 0.42, Math.PI * 0.15, Math.PI * 0.78);
      ctx.stroke();
    }

    // Pointy swirl tip
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = creamStroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11, -33);
    ctx.quadraticCurveTo(-4, -52, 8, -49);
    ctx.quadraticCurveTo(3, -40, 11, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // 3. GOLDEN BUTTER PAT (bonus reward topping!)
  if (toppings.butterPat && anim.butterPop > 0.01) {
    const bp = anim.butterPop;
    const offsetY = toppings.whippedCream ? -22 : -4;
    const offsetX = toppings.whippedCream ? 32 : 0;
    ctx.save();
    ctx.translate(topP.x + offsetX, topSurfaceY + offsetY);
    ctx.rotate(toppings.whippedCream ? 0.2 : -0.05);
    ctx.scale(bp, bp);

    ctx.fillStyle = '#FFE478';
    ctx.strokeStyle = '#9C6820';
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, -17, -10, 34, 18, 5);
    ctx.fill();
    ctx.stroke();

    // Top bright butter face
    ctx.fillStyle = '#FFF3B0';
    drawRoundedRect(ctx, -15, -13, 30, 10, 4);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // 4. STRAWBERRY SLICES (arranged gracefully around top pancake rim)
  if (toppings.strawberries > 0) {
    const strawSlots = [
      { dx: -hw * 0.56, dy: 2, a: -0.32, s: 17 },
      { dx: hw * 0.54, dy: 1, a: 0.28, s: 17 },
      { dx: -hw * 0.28, dy: 5, a: -0.14, s: 15 },
      { dx: hw * 0.26, dy: 5, a: 0.16, s: 15 },
      { dx: -hw * 0.72, dy: 8, a: -0.45, s: 14 },
      { dx: hw * 0.71, dy: 8, a: 0.42, s: 14 },
      { dx: -hw * 0.12, dy: -22, a: -0.1, s: 13 },
      { dx: hw * 0.15, dy: -21, a: 0.18, s: 13 },
    ];
    for (let i = 0; i < Math.min(toppings.strawberries, strawSlots.length); i++) {
      const slot = strawSlots[i];
      const sc = anim.strawPop[i] ?? 1;
      const liftY = toppings.whippedCream && i >= 6 ? -18 : 0;
      drawStrawberrySlice(ctx, topP.x + slot.dx, topSurfaceY + slot.dy + liftY, slot.s, slot.a, sc);
    }
  }

  // 5. BLUEBERRIES (plump berries scattered across top & plate side)
  if (toppings.blueberries > 0) {
    const berrySlots = [
      { dx: -hw * 0.42, dy: 4, r: 8.5 },
      { dx: hw * 0.4, dy: 3, r: 8.5 },
      { dx: -hw * 0.16, dy: 8, r: 8 },
      { dx: hw * 0.14, dy: 7, r: 8 },
      { dx: -hw * 0.65, dy: -2, r: 7.5 },
      { dx: hw * 0.62, dy: -1, r: 7.5 },
      { dx: -hw * 0.28, dy: -5, r: 7.5 },
      { dx: hw * 0.28, dy: -6, r: 7.5 },
      { dx: 0, dy: 10, r: 8 },
      { dx: -hw * 0.8, dy: 12, r: 7 },
      { dx: hw * 0.79, dy: 11, r: 7 },
      { dx: 0, dy: -16, r: 7.5 },
    ];
    for (let i = 0; i < Math.min(toppings.blueberries, berrySlots.length); i++) {
      const slot = berrySlots[i];
      const sc = anim.berryPop[i] ?? 1;
      const dy = toppings.whippedCream && i === 11 ? -34 : slot.dy;
      drawBlueberry(ctx, topP.x + slot.dx, topSurfaceY + dy, slot.r, sc);
    }
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.fillStyle = pt.color;

    if (pt.shape === 'star') {
      ctx.beginPath();
      const spikes = 4;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? pt.size : pt.size * 0.42;
        const a = (i * Math.PI) / spikes;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (pt.shape === 'crumb') {
      ctx.beginPath();
      ctx.roundRect(-pt.size * 0.6, -pt.size * 0.45, pt.size * 1.2, pt.size * 0.9, 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  for (const ft of texts) {
    const progress = 1 - ft.life / ft.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(ft.x, ft.y);
    ctx.scale(ft.scale, ft.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '700 28px Fredoka, ui-rounded, sans-serif';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ft.stroke;
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);

    if (ft.subtext) {
      ctx.font = '700 16px Fredoka, ui-rounded, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.subtext, 0, 24);
      ctx.fillStyle = '#FFF9E2';
      ctx.fillText(ft.subtext, 0, 24);
    }

    ctx.restore();
  }
}

export function renderFrame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  ctx.save();

  // 1. Background sky, sunlight rays, polka texture, dust motes, wind streaks
  drawBackground(ctx, state.time, state.cameraY, state.windVelocity, state.showWind);

  // 2. Apply screen shake + camera transform
  ctx.translate(state.screenShakeX, state.screenShakeY);

  if (state.phase === 'CUSTOMIZE' || state.phase === 'GAME_OVER') {
    // Smooth zoom-out preview frame centered on the full pancake stack + plate
    ctx.save();
    ctx.translate(WORLD_W / 2, state.previewBaseY + state.cameraOffsetY);
    ctx.scale(state.cameraScale, state.cameraScale);
    ctx.translate(-state.previewCenterX, -PLATE_Y);

    drawCounterAndPlate(ctx, WORLD_W / 2, PLATE_Y);

    if (state.stack.length > 0) {
      ctx.save();
      const topRef = state.stack[0];
      ctx.translate(topRef.x, PLATE_Y);
      ctx.rotate(state.towerLeanAngle * 0.25);
      ctx.translate(-topRef.x, -PLATE_Y);
      for (let i = 0; i < state.stack.length; i++) {
        drawPancake(ctx, state.stack[i], i === 0);
      }
      if (state.phase === 'CUSTOMIZE') {
        drawToppings(ctx, state.stack, state.toppings, state.toppingAnim, state.time);
      }
      ctx.restore();
    }

    for (const p of state.toppledStack) {
      drawPancake(ctx, p, false);
    }

    ctx.restore();
  } else {
    // Active stacking world camera
    ctx.save();
    ctx.translate(0, -state.cameraY);

    const plateScreenY = PLATE_Y;
    drawCounterAndPlate(ctx, WORLD_W / 2, plateScreenY);

    // Subtle vertical landing guide line from sliding pancake
    if (state.activePancake && state.dropGuideAlpha > 0.01) {
      const targetY =
        state.stack.length > 0
          ? state.stack[state.stack.length - 1].y - state.stack[state.stack.length - 1].thickness
          : PLATE_Y;
      ctx.save();
      ctx.strokeStyle = `rgba(181, 122, 48, ${state.dropGuideAlpha * 0.28})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(state.activePancake.x, state.activePancake.y + 4);
      ctx.lineTo(state.activePancake.x, targetY);
      ctx.stroke();
      ctx.restore();
    }

    // Draw stacked tower with gentle swaying lean from center of mass
    if (state.stack.length > 0) {
      ctx.save();
      ctx.translate(WORLD_W / 2, PLATE_Y);
      ctx.rotate(state.towerLeanAngle);
      ctx.translate(-WORLD_W / 2, -PLATE_Y);

      for (let i = 0; i < state.stack.length; i++) {
        drawPancake(ctx, state.stack[i], true);
      }
      // Show live toppings if player kept any while previewing on title
      if (state.phase === 'TITLE') {
        drawToppings(ctx, state.stack, state.toppings, state.toppingAnim, state.time);
      }
      ctx.restore();
    }

    // Draw toppled pancakes tumbling away
    for (const p of state.toppledStack) {
      drawPancake(ctx, p, false);
    }

    // Draw missed falling pancake
    if (state.fallingMiss) {
      drawPancake(ctx, state.fallingMiss, false);
    }

    // Draw golden expanding Perfect ring
    if (state.perfectRing && state.perfectRing.alpha > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 214, 72, ${state.perfectRing.alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(
        state.perfectRing.x,
        state.perfectRing.y,
        state.perfectRing.radius,
        state.perfectRing.radius * 0.34,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Draw cute spatula & active sliding pancake
    if (state.phase === 'TITLE' || state.phase === 'PLAYING' || state.phase === 'FALLING') {
      drawSpatula(
        ctx,
        state.spatulaX,
        state.spatulaY,
        state.spatulaTilt,
        state.spatulaMood,
        state.time,
        state.spatulaBounce
      );
    }

    if (state.activePancake) {
      drawPancake(ctx, state.activePancake, false);
    }

    // Particles and floating score callouts
    drawParticles(ctx, state.particles);
    drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();
  }

  ctx.restore();
}

/** Export a cute keepsake PNG postcard of the customized pancake stack */
export function exportStackPostcard(
  stack: Pancake[],
  toppings: ToppingsState,
  score: number,
  height: number
): string {
  const out = document.createElement('canvas');
  out.width = 720;
  out.height = 960;
  const ctx = out.getContext('2d')!;

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, out.height);
  bg.addColorStop(0, '#FFF9D6');
  bg.addColorStop(0.55, '#FFF4B3');
  bg.addColorStop(1, '#FCE28D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, out.width, out.height);

  // Subtle sun rays
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 4; i++) {
    const rx = -40 + i * 210;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 95, 0);
    ctx.lineTo(rx - 130, out.height);
    ctx.lineTo(rx - 220, out.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Compute fitting scale for stack
  const stackHeightPx = Math.max(stack.length * 24 + 100, 180);
  const scale = Math.min(1.55, 510 / stackHeightPx);

  ctx.save();
  ctx.translate(out.width / 2, 745);
  ctx.scale(scale, scale);
  ctx.translate(-WORLD_W / 2, -PLATE_Y);
  drawCounterAndPlate(ctx, WORLD_W / 2, PLATE_Y);
  for (let i = 0; i < stack.length; i++) {
    drawPancake(ctx, stack[i], i === 0);
  }
  drawToppings(
    ctx,
    stack,
    toppings,
    {
      creamProgress: 1,
      syrupProgress: 1,
      berryPop: new Array(12).fill(1),
      strawPop: new Array(8).fill(1),
      butterPop: 1,
    },
    0
  );
  ctx.restore();

  // Cute decorative title & score
  ctx.textAlign = 'center';
  ctx.font = '700 54px Fredoka, ui-rounded, sans-serif';
  ctx.fillStyle = '#6B3A1E';
  ctx.fillText('Butter Stack', out.width / 2, 92);

  ctx.font = '700 24px Nunito, ui-rounded, sans-serif';
  ctx.fillStyle = '#9E6230';
  ctx.fillText(`Score ${score}  ·  ${height} Pancakes`, out.width / 2, 134);

  // Soft warm rounded border
  ctx.strokeStyle = 'rgba(138, 86, 38, 0.22)';
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, out.width - 40, out.height - 40);

  return out.toDataURL('image/png');
}
