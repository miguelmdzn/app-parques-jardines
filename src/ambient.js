// Hypnotic botanical & water ambient engine: floating leaves, pink petals, dew droplets & ripples
(() => {
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const enEscritorio = Boolean(
    window.__TAURI_INTERNALS__
    || window.__TAURI__
    || location.hostname === 'tauri.localhost'
  );
  if (enEscritorio) document.documentElement.classList.add('en-escritorio');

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
    `;
    document.body.prepend(sky);

    if (!document.querySelector('.page-veil')) {
      const veil = document.createElement('div');
      veil.className = 'page-veil';
      veil.setAttribute('aria-hidden', 'true');
      document.body.appendChild(veil);
    }
  }

  function startGardenDrift({ conRastro = true } = {}) {
    if (prefersReduced) return;
    const sky = document.querySelector('.ambient-sky');
    if (!sky) return;

    const COUNT = Math.min(34, Math.max(18, Math.floor((window.innerWidth || 1280) / 48)));
    const TINT = {
      petal: ['#f6cbd9', '#f2b6ca', '#fce0e8'],
      leaf: ['#a7d6b2', '#8ac49a', '#cdead3'],
    };
    const frag = document.createDocumentFragment();

    for (let i = 0; i < COUNT; i += 1) {
      const roll = Math.random();
      const kind = roll < 0.42 ? 'petal' : roll < 0.76 ? 'leaf' : 'drop';
      const rising = kind === 'drop';
      const duration = (rising ? 18 : 22) + Math.random() * 16;
      const size = rising ? 8 + Math.random() * 8 : 13 + Math.random() * 13;

      const wrap = document.createElement('span');
      wrap.className = `ambient-mote${rising ? ' is-rise' : ''}`;
      wrap.style.left = `${Math.random() * 100}%`;
      wrap.style.animationDuration = `${duration}s`;
      wrap.style.animationDelay = `${-Math.random() * duration}s`;
      wrap.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 90)}px`);

      const shape = document.createElement('span');
      shape.className = `mote-shape mote-${kind}`;
      shape.style.setProperty('--size', `${size.toFixed(1)}px`);
      shape.style.setProperty('--spin', `${Math.round((20 + Math.random() * 50) * (Math.random() < 0.5 ? -1 : 1))}deg`);
      shape.style.animationDuration = `${3.2 + Math.random() * 3.4}s`;
      shape.style.animationDelay = `${-Math.random() * 4}s`;
      shape.style.opacity = (0.48 + Math.random() * 0.4).toFixed(2);
      if (!rising) shape.style.background = TINT[kind][Math.floor(Math.random() * 3)];

      wrap.appendChild(shape);
      frag.appendChild(wrap);
    }
    sky.appendChild(frag);

    document.addEventListener('visibilitychange', () => {
      sky.classList.toggle('is-paused', document.hidden);
    });
    if (!conRastro) return;

    let lastTrail = 0;
    let live = 0;
    const spawnRipple = (x, y, big) => {
      if (live >= 6 || document.hidden) return;
      const ripple = document.createElement('span');
      ripple.className = `ambient-ripple${big ? ' is-big' : ''}${!big && Math.random() > 0.45 ? ' is-sage' : ''}`;
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      live += 1;
      ripple.addEventListener('animationend', () => {
        ripple.remove();
        live -= 1;
      }, { once: true });
      sky.appendChild(ripple);
    };

    window.addEventListener('pointermove', (event) => {
      const now = performance.now();
      if (now - lastTrail < 140) return;
      lastTrail = now;
      spawnRipple(event.clientX, event.clientY, false);
    }, { passive: true });

    window.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button, a, input, select, textarea, label, .petal-stat, .cal-day')) return;
      spawnRipple(event.clientX, event.clientY, true);
    }, { passive: true });
  }

  function bindWaterRipples() {
    document.addEventListener('click', (event) => {
      const target = event.target.closest('.btn, .sidebar-link, .cal-day');
      if (!target) return;
      const x = event.clientX;
      const y = event.clientY;
      requestAnimationFrame(() => {
        if (!target.isConnected) return;
        const rect = target.getBoundingClientRect();
        const wave = document.createElement('span');
        wave.className = 'water-ripple';
        const size = Math.max(rect.width, rect.height) * 1.4;
        wave.style.width = `${size}px`;
        wave.style.height = `${size}px`;
        wave.style.left = `${x - rect.left - size / 2}px`;
        wave.style.top = `${y - rect.top - size / 2}px`;
        target.appendChild(wave);
        wave.addEventListener('animationend', () => wave.remove(), { once: true });
      });
    });
  }

  function marcarSeccion(pathname) {
    const archivo = (pathname.split('/').pop() || 'podas.html').toLowerCase();
    const id = {
      'podas.html': 'navPodas',
      'agua.html': 'navAgua',
      'personal.html': 'navPersonal',
      'gasolina.html': 'navGasolina',
      'vehiculos.html': 'navGasolina',
      'bitacoras-combustible.html': 'navGasolina',
      'ajustes-combustible.html': 'navGasolina',
      'adquisiciones.html': 'navAdquisiciones',
      'requisicion.html': 'navAdquisiciones',
      'index.html': 'navPodas',
    }[archivo] || 'navPodas';
    document.querySelectorAll('.sidebar-link').forEach((link) => {
      link.classList.remove('is-active');
      link.removeAttribute('aria-current');
    });
    const actual = document.getElementById(id);
    if (actual) {
      actual.classList.add('is-active');
      actual.setAttribute('aria-current', 'page');
    }
  }

  function soltarAviso() {
    const toast = document.getElementById('toast');
    if (toast && toast.parentElement !== document.body) document.body.appendChild(toast);
  }

  function normalizarDestino(href) {
    const url = new URL(href, location.href);
    const archivo = (url.pathname.split('/').pop() || '').toLowerCase();
    if (archivo === 'poda.html') url.pathname = url.pathname.replace(/poda\.html$/i, 'podas.html');
    if (archivo === 'pipa.html') url.pathname = url.pathname.replace(/pipa\.html$/i, 'agua.html');
    if (archivo === 'index.html') url.pathname = url.pathname.replace(/index\.html$/i, 'podas.html');
    return url;
  }

  function esSeccion(url) {
    if (url.origin !== location.origin) return false;
    const archivo = (url.pathname.split('/').pop() || '').toLowerCase();
    return ['podas.html', 'agua.html', 'personal.html', 'gasolina.html', 'vehiculos.html', 'bitacoras-combustible.html', 'ajustes-combustible.html', 'adquisiciones.html', 'requisicion.html', 'poda.html', 'pipa.html', 'index.html', ''].includes(archivo);
  }

  let visita = 0;
  const paginas = new Map();
  const modulosListos = new Set();

  function recordarModuloActual() {
    const nombre = document.querySelector('script[type="module"][src]')?.getAttribute('src')?.split('/').pop()?.split('?')[0];
    if (nombre) modulosListos.add(nombre);
  }

  function pintarYa() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 0);
        });
      });
    });
  }

  const documentos = new Map();

  function guardarDocumento(archivo, html) {
    paginas.set(archivo, html);
    if (!documentos.has(archivo)) {
      documentos.set(archivo, new DOMParser().parseFromString(html, 'text/html'));
    }
    return documentos.get(archivo);
  }

  function precargarSecciones() {
    const actual = (location.pathname.split('/').pop() || 'podas.html').toLowerCase();
    ['podas.html', 'agua.html', 'personal.html', 'gasolina.html', 'vehiculos.html', 'bitacoras-combustible.html', 'ajustes-combustible.html', 'adquisiciones.html', 'requisicion.html'].forEach((archivo) => {
      if (archivo === actual || paginas.has(archivo)) return;
      const url = new URL(archivo, location.href);
      fetch(url.href).then((respuesta) => (respuesta.ok ? respuesta.text() : '')).then((html) => {
        if (html) guardarDocumento(archivo, html);
      }).catch(() => {});
    });
  }

  async function docDe(destino) {
    const archivo = (destino.pathname.split('/').pop() || 'podas.html').toLowerCase();
    if (documentos.has(archivo)) return documentos.get(archivo);
    if (paginas.has(archivo)) return guardarDocumento(archivo, paginas.get(archivo));
    const respuesta = await fetch(destino.href);
    if (!respuesta.ok) throw new Error('respuesta');
    const html = await respuesta.text();
    return guardarDocumento(archivo, html);
  }

  async function cargarSeccion(href, { historial = true } = {}) {
    const destino = normalizarDestino(href);
    const actual = new URL(location.href);
    if (historial && destino.pathname === actual.pathname && destino.search === actual.search) return;

    const id = ++visita;
    const pagina = (destino.pathname.split('/').pop() || 'podas.html').toLowerCase().replace(/\.html$/, '');
    document.body.dataset.pagina = pagina;
    marcarSeccion(destino.pathname);
    if (historial) history.pushState({ spa: true }, '', `${destino.pathname}${destino.search}${destino.hash}`);
    await pintarYa();
    if (id !== visita) return;

    let doc;
    try {
      doc = await docDe(destino);
    } catch (err) {
      location.href = destino.href;
      return;
    }
    if (id !== visita) return;
    const nuevoMain = doc.querySelector('main.app-main');
    const main = document.querySelector('main.app-main');
    const script = doc.querySelector('script[type="module"][src]');
    if (!nuevoMain || !main || !script) {
      location.href = destino.href;
      return;
    }

    soltarAviso();
    document.querySelectorAll('dialog[open]').forEach((dialogo) => dialogo.close());
    document.querySelectorAll('dialog').forEach((dialogo) => dialogo.remove());
    doc.querySelectorAll('dialog').forEach((dialogo) => {
      document.body.insertBefore(document.importNode(dialogo, true), document.querySelector('script[type="module"]'));
    });
    main.replaceWith(document.importNode(nuevoMain, true));

    const temas = ['theme-podas', 'theme-agua', 'theme-personal', 'theme-gasolina', 'theme-adquisiciones'];
    const siguiente = temas.find((tema) => doc.body.classList.contains(tema));
    const puesto = temas.find((tema) => document.body.classList.contains(tema));
    if (siguiente !== puesto) {
      document.body.classList.remove(...temas);
      if (siguiente) document.body.classList.add(siguiente);
    }
    document.title = doc.title;
    document.querySelector('.app-shell')?.classList.add('is-live');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (id !== visita) return;

    const nombre = script.getAttribute('src').split('/').pop().split('?')[0];
    const repetido = modulosListos.has(nombre);
    modulosListos.add(nombre);
    const modulo = await import(`./${nombre}`);
    if (id !== visita) return;
    if (repetido && typeof modulo.iniciar === 'function') await modulo.iniciar();
  }

  function bindSmoothNavigation() {
    document.querySelector('.app-shell')?.classList.add('is-live');
    history.replaceState({ spa: true }, '', location.href);
    recordarModuloActual();
    precargarSecciones();

    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href.startsWith('#') || link.target === '_blank') return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      let url;
      try {
        url = new URL(href, location.href);
      } catch (err) {
        return;
      }
      if (!esSeccion(url)) return;
      event.preventDefault();
      cargarSeccion(url.href);
    });

    window.addEventListener('popstate', () => {
      cargarSeccion(location.href, { historial: false });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      mountAmbientLayer();
      startGardenDrift({ conRastro: !enEscritorio });
      if (!enEscritorio) bindWaterRipples();
      bindSmoothNavigation();
    });
  } else {
    mountAmbientLayer();
    startGardenDrift({ conRastro: !enEscritorio });
    if (!enEscritorio) bindWaterRipples();
    bindSmoothNavigation();
  }
})();
