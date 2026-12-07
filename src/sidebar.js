const PAGINA_ACTIVA = {
  'index.html': 'navPodas',
  '': 'navPodas',
  'podas.html': 'navPodas',
  'poda.html': 'navPodas',
  'agua.html': 'navAgua',
  'pipa.html': 'navAgua',
  'calendario.html': 'navCalendario',
};

const MENU = `
<aside class="app-sidebar">
  <a class="sidebar-brand" href="podas.html">
    <span class="sidebar-mark" aria-hidden="true">
      <svg width="34" height="34" viewBox="0 0 48 48">
        <path d="M24 42c0-16 9-26 20-30-3 16-10 26-20 30z" fill="#F6D5DE"/>
        <path d="M24 42C24 24 13 12 4 8c3 18 10 28 20 34z" fill="#E7F4EA"/>
        <path d="M24 40V14" fill="none" stroke="#2C5E45" stroke-width="1.7" stroke-linecap="round"/>
      </svg>
    </span>
    <span class="sidebar-brand-text">
      <span class="sidebar-brand-title">PARQUES</span>
      <span class="sidebar-brand-sub">Y JARDINES</span>
    </span>
  </a>
  <nav class="sidebar-menu" aria-label="Secciones">
    <a href="podas.html" class="sidebar-link" id="navPodas">PODAS</a>
    <a href="agua.html" class="sidebar-link" id="navAgua">PIPAS</a>
    <a href="calendario.html" class="sidebar-link" id="navCalendario">CALENDARIO</a>
  </nav>
  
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
