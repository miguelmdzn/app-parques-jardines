import { deleteRequisicion, getAllRequisiciones, initDatabase } from './db.js';
import { TablePaginator } from './table-pagination.js';
import { $, bindToast, botonesFila, dinero, esc, fmtFecha, paginaVigente, showToast, soltarToast, vigilarTexto } from './ui.js';

let paginator = null;
let todas = [];
let detalleId = '';

function coincide(fila, texto) {
  if (!texto) return true;
  const bolsa = [fila.proveedor, fila.no_partida, fila.no_prov, fila.objetivo, fila.elaboro, fila.lugar]
    .join(' ')
    .toLowerCase();
  return bolsa.includes(texto);
}

function visibles() {
  const texto = $('buscarRequi').value.trim().toLowerCase();
  return todas.filter((fila) => coincide(fila, texto));
}

function pintar() {
  const lista = visibles();
  $('total').textContent = String(lista.length);
  $('lblTotalRequi').textContent = lista.length === 1 ? '1 requisición' : `${lista.length} requisiciones`;
  const pagina = paginator.getCurrentSlice(lista);
  if (pagina.length === 0) {
    $('tablaRequi').innerHTML = '<tr><td colspan="6" class="empty">No hay requisiciones. Agrega una nueva.</td></tr>';
    paginator.update(lista.length);
    return;
  }
  $('tablaRequi').innerHTML = pagina.map((fila) => `
    <tr>
      <td>${esc(fmtFecha(fila.fecha))}</td>
      <td>${esc(fila.proveedor || '—')}</td>
      <td>${esc(fila.no_partida || '—')}</td>
      <td title="${esc(fila.objetivo || '')}">${esc(fila.objetivo || '—')}</td>
      <td>${esc(dinero(fila.total))}</td>
      <td class="acciones">${botonesFila(fila.id)}</td>
    </tr>
  `).join('');
  paginator.update(lista.length);
}

function lineaDetalle(etiqueta, valor) {
  return `<p><strong>${esc(etiqueta)}:</strong> ${esc(valor || '—')}</p>`;
}

function abrirDetalle(fila) {
  detalleId = fila.id;
  const partidas = (fila.lineas || []).filter((linea) =>
    [linea.cantidad, linea.unidad, linea.descripcion, linea.unitario, linea.importe]
      .some((parte) => String(parte || '').trim()));
  const tabla = partidas.length
    ? `<div class="table-wrap"><table><thead><tr><th>Cant.</th><th>Unidad</th><th>Descripción</th><th>P. unitario</th><th>Importe</th></tr></thead><tbody>
        ${partidas.map((linea) => `<tr>
          <td>${esc(linea.cantidad)}</td>
          <td>${esc(linea.unidad)}</td>
          <td>${esc(linea.descripcion)}</td>
          <td>${esc(linea.unitario)}</td>
          <td>${esc(linea.importe)}</td>
        </tr>`).join('')}
      </tbody></table></div>`
    : '<p>Sin partidas.</p>';
  $('detalleRequiCuerpo').innerHTML = [
    lineaDetalle('Fecha', fmtFecha(fila.fecha)),
    lineaDetalle('Proveedor', fila.proveedor),
    lineaDetalle('Dirección', fila.direccion),
    lineaDetalle('Lugar de entrega', fila.lugar),
    lineaDetalle('Aut. presupuestal', fila.aut_presupuestal),
    lineaDetalle('No. partida', fila.no_partida),
    lineaDetalle('No. prov. municipal', fila.no_prov),
    lineaDetalle('Objetivo', fila.objetivo),
    lineaDetalle('Elaboró', fila.elaboro),
    lineaDetalle('Autorizó departamento', fila.autorizo_dep),
    lineaDetalle('Autorizó adquisiciones', fila.autorizo_adq),
    lineaDetalle('DAP', fila.dap ? 'Sí' : 'No'),
    lineaDetalle('Subtotal', dinero(fila.subtotal)),
    lineaDetalle('IVA', dinero(fila.iva)),
    ...(fila.dap ? [] : [
      lineaDetalle('Ret ISR', dinero(fila.ret_isr)),
      lineaDetalle('Ret Cedular', dinero(fila.red_cedular)),
    ]),
    lineaDetalle('Total', dinero(fila.total)),
  ].join('') + tabla;
  $('btnEditarDetalle').href = `requisicion.html?id=${encodeURIComponent(fila.id)}`;
  $('modalDetalleRequi').showModal();
}

function cerrarDetalle() {
  detalleId = '';
  $('modalDetalleRequi')?.close();
}

async function recargar() {
  todas = await getAllRequisiciones();
  pintar();
}

export async function iniciar() {
  if (!paginaVigente('adquisiciones')) return;
  paginator?.destroy();
  detalleId = '';
  bindToast();
  vigilarTexto($('buscarRequi'));
  paginator = new TablePaginator({
    containerId: 'tablePagination',
    onPageChange: () => pintar(),
    storageKey: 'paginator_requisiciones',
  });
  $('buscarRequi').addEventListener('input', () => {
    paginator.currentPage = 1;
    pintar();
  });
  $('btnCerrarDetalle')?.addEventListener('click', cerrarDetalle);
  $('btnCerrarDetalleX')?.addEventListener('click', cerrarDetalle);
  $('modalDetalleRequi')?.addEventListener('close', () => {
    soltarToast();
    detalleId = '';
  });
  $('tablaRequi').addEventListener('click', async (event) => {
    const ver = event.target.closest('[data-ver]');
    if (ver) {
      const fila = todas.find((item) => item.id === ver.dataset.ver);
      if (fila) abrirDetalle(fila);
      return;
    }
    const editar = event.target.closest('[data-editar]');
    if (editar) {
      const enlace = document.createElement('a');
      enlace.href = `requisicion.html?id=${encodeURIComponent(editar.dataset.editar)}`;
      enlace.hidden = true;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      return;
    }
    const eliminar = event.target.closest('[data-eliminar]');
    if (!eliminar) return;
    const fila = todas.find((item) => item.id === eliminar.dataset.eliminar);
    if (!fila) return;
    const nombre = fila.proveedor || 'esta requisición';
    if (!window.confirm(`¿Borrar ${nombre}? Esta acción no se puede deshacer.`)) return;
    try {
      await deleteRequisicion(fila.id);
      if (detalleId === fila.id) cerrarDetalle();
      showToast('ok', 'Requisición borrada.');
      await recargar();
    } catch (err) {
      showToast('error', err?.message || 'No se pudo borrar la requisición.');
    }
  });
  try {
    await initDatabase();
    if (!paginaVigente('adquisiciones')) return;
    await recargar();
  } catch (err) {
    showToast('error', err?.message || 'No se pudieron cargar las requisiciones.');
  }
}

iniciar();
