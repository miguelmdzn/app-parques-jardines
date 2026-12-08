// Hypnotic botanical & water ambient engine: floating leaves, pink petals, dew droplets & ripples
(() => {
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  function mountAmbientLayer() {
    if (document.querySelector('.ambient-sky')) return;

    const sky = document.createElement('div');
    sky.className = 'ambient-sky';
    sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = `
      <div class="ambient-blob blob-sage"></div>
      <div class="ambient-blob blob-pink"></div>
      <div class="ambient-blob blob-beige"></div>
      <div class="ambient-blob blob-dew"></div>
      <canvas id="gardenCanvas" class="ambient-canvas"></canvas>
    `;
    document.body.prepend(sky);

    if (!document.querySelector('.page-veil')) {
      const veil = document.createElement('div');
      veil.className = 'page-veil';
      veil.setAttribute('aria-hidden', 'true');
      document.body.appendChild(veil);
    }
  }

  function startGardenCanvas() {
    if (prefersReduced) return;
    const canvas = document.getElementById('gardenCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const resize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', resize, { passive: true });

    const particles = [];
    const ripples = [];
    const COUNT = Math.min(34, Math.max(18, Math.floor(width / 48)));

    const PALETTE = {
      petal: ['rgba(246, 203, 217, 0.72)', 'rgba(242, 182, 202, 0.65)', 'rgba(252, 224, 232, 0.8)'],
      leaf: ['rgba(167, 214, 178, 0.65)', 'rgba(138, 196, 154, 0.55)', 'rgba(205, 234, 211, 0.75)'],
      drop: ['rgba(255, 252, 247, 0.75)', 'rgba(213, 235, 217, 0.65)', 'rgba(249, 218, 228, 0.6)'],
    };

    function spawnParticle(randomY = false) {
      const roll = Math.random();
      const kind = roll < 0.42 ? 'petal' : roll < 0.76 ? 'leaf' : 'drop';
      const colors = PALETTE[kind];
      return {
        kind,
        x: Math.random() * width,
        y: randomY ? Math.random() * height : kind === 'drop' ? height + 20 : -24,
        size: kind === 'drop' ? 4 + Math.random() * 6 : 6 + Math.random() * 8,
        vx: (Math.random() - 0.5) * 0.45,
        vy: kind === 'drop' ? -(0.35 + Math.random() * 0.55) : 0.35 + Math.random() * 0.65,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.025,
        swayAmp: 0.4 + Math.random() * 0.9,
        swayFreq: 0.008 + Math.random() * 0.015,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.45 + Math.random() * 0.45,
      };
    }

    for (let i = 0; i < COUNT; i += 1) {
      particles.push(spawnParticle(true));
    }

    function drawPetal(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.4, p.size * 0.85, p.size * 0.7, 0, p.size);
      ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.7, -p.size * 0.9, -p.size * 0.4, 0, -p.size);
      ctx.fill();
      ctx.restore();
    }

    function drawLeaf(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.15);
      ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size * 1.15);
      ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size * 1.15);
      ctx.fill();
      ctx.strokeStyle = 'rgba(76, 140, 100, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 0.8);
      ctx.lineTo(0, p.size * 0.85);
      ctx.stroke();
      ctx.restore();
    }

    function drawDrop(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(-p.size * 0.2, -p.size * 0.2, p.size * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    let lastTrail = 0;
    window.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (now - lastTrail < 85) return;
      lastTrail = now;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        r: 2,
        maxR: 22 + Math.random() * 14,
        alpha: 0.36,
        color: Math.random() > 0.45 ? 'rgba(244, 188, 205, 0.7)' : 'rgba(154, 210, 168, 0.7)',
      });
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        r: 4,
        maxR: 54,
        alpha: 0.48,
        color: 'rgba(244, 188, 205, 0.85)',
      });
    }, { passive: true });

    let tick = 0;
    function frame() {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx + Math.sin(tick * p.swayFreq + p.phase) * p.swayAmp;
        p.y += p.vy;
        p.angle += p.spin;

        if (p.kind === 'drop' && p.y < -30) {
          particles[i] = spawnParticle(false);
        } else if (p.kind !== 'drop' && p.y > height + 30) {
          particles[i] = spawnParticle(false);
        } else if (p.x < -30) {
          p.x = width + 25;
        } else if (p.x > width + 30) {
          p.x = -25;
        }

        if (p.kind === 'petal') drawPetal(p);
        else if (p.kind === 'leaf') drawLeaf(p);
        else drawDrop(p);
      }

      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += 1.35;
        rp.alpha *= 0.94;
        if (rp.alpha < 0.02 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = rp.alpha;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  function bindWaterRipples() {
    document.addEventListener('click', (event) => {
      const target = event.target.closest('.btn, .sidebar-link, .cal-day');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const wave = document.createElement('span');
      wave.className = 'water-ripple';
      const size = Math.max(rect.width, rect.height) * 1.4;
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${event.clientX - rect.left - size / 2}px`;
      wave.style.top = `${event.clientY - rect.top - size / 2}px`;
      target.appendChild(wave);
      setTimeout(() => wave.remove(), 680);
    });
  }

  function bindSmoothNavigation() {
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || link.target === '_blank') return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      document.body.classList.add('is-leaving');
      setTimeout(() => {
        window.location.href = href;
      }, 210);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      mountAmbientLayer();
      startGardenCanvas();
      bindWaterRipples();
      bindSmoothNavigation();
    });
  } else {
    mountAmbientLayer();
    startGardenCanvas();
    bindWaterRipples();
    bindSmoothNavigation();
  }
})();
