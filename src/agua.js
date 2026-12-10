import { bindCambioVista, montarCalendario } from './agenda-calendario.js';
import { initDatabase, getAllPipas, savePipa, deletePipa } from './db.js';
import { $, bindToast, botonesFila, esc, escTexto, fmtFecha, leerParametros, normalizarTexto, paginaVigente, showToast, soltarToast, todayISO, vigilarTexto } from './ui.js';

let registros = [];
let editando = null;
let soloLectura = false;
let calendario = { refrescar() {} };

const CAMPOS_PIPA = ['fecha', 'pipaUtilizada', 'cantidadViajes', 'direccion'];

function coincide(row, texto) {
  if (!texto) return true;
  const bolsa = [row.pipa_utilizada, row.direccion, row.nombre, row.observaciones]
    .join(' ')
    .toLowerCase();
  return bolsa.includes(texto);
}

function viajesTexto(row) {
  const viajes = parseInt(row.cantidad_viajes, 10);
  return Number.isFinite(viajes) && viajes > 0 ? String(viajes) : '—';
}

function pintar() {
  const texto = $('buscar').value.trim().toLowerCase();
  const visibles = registros.filter((row) => coincide(row, texto));
  $('total').textContent = String(visibles.length);
  const tabla = $('tabla');
  if (!visibles.length) {
    tabla.innerHTML = '<tr><td colspan="5" class="empty">No hay servicios con ese filtro.</td></tr>';
    return;
  }
  tabla.innerHTML = visibles.map((row) => `
    <tr>
      <td>${fmtFecha(row.fecha_solicitud)}</td>
      <td>${row.pipa_utilizada ? escTexto(row.pipa_utilizada) : '—'}</td>
      <td>${esc(viajesTexto(row))}</td>
      <td>${escTexto(row.direccion)}</td>
      <td class="acciones">${botonesFila(row.id)}</td>
    </tr>
  `).join('');
}

async function recargar() {
  registros = await getAllPipas();
  pintar();
  calendario.refrescar();
}

function filaDatos() {
  return {
    id: editando?.id,
    created_at: editando?.created_at,
    nombre: editando?.nombre || '',
    telefono: editando?.telefono || '',
    direccion: $('direccion').value,
    tipo_localidad: editando?.tipo_localidad || '',
    colonia_comunidad: editando?.colonia_comunidad || '',
    fecha_solicitud: $('fecha').value,
    observaciones: editando?.observaciones || '',
    pipa_utilizada: $('pipaUtilizada').value,
    cantidad_viajes: $('cantidadViajes').value,
  };
}

function exigir(datos) {
  if (!datos.fecha_solicitud) {
    showToast('error', 'Indica la fecha del servicio.');
    $('fecha').focus();
    return false;
  }
  if (!datos.pipa_utilizada.trim()) {
    showToast('error', 'Indica la pipa utilizada.');
    $('pipaUtilizada').focus();
    return false;
  }
  const viajes = parseInt(datos.cantidad_viajes, 10);
  if (!Number.isFinite(viajes) || viajes < 1) {
    showToast('error', 'La cantidad de viajes debe ser al menos 1.');
    $('cantidadViajes').focus();
    return false;
  }
  if (!datos.direccion.trim()) {
    showToast('error', 'Indica la dirección.');
    $('direccion').focus();
    return false;
  }
  return true;
}

function modoEdicion(activo) {
  $('formTitle').textContent = activo ? 'Editar servicio de pipa' : 'Nuevo servicio de pipa';
  $('btnGuardar').textContent = activo ? 'Guardar cambios' : 'Guardar servicio';
}

function aplicarLectura(activo) {
  soloLectura = activo;
  $('modalPipa').classList.toggle('is-detalle', activo);
  CAMPOS_PIPA.forEach((id) => {
    $(id).disabled = activo;
  });
  $('btnEditarDetalle').classList.toggle('hidden', !activo);
  if (activo) $('formTitle').textContent = 'Detalle del servicio';
}

function limpiar() {
  editando = null;
  aplicarLectura(false);
  $('formPipa').reset();
  $('fecha').value = todayISO();
  $('cantidadViajes').value = '1';
  modoEdicion(false);
}

function llenar(row) {
  editando = row;
  $('fecha').value = row.fecha_solicitud || todayISO();
  $('pipaUtilizada').value = normalizarTexto(row.pipa_utilizada, true);
  const viajes = parseInt(row.cantidad_viajes, 10);
  $('cantidadViajes').value = Number.isFinite(viajes) && viajes > 0 ? String(viajes) : '';
  $('direccion').value = normalizarTexto(row.direccion, true);
  modoEdicion(true);
}

function abrir(row, detalle = false) {
  if (row) llenar(row);
  else limpiar();
  aplicarLectura(Boolean(row) && detalle);
  const modal = $('modalPipa');
  if (!modal.open) modal.showModal();
  if (!soloLectura) $('fecha').focus();
}

function cerrar() {
  const modal = $('modalPipa');
  if (modal.open) modal.close();
}

function limpiarEnlace() {
  const url = new URL(location.href);
  if (!url.searchParams.has('id')) return;
  url.searchParams.delete('id');
  url.searchParams.delete('pedirFecha');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

export async function iniciar() {
  if (!paginaVigente('agua')) return;
  editando = null;
  bindToast();
  ['pipaUtilizada', 'direccion'].forEach((id) => vigilarTexto($(id)));
  vigilarTexto($('buscar'));
  $('buscar').addEventListener('input', pintar);
  calendario = montarCalendario({
    tipo: 'pipa',
    leerRegistros: () => registros,
    abrirRegistro: (id) => {
      const row = registros.find((item) => item.id === id);
      if (row) abrir(row);
    },
    verRegistro: (id) => {
      const row = registros.find((item) => item.id === id);
      if (row) abrir(row, true);
    },
  });
  const vista = bindCambioVista();
  if (leerParametros().get('estatus')) vista.mostrarRegistros();
  $('btnNueva').addEventListener('click', () => abrir(null));
  $('btnEditarDetalle').addEventListener('click', () => {
    aplicarLectura(false);
    modoEdicion(true);
    $('fecha').focus();
  });
  $('btnCerrar').addEventListener('click', cerrar);
  $('btnCancelar').addEventListener('click', cerrar);
  $('btnLimpiar').addEventListener('click', limpiar);
  $('modalPipa').addEventListener('cancel', (event) => event.preventDefault());
  $('modalPipa').addEventListener('close', () => {
    soltarToast();
    limpiarEnlace();
    pintar();
  });

  $('formPipa').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (soloLectura) return;
    const datos = filaDatos();
    if (!exigir(datos)) return;
    const eraEdicion = Boolean(editando);
    $('btnGuardar').disabled = true;
    try {
      await savePipa(datos);
      cerrar();
      showToast('ok', eraEdicion ? 'Cambios guardados.' : 'Servicio guardado.');
      await recargar();
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo guardar el servicio.');
    } finally {
      $('btnGuardar').disabled = false;
    }
  });

  $('tabla').addEventListener('click', async (event) => {
    const ver = event.target.closest('[data-ver]');
    if (ver) {
      const row = registros.find((item) => item.id === ver.dataset.ver);
      if (row) abrir(row, true);
      return;
    }
    const editar = event.target.closest('[data-editar]');
    if (editar) {
      const row = registros.find((item) => item.id === editar.dataset.editar);
      if (row) abrir(row);
      return;
    }
    const eliminar = event.target.closest('[data-eliminar]');
    if (!eliminar) return;
    const row = registros.find((item) => item.id === eliminar.dataset.eliminar);
    if (!row) return;
    const quien = normalizarTexto(row.pipa_utilizada || row.direccion, true);
    const ok = confirm(`¿ELIMINAR EL SERVICIO DE ${quien}? ESTA ACCIÓN NO SE PUEDE DESHACER.`);
    if (!ok) return;
    await deletePipa(row.id);
    showToast('ok', 'Servicio eliminado.');
    await recargar();
  });

  try {
    await initDatabase();
    if (!paginaVigente('agua')) return;
    await recargar();
    if (!paginaVigente('agua')) return;
    const id = leerParametros().get('id');
    if (!id) return;
    const row = registros.find((item) => item.id === id);
    if (row) abrir(row);
    else showToast('error', 'No se encontró ese servicio.');
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudieron abrir los servicios de pipa.');
  }
}

iniciar();
