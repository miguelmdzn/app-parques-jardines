import { $, esc, escTexto, fmtFecha, todayISO } from './ui.js';

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const DIAS = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

function isoDe(fecha) {
  const dos = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function claseEstatus(estatus) {
  if (estatus === 'Programado') return 'programado';
  if (estatus === 'Realizado') return 'realizado';
  return 'pendiente';
}

export function montarCalendario({ tipo, leerRegistros, abrirRegistro }) {
  const raiz = $('vistaAgenda');
  if (!raiz || raiz.dataset.listo === '1') {
    return { refrescar() {} };
  }
  raiz.dataset.listo = '1';

  let cursor = new Date();
  let seleccion = todayISO();

  function eventos() {
    return leerRegistros().map((row) => {
      const programada = String(row.fecha_programada || '').trim();
      const base = tipo === 'poda' ? row.fecha_recepcion : row.fecha_solicitud;
      const fecha = programada || base;
      if (!fecha) return null;
      return {
        id: row.id,
        titulo: tipo === 'poda' ? row.nombre_solicitante : row.nombre,
        detalle: tipo === 'poda' ? row.direccion : (row.colonia_comunidad || row.direccion),
        estatus: row.estatus,
        fecha,
        enRecepcion: !programada,
      };
    }).filter(Boolean);
  }

  function pintarDia(lista) {
    const items = lista.filter((item) => item.fecha === seleccion);
    $('tituloDia').textContent = fmtFecha(seleccion);
    $('resumenDia').textContent = items.length ? `${items.length} en este día` : 'Nada anotado en este día';
    const caja = $('listaDia');
    if (!items.length) {
      caja.innerHTML = '<p class="empty">Elige otro día o registra una fecha programada.</p>';
      return;
    }
    caja.innerHTML = items.map((item) => `
      <button type="button" class="mini-item" data-abrir="${esc(item.id)}">
        <strong>${escTexto(item.titulo)}</strong>
        <span>${escTexto(item.detalle || '')}</span>
        <span>${esc(item.estatus)}${item.enRecepcion ? ' · fecha de recepción' : ''}</span>
      </button>
    `).join('');
  }

  function pintarPendientes(lista) {
    const items = lista.filter((item) => item.estatus === 'Pendiente' && item.enRecepcion);
    const caja = $('listaPendientes');
    if (!items.length) {
      caja.innerHTML = '<p class="empty">No hay pendientes sin fecha programada.</p>';
      return;
    }
    caja.innerHTML = items.map((item) => `
      <button type="button" class="mini-item" data-abrir="${esc(item.id)}">
        <strong>${escTexto(item.titulo)}</strong>
        <span>Recibida ${fmtFecha(item.fecha)}</span>
      </button>
    `).join('');
  }

  function pintarMes() {
    const lista = eventos();
    const anio = cursor.getFullYear();
    const mes = cursor.getMonth();
    $('tituloMes').textContent = `${MESES[mes]} ${anio}`;
    const inicio = (new Date(anio, mes, 1).getDay() + 6) % 7;
    const hoy = todayISO();
    const celdas = DIAS.map((dia) => `<div class="cal-dow">${dia}</div>`);

    for (let i = 0; i < 42; i += 1) {
      const fecha = new Date(anio, mes, 1 - inicio + i);
      const iso = isoDe(fecha);
      const delMes = fecha.getMonth() === mes;
      const items = lista.filter((item) => item.fecha === iso);
      const chips = items.slice(0, 3).map((item) => `
        <button type="button" class="cal-chip ${claseEstatus(item.estatus)}" data-abrir="${esc(item.id)}">
          ${escTexto(item.titulo)}
        </button>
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

    $('calendario').innerHTML = celdas.join('');
    pintarDia(lista);
    pintarPendientes(lista);
  }

  function moverMes(delta) {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1);
    pintarMes();
  }

  function elegirDia(dia) {
    if (!dia) return;
    seleccion = dia.dataset.fecha;
    const fecha = new Date(`${seleccion}T12:00:00`);
    if (fecha.getMonth() !== cursor.getMonth() || fecha.getFullYear() !== cursor.getFullYear()) {
      cursor = new Date(fecha.getFullYear(), fecha.getMonth(), 1);
    }
    pintarMes();
  }

  $('mesAnterior').addEventListener('click', () => moverMes(-1));
  $('mesSiguiente').addEventListener('click', () => moverMes(1));
  $('mesHoy').addEventListener('click', () => {
    cursor = new Date();
    seleccion = todayISO();
    pintarMes();
  });
  $('calendario').addEventListener('click', (event) => {
    const abrir = event.target.closest('[data-abrir]');
    if (abrir) {
      event.stopPropagation();
      abrirRegistro(abrir.dataset.abrir);
      return;
    }
    elegirDia(event.target.closest('[data-fecha]'));
  });
  $('calendario').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    elegirDia(event.target.closest('[data-fecha]'));
  });
  $('listaDia').addEventListener('click', (event) => {
    const abrir = event.target.closest('[data-abrir]');
    if (abrir) abrirRegistro(abrir.dataset.abrir);
  });
  $('listaPendientes').addEventListener('click', (event) => {
    const abrir = event.target.closest('[data-abrir]');
    if (abrir) abrirRegistro(abrir.dataset.abrir);
  });

  return { refrescar: pintarMes };
}

export function bindCambioVista() {
  const btn = $('btnVista');
  const agenda = $('vistaAgenda');
  const registros = $('vistaRegistros');
  const texto = $('btnVistaTexto');
  let enAgenda = true;

  function aplicar() {
    agenda.classList.toggle('hidden', !enAgenda);
    registros.classList.toggle('hidden', enAgenda);
    texto.textContent = enAgenda ? 'Registros' : 'Agenda';
    btn.classList.toggle('is-regreso', !enAgenda);
    btn.setAttribute('aria-pressed', enAgenda ? 'false' : 'true');
  }

  btn.addEventListener('click', () => {
    enAgenda = !enAgenda;
    aplicar();
  });
  aplicar();

  return {
    mostrarRegistros() {
      enAgenda = false;
      aplicar();
    },
  };
}
