import { initDatabase, getAllPodas, getAllPipas } from './db.js';
import { $, bindToast, esc, fmtFecha, showToast, todayISO } from './ui.js';

function contar(rows, estatus) {
  return rows.filter((row) => row.estatus === estatus).length;
}

function proximas(podas, pipas) {
  const hoy = todayISO();
  const items = [
    ...podas.filter((row) => row.fecha_programada && row.estatus !== 'Realizado').map((row) => ({
      tipo: 'Poda',
      href: `podas.html?id=${encodeURIComponent(row.id)}`,
      titulo: row.nombre_solicitante,
      detalle: row.direccion,
      fecha: row.fecha_programada,
    })),
    ...pipas.filter((row) => row.fecha_programada && row.estatus !== 'Realizado').map((row) => ({
      tipo: 'Pipa',
      href: `agua.html?id=${encodeURIComponent(row.id)}`,
      titulo: row.nombre,
      detalle: row.colonia_comunidad || row.direccion,
      fecha: row.fecha_programada,
    })),
  ];
  items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo, 'es'));
  return items.slice(0, 8).map((item) => {
    let marca = 'Próxima';
    if (item.fecha < hoy) marca = 'Atrasada';
    else if (item.fecha === hoy) marca = 'Hoy';
    return { ...item, marca };
  });
}

function pintarProximas(items) {
  const caja = $('listaProximas');
  if (!items.length) {
    caja.innerHTML = '<p class="empty">Cuando programes una poda o una pipa, la fecha aparecerá aquí.</p>';
    return;
  }
  caja.innerHTML = items.map((item) => `
    <a class="list-item" href="${item.href}">
      <span>
        <strong>${esc(item.tipo)} · ${esc(item.titulo)}</strong>
        <span>${esc(item.detalle || 'Sin dirección')}</span>
      </span>
      <span>
        <strong>${fmtFecha(item.fecha)}</strong>
        <span>${esc(item.marca)}</span>
      </span>
    </a>
  `).join('');
}

async function iniciar() {
  bindToast();
  try {
    await initDatabase();
    const [podas, pipas] = await Promise.all([getAllPodas(), getAllPipas()]);
    $('nPodasPendientes').textContent = String(contar(podas, 'Pendiente'));
    $('nPodasProgramadas').textContent = String(contar(podas, 'Programado'));
    $('nPipasPendientes').textContent = String(contar(pipas, 'Pendiente'));
    $('nPipasProgramadas').textContent = String(contar(pipas, 'Programado'));
    pintarProximas(proximas(podas, pipas));
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudieron cargar los registros.');
  }
}

iniciar();
