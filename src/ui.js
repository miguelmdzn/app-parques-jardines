export const $ = (id) => document.getElementById(id);

const ICONO_OJO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
const ICONO_LAPIZ = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"></path></svg>';
const ICONO_BASURA = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';

export function botonesFila(id) {
  const valor = esc(id);
  return `
    <button class="btn btn-icon" type="button" data-ver="${valor}" aria-label="Ver detalle">${ICONO_OJO}</button>
    <button class="btn btn-icon" type="button" data-editar="${valor}" aria-label="Editar">${ICONO_LAPIZ}</button>
    <button class="btn btn-icon btn-icon-danger" type="button" data-eliminar="${valor}" aria-label="Eliminar">${ICONO_BASURA}</button>
  `;
}

export function iconoTabla(tipo) {
  if (tipo === 'eliminar') return ICONO_BASURA;
  if (tipo === 'editar') return ICONO_LAPIZ;
  return ICONO_OJO;
}

export function todayISO() {
  const fecha = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export function dinero(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
}

export function cantidadTexto(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('es-MX', { maximumFractionDigits: 2 });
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

export function normalizarTexto(value, recortarFinal = false) {
  let texto = String(value ?? '')
    .toUpperCase()
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ');
  if (recortarFinal) texto = texto.replace(/\s+$/, '');
  return texto;
}

export function escTexto(value) {
  return esc(normalizarTexto(value, true));
}

function aplicarTexto(input, recortarFinal) {
  const antes = input.value;
  const inicio = input.selectionStart;
  const fin = input.selectionEnd;
  const siguiente = normalizarTexto(antes, recortarFinal);
  if (siguiente === antes) return;
  input.value = siguiente;
  if (inicio == null || document.activeElement !== input) return;
  const nuevoInicio = normalizarTexto(antes.slice(0, inicio)).length;
  const nuevoFin = normalizarTexto(antes.slice(0, fin ?? inicio)).length;
  input.setSelectionRange(
    Math.min(nuevoInicio, siguiente.length),
    Math.min(nuevoFin, siguiente.length),
  );
}

export function vigilarTexto(input) {
  if (!input) return;
  input.addEventListener('input', () => aplicarTexto(input, false));
  input.addEventListener('blur', () => aplicarTexto(input, true));
}

function normalizarSaltos(value, recortarFinal = false) {
  const lineas = String(value ?? '')
    .toUpperCase()
    .split('\n')
    .map((linea, indice) => {
      let texto = linea.replace(/[ \t]{2,}/g, ' ');
      if (indice === 0) texto = texto.replace(/^[ \t]+/, '');
      if (recortarFinal) texto = texto.replace(/[ \t]+$/, '');
      return texto;
    });
  const texto = lineas.join('\n');
  return recortarFinal ? texto.replace(/\n+$/, '') : texto;
}

function aplicarSaltos(input, recortarFinal) {
  const antes = input.value;
  const inicio = input.selectionStart;
  const fin = input.selectionEnd;
  const siguiente = normalizarSaltos(antes, recortarFinal);
  if (siguiente === antes) return;
  input.value = siguiente;
  if (inicio == null || document.activeElement !== input) return;
  const nuevoInicio = normalizarSaltos(antes.slice(0, inicio)).length;
  const nuevoFin = normalizarSaltos(antes.slice(0, fin ?? inicio)).length;
  input.setSelectionRange(
    Math.min(nuevoInicio, siguiente.length),
    Math.min(nuevoFin, siguiente.length),
  );
}

export function vigilarTextoSaltos(input) {
  if (!input) return;
  input.addEventListener('input', () => aplicarSaltos(input, false));
  input.addEventListener('blur', () => aplicarSaltos(input, true));
}

export function claseEstatus(estatus) {
  const texto = String(estatus || '').toLowerCase();
  if (texto === 'programado') return 'estatus-programado';
  if (texto === 'realizado') return 'estatus-realizado';
  return 'estatus-pendiente';
}

export function etiquetaLocalidad(row) {
  const lugar = normalizarTexto(row?.colonia_comunidad || '', true);
  if (row?.tipo_localidad === 'Comunidad') return lugar || 'COMUNIDAD';
  return lugar ? `CABECERA · ${lugar}` : 'CABECERA MUNICIPAL';
}

let toastTimer = null;

export function showToast(tipo, mensaje) {
  const toast = $('toast');
  const texto = $('toastMessage');
  if (!toast || !texto) return;
  const abierto = document.querySelector('dialog[open]');
  if (abierto && toast.parentElement !== abierto) abierto.appendChild(toast);
  texto.textContent = mensaje;
  toast.classList.remove('hidden', 'toast-error', 'toast-ok');
  toast.classList.add(tipo === 'error' ? 'toast-error' : 'toast-ok');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 4200);
}

export function bindToast() {
  const btn = $('toastClose');
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', () => $('toast')?.classList.add('hidden'));
}

export function soltarToast() {
  const toast = $('toast');
  if (toast && toast.parentElement !== document.body) document.body.appendChild(toast);
}

export function leerParametros() {
  return new URLSearchParams(location.search);
}

export function paginaVigente(nombre) {
  const actual = document.body?.dataset.pagina;
  return !actual || actual === nombre;
}

export function actualizarResumenEstatus(registros) {
  const conteo = { Pendiente: 0, Programado: 0, Realizado: 0 };
  for (const row of registros) {
    if (row.estatus in conteo) conteo[row.estatus] += 1;
  }
  const map = {
    statPendiente: conteo.Pendiente,
    statProgramado: conteo.Programado,
    statRealizado: conteo.Realizado,
  };
  for (const [id, val] of Object.entries(map)) {
    const el = $(id);
    if (el) el.textContent = String(val);
  }
  const activo = $('filtroEstatus')?.value || '';
  document.querySelectorAll('[data-quick-status]').forEach((btn) => {
    btn.classList.toggle('is-active-filter', btn.dataset.quickStatus === activo);
  });
}

export function bindResumenRapido(onFilterChange) {
  document.querySelectorAll('[data-quick-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const select = $('filtroEstatus');
      if (!select) return;
      const target = btn.dataset.quickStatus;
      select.value = select.value === target ? '' : target;
      const activo = select.value;
      document.querySelectorAll('[data-quick-status]').forEach((item) => {
        item.classList.toggle('is-active-filter', item.dataset.quickStatus === activo);
      });
      requestAnimationFrame(() => requestAnimationFrame(onFilterChange));
    });
  });
}
