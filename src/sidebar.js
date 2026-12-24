const PAGINA_ACTIVA = {
  'index.html': 'navPodas',
  '': 'navPodas',
  'podas.html': 'navPodas',
  'poda.html': 'navPodas',
  'agua.html': 'navAgua',
  'pipa.html': 'navAgua',
  'personal.html': 'navPersonal',
  'gasolina.html': 'navGasolina',
  'vehiculos.html': 'navGasolina',
  'bitacoras-combustible.html': 'navGasolina',
  'ajustes-combustible.html': 'navGasolina',
  'adquisiciones.html': 'navAdquisiciones',
  'requisicion.html': 'navAdquisiciones',
};

const MENU = `
<aside class="app-sidebar">
  <div class="sidebar-glow" aria-hidden="true"></div>
  <a class="sidebar-brand" href="podas.html">
    <span class="sidebar-mark" aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 64 64" fill="none">
        <path class="emblem-drop" d="M32 6C32 6 16 24 16 37a16 16 0 0 0 32 0C48 24 32 6 32 6Z" fill="url(#dropGrad)" />
        <path class="emblem-leaf-left" d="M32 48C32 34 21 25 11 23c2 15 10 23 21 25Z" fill="#d5ebd9" stroke="#3e7a58" stroke-width="1.5" stroke-linejoin="round"/>
        <path class="emblem-leaf-right" d="M32 48c0-13 10-21 21-23-2 14-10 21-21 23Z" fill="#fadbe4" stroke="#9e536b" stroke-width="1.5" stroke-linejoin="round"/>
        <circle class="emblem-blossom" cx="32" cy="24" r="4.2" fill="#fff7fa" stroke="#e593ab" stroke-width="1.6"/>
        <path d="M32 52V29" stroke="#2c5e45" stroke-width="2" stroke-linecap="round"/>
        <defs>
          <linearGradient id="dropGrad" x1="16" y1="6" x2="48" y2="53" gradientUnits="userSpaceOnUse">
            <stop stop-color="#fffcf7" stop-opacity="0.95"/>
            <stop offset="0.55" stop-color="#d5ebd9" stop-opacity="0.9"/>
            <stop offset="1" stop-color="#fadbe4" stop-opacity="0.9"/>
          </linearGradient>
        </defs>
      </svg>
    </span>
    <span class="sidebar-brand-text">
      <span class="sidebar-brand-title">Parques</span>
      <span class="sidebar-brand-sub">y Jardines</span>
    </span>
  </a>
  <button type="button" class="sidebar-brand-badge" title="Modo administrador" aria-label="Modo administrador">✿</button>

  <div class="sidebar-divider" aria-hidden="true">
    <svg viewBox="0 0 180 18" preserveAspectRatio="none">
      <path d="M0 9 Q 30 1, 60 9 T 120 9 T 180 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
  </div>

  <nav class="sidebar-menu" aria-label="Secciones">
    <a href="podas.html" class="sidebar-link" id="navPodas">
      <span class="nav-orb" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M12 20V11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
          <path d="M12 13C12 8 16 4.5 20.5 4C20 9 16.5 13 12 13Z" fill="#fadbe4" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M12 15C12 10 8 6.5 3.5 6C4 11 7.5 15 12 15Z" fill="#d5ebd9" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <circle cx="12" cy="7" r="2" fill="#f4bccd"/>
        </svg>
      </span>
      <span class="nav-label">Podas</span>
      <span class="nav-sparkle" aria-hidden="true">✿</span>
    </a>

    <a href="agua.html" class="sidebar-link" id="navAgua">
      <span class="nav-orb" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M12 3C12 3 6.5 10 6.5 14.2a5.5 5.5 0 0 0 11 0C17.5 10 12 3 12 3Z" fill="#d5ebd9" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M9.8 14.5a2.3 2.3 0 0 0 2.2 2.2" stroke="#fffcf7" stroke-width="1.7" stroke-linecap="round"/>
          <circle cx="17.5" cy="6.5" r="1.6" fill="#fadbe4"/>
        </svg>
      </span>
      <span class="nav-label">Pipas</span>
      <span class="nav-sparkle" aria-hidden="true">💧</span>
    </a>

    <a href="personal.html" class="sidebar-link" id="navPersonal">
      <span class="nav-orb" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <circle cx="9" cy="8" r="3" fill="#fadbe4" stroke="currentColor" stroke-width="1.5"/>
          <path d="M4.5 18.5c.6-2.8 2.6-4.2 4.5-4.2s3.9 1.4 4.5 4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="16.2" cy="8.4" r="2.2" fill="#d5ebd9" stroke="currentColor" stroke-width="1.4"/>
          <path d="M15 14.4c1.6.3 2.9 1.5 3.5 3.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        </svg>
      </span>
      <span class="nav-label">Personal</span>
      <span class="nav-sparkle" aria-hidden="true">✿</span>
    </a>

    <a href="gasolina.html" class="sidebar-link" id="navGasolina">
      <span class="nav-orb" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M12 3.5C12 3.5 7.2 9.2 7.2 13a4.8 4.8 0 0 0 9.6 0C16.8 9.2 12 3.5 12 3.5Z" fill="#d5ebd9" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M10.2 13.2a2 2 0 0 0 1.8 1.8" stroke="#fffcf7" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="16.8" cy="6.2" r="1.5" fill="#fadbe4"/>
        </svg>
      </span>
      <span class="nav-label">Gasolina</span>
      <span class="nav-sparkle" aria-hidden="true">💧</span>
    </a>

    <a href="adquisiciones.html" class="sidebar-link" id="navAdquisiciones">
      <span class="nav-orb" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M5 8.5h14l-1.2 9.2a2 2 0 0 1-2 1.7H8.2a2 2 0 0 1-2-1.7L5 8.5Z" fill="#fffcf7" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M9 8.4V7a3 3 0 0 1 6 0v1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <circle cx="12" cy="13.2" r="1.3" fill="#f4bccd"/>
        </svg>
      </span>
      <span class="nav-label">Adquisiciones</span>
      <span class="nav-sparkle" aria-hidden="true">🌿</span>
    </a>
  </nav>

  <div class="sidebar-foot">
    <div class="sidebar-garden-card">
      <div class="garden-card-waves" aria-hidden="true">
        <svg viewBox="0 0 200 36" preserveAspectRatio="none">
          <path d="M0 18 Q 35 6, 70 18 T 140 18 T 200 18 L 200 36 L 0 36 Z" fill="rgba(250, 219, 228, 0.45)"/>
          <path d="M0 24 Q 45 12, 90 24 T 180 24 L 200 24 L 200 36 L 0 36 Z" fill="rgba(213, 235, 217, 0.55)"/>
        </svg>
      </div>
      <span class="garden-badge">Valle de Santiago</span>
      <p>Cuidando árboles y agua</p>
    </div>
  </div>
</aside>`;

const mount = document.getElementById('appSidebarMount');
if (mount) {
  mount.outerHTML = MENU;
  const pagina = (location.pathname.split('/').pop() || 'podas.html').toLowerCase();
  const id = PAGINA_ACTIVA[pagina] || 'navPodas';
  const actual = document.getElementById(id);
  if (actual) {
    actual.classList.add('is-active');
    actual.setAttribute('aria-current', 'page');
  }
}

if (!document.querySelector('script[data-admin-mode]')) {
  const admin = document.createElement('script');
  admin.type = 'module';
  admin.src = 'admin-mode.js';
  admin.dataset.adminMode = '1';
  document.body.appendChild(admin);
}
