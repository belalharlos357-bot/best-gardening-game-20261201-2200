// Particles and floating text: water droplets, harvest sparkles, pollen
// motes, coin pops. Purely cosmetic; driven by world events.

export function createEffects() {
  return { particles: [], texts: [] };
}

export function spawnDroplets(fx, x, y, n = 26) {
  for (let i = 0; i < n; i++) {
    fx.particles.push({
      x: x + (Math.random() - 0.5) * 70,
      y: y - 30 + Math.random() * 10,
      vx: (Math.random() - 0.5) * 40,
      vy: 90 + Math.random() * 120,
      life: 0.55 + Math.random() * 0.3,
      maxLife: 0.85,
      size: 2 + Math.random() * 2.5,
      color: '#7fd0f7',
      grav: 260,
    });
  }
}

export function spawnSparkles(fx, x, y, color = '#ffd23e', n = 18) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    fx.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
      grav: 60,
    });
  }
}

export function spawnPollen(fx, x, y) {
  fx.particles.push({
    x: x + (Math.random() - 0.5) * 8,
    y: y + (Math.random() - 0.5) * 8,
    vx: (Math.random() - 0.5) * 14,
    vy: 6 + Math.random() * 12,
    life: 0.7,
    maxLife: 0.7,
    size: 2.2,
    color: '#ffe97a',
    grav: 0,
  });
}

export function spawnSoil(fx, x, y) {
  for (let i = 0; i < 14; i++) {
    fx.particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 70,
      vy: -40 - Math.random() * 70,
      life: 0.45,
      maxLife: 0.45,
      size: 2.5 + Math.random() * 2.5,
      color: '#8a5f38',
      grav: 320,
    });
  }
}

export function addText(fx, x, y, text, color = '#fff8e7', size = 19) {
  fx.texts.push({ x, y, text, color, size, life: 1.6, maxLife: 1.6 });
}

export function stepEffects(fx, dt) {
  for (const p of fx.particles) {
    p.life -= dt;
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const t of fx.texts) {
    t.life -= dt;
    t.y -= 26 * dt;
  }
  fx.texts = fx.texts.filter((t) => t.life > 0);
}

export function drawEffects(ctx, fx) {
  for (const p of fx.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life / t.maxLife));
    ctx.font = 'bold ' + t.size + 'px Georgia, serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(34,51,31,0.85)';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}
