export const $ = (id) => document.getElementById(id);

export function todayISO() {
  const fecha = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function fmtFecha(iso) {
  if (!iso) return '—';
  const [anio, mes, dia] = String(iso).split('-');
  if (!anio || !mes || !dia) return String(iso);
  return `${dia}/${mes}/${anio}`;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"]/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  }[c]));
}

export function claseEstatus(estatus) {
  const texto = String(estatus || '').toLowerCase();
  if (texto === 'programado') return 'estatus-programado';
  if (texto === 'realizado') return 'estatus-realizado';
  return 'estatus-pendiente';
}

export function etiquetaLocalidad(row) {
  const lugar = String(row?.colonia_comunidad || '').trim();
  if (row?.tipo_localidad === 'Comunidad') return lugar || 'Comunidad';
  return lugar ? `Cabecera · ${lugar}` : 'Cabecera municipal';
}

let toastTimer = null;

export function showToast(tipo, mensaje) {
  const toast = $('toast');
  const texto = $('toastMessage');
  if (!toast || !texto) return;
  texto.textContent = mensaje;
  toast.classList.remove('hidden', 'toast-error', 'toast-ok');
  toast.classList.add(tipo === 'error' ? 'toast-error' : 'toast-ok');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 4200);
}

export function bindToast() {
  $('toastClose')?.addEventListener('click', () => $('toast')?.classList.add('hidden'));
}

export function leerParametros() {
  return new URLSearchParams(location.search);
}
