import { initDatabase, getAllPodas, getAllPipas } from './db.js';
import { $, bindToast, esc, escTexto, fmtFecha, showToast, todayISO } from './ui.js';

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const DIAS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

let cursor = new Date();
let seleccion = todayISO();
let eventos = [];

function isoDe(fecha) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function armarEventos(podas, pipas) {
  const lista = [];
  for (const row of podas) {
    const fecha = row.fecha_programada || row.fecha_recepcion;
    if (!fecha) continue;
    lista.push({
      id: row.id,
      tipo: 'poda',
      etiqueta: 'Poda',
      titulo: row.nombre_solicitante,
      detalle: row.direccion,
      estatus: row.estatus,
      fecha,
      enRecepcion: !row.fecha_programada,
      href: `podas.html?id=${encodeURIComponent(row.id)}`,
    });
  }
  for (const row of pipas) {
    const fecha = row.fecha_programada || row.fecha_solicitud;
    if (!fecha) continue;
    lista.push({
      id: row.id,
      tipo: 'pipa',
      etiqueta: 'Pipa',
      titulo: row.nombre,
      detalle: row.colonia_comunidad || row.direccion,
      estatus: row.estatus,
      fecha,
      enRecepcion: !row.fecha_programada,
      href: `agua.html?id=${encodeURIComponent(row.id)}`,
    });
  }
  return lista;
}

function visibles() {
  const filtro = $('filtroTipo').value;
  return eventos.filter((item) => filtro === 'todas' || item.tipo === filtro);
}

function claseEstatus(estatus) {
  if (estatus === 'Programado') return 'programado';
  if (estatus === 'Realizado') return 'realizado';
  return 'pendiente';
}

function pintarDia() {
  const items = visibles().filter((item) => item.fecha === seleccion);
  $('tituloDia').textContent = fmtFecha(seleccion);
  $('resumenDia').textContent = items.length ? `${items.length} en este día` : 'Nada anotado en este día';
  const caja = $('listaDia');
  if (!items.length) {
    caja.innerHTML = '<p class="empty">Elige otro día o registra una fecha programada.</p>';
    return;
  }
  caja.innerHTML = items.map((item) => `
    <a class="mini-item" href="${item.href}">
      <strong>${esc(item.etiqueta)} · ${escTexto(item.titulo)}</strong>
      <span>${escTexto(item.detalle || '')}</span>
      <span>${esc(item.estatus)}${item.enRecepcion ? ' · fecha de recepción' : ''}</span>
    </a>
  `).join('');
}

function pintarPendientes() {
  const items = visibles().filter((item) => item.estatus === 'Pendiente' && item.enRecepcion);
  const caja = $('listaPendientes');
  if (!items.length) {
    caja.innerHTML = '<p class="empty">No hay pendientes sin fecha programada.</p>';
    return;
  }
  caja.innerHTML = items.map((item) => `
    <a class="mini-item" href="${item.href}">
      <strong>${esc(item.etiqueta)} · ${escTexto(item.titulo)}</strong>
      <span>Recibida ${fmtFecha(item.fecha)}</span>
    </a>
  `).join('');
}

function pintarMes() {
  const anio = cursor.getFullYear();
  const mes = cursor.getMonth();
  $('tituloMes').textContent = `${MESES[mes]} ${anio}`;
  const primero = new Date(anio, mes, 1);
  const inicio = (primero.getDay() + 6) % 7;
  const rejilla = $('calendario');
  const hoy = todayISO();
  const celdas = DIAS.map((dia) => `<div class="cal-dow">${dia}</div>`);

  for (let i = 0; i < 42; i += 1) {
    const fecha = new Date(anio, mes, 1 - inicio + i);
    const iso = isoDe(fecha);
    const delMes = fecha.getMonth() === mes;
    const items = visibles().filter((item) => item.fecha === iso);
    const chips = items.slice(0, 3).map((item) => `
      <a class="cal-chip ${claseEstatus(item.estatus)}" href="${item.href}">
        <i class="dot-${item.tipo}"></i>${esc(item.etiqueta)} ${escTexto(item.titulo)}
      </a>
    `).join('');
    const extra = items.length > 3 ? `<span class="cal-more">+${items.length - 3} más</span>` : '';
    celdas.push(`
      <div class="cal-day ${delMes ? '' : 'is-out'} ${iso === hoy ? 'is-today' : ''} ${iso === seleccion ? 'is-selected' : ''}" data-fecha="${iso}" tabindex="0">
        <span class="cal-num">${fecha.getDate()}</span>
        ${chips}
        ${extra}
      </div>
    `);
  }
  rejilla.innerHTML = celdas.join('');
  pintarDia();
  pintarPendientes();
}

function moverMes(delta) {
  cursor = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
  pintarMes();
}

async function iniciar() {
  bindToast();
  cursor = new Date();
  $('mesAnterior').addEventListener('click', () => moverMes(-1));
  $('mesSiguiente').addEventListener('click', () => moverMes(1));
  $('mesHoy').addEventListener('click', () => {
    cursor = new Date();
    seleccion = todayISO();
    pintarMes();
  });
  $('filtroTipo').addEventListener('change', pintarMes);
  function elegirDia(dia) {
    if (!dia) return;
    seleccion = dia.dataset.fecha;
    const fecha = new Date(`${seleccion}T12:00:00`);
    if (fecha.getMonth() !== cursor.getMonth() || fecha.getFullYear() !== cursor.getFullYear()) {
      cursor = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
    }
    pintarMes();
  }
  $('calendario').addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    elegirDia(event.target.closest('[data-fecha]'));
  });
  $('calendario').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.target.closest('a')) return;
    elegirDia(event.target.closest('[data-fecha]'));
  });

  try {
    await initDatabase();
    const [podas, pipas] = await Promise.all([getAllPodas(), getAllPipas()]);
    eventos = armarEventos(podas, pipas);
    pintarMes();
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudo abrir el calendario.');
  }
}

iniciar();
