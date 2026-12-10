import { bindCambioVista, montarCalendario } from './agenda-calendario.js';
import { initDatabase, getAllPodas, savePoda, deletePoda } from './db.js';
import { $, actualizarResumenEstatus, bindResumenRapido, bindToast, botonesFila, claseEstatus, esc, escTexto, fmtFecha, leerParametros, normalizarTexto, paginaVigente, showToast, soltarToast, todayISO, vigilarTexto } from './ui.js';

let registros = [];
let editando = null;
let soloLectura = false;
let calendario = { refrescar() {} };

const CAMPOS_PODA = ['nombre', 'telefono', 'permiso', 'direccion', 'tipoLocalidad', 'colonia', 'tipoServicio', 'cantidad', 'fechaRecepcion', 'estatus', 'fechaProgramada', 'observaciones'];

function coincide(row, texto) {
  if (!texto) return true;
  const bolsa = [row.nombre_solicitante, row.telefono, row.direccion, row.tipo_localidad, row.colonia_comunidad, row.tipo_servicio, row.numero_permiso, row.observaciones]
    .join(' ')
    .toLowerCase();
  return bolsa.includes(texto);
}

function pintar() {
  const texto = $('buscar').value.trim().toLowerCase();
  const estatus = $('filtroEstatus').value;
  actualizarResumenEstatus(registros);
  const visibles = registros.filter((row) => (!estatus || row.estatus === estatus) && coincide(row, texto));
  $('total').textContent = String(visibles.length);
  const tabla = $('tabla');
  if (!visibles.length) {
    tabla.innerHTML = '<tr><td colspan="11" class="empty">No hay solicitudes con ese filtro.</td></tr>';
    return;
  }
  tabla.innerHTML = visibles.map((row) => `
    <tr>
      <td>${escTexto(row.nombre_solicitante)}</td>
      <td>${row.telefono ? escTexto(row.telefono) : '—'}</td>
      <td>${escTexto(row.direccion)}</td>
      <td>${row.colonia_comunidad ? escTexto(row.colonia_comunidad) : '—'}</td>
      <td>${escTexto(row.tipo_servicio || 'Poda')}</td>
      <td>${cantidadVisible(row)}</td>
      <td>${row.numero_permiso ? escTexto(row.numero_permiso) : 'SIN PERMISO'}</td>
      <td>${fmtFecha(row.fecha_recepcion)}</td>
      <td>${fmtFecha(row.fecha_programada)}</td>
      <td>
        <select class="estatus-select ${claseEstatus(row.estatus)}" data-estatus="${esc(row.id)}" aria-label="Estatus de ${escTexto(row.nombre_solicitante)}">
          ${['Pendiente', 'Programado', 'Realizado'].map((op) => `<option value="${op}" ${op === row.estatus ? 'selected' : ''}>${op.toUpperCase()}</option>`).join('')}
        </select>
      </td>
      <td class="acciones">${botonesFila(row.id)}</td>
    </tr>
  `).join('');
}

async function recargar() {
  registros = await getAllPodas();
  pintar();
  calendario.refrescar();
}

function filaDatos() {
  return {
    id: editando?.id,
    created_at: editando?.created_at,
    nombre_solicitante: $('nombre').value,
    telefono: $('telefono').value,
    numero_permiso: $('permiso').value,
    direccion: $('direccion').value,
    tipo_localidad: $('tipoLocalidad').value,
    colonia_comunidad: $('colonia').value,
    tipo_servicio: $('tipoServicio').value,
    cantidad_arboles: $('cantidad').value,
    fecha_recepcion: $('fechaRecepcion').value,
    fecha_programada: $('fechaProgramada').value,
    estatus: $('estatus').value,
    observaciones: $('observaciones').value,
  };
}

function exigirFecha(datos) {
  if (datos.estatus === 'Programado' && !datos.fecha_programada) {
    showToast('error', 'Indica la fecha programada para una poda en estatus Programado.');
    $('fechaProgramada').focus();
    return false;
  }
  if (!datos.nombre_solicitante.trim() || !datos.direccion.trim() || !datos.fecha_recepcion) {
    showToast('error', 'Faltan el nombre, la dirección o la fecha de recepción.');
    return false;
  }
  if (!datos.colonia_comunidad.trim()) {
    showToast('error', datos.tipo_localidad === 'Localidad'
      ? 'Indica la localidad.'
      : 'Indica la colonia.');
    $('colonia').focus();
    return false;
  }
  const cantidad = parseInt(datos.cantidad_arboles, 10);
  const pideArboles = datos.tipo_servicio !== 'Desbroce';
  const cantidadVacia = String(datos.cantidad_arboles ?? '').trim() === '';
  if (pideArboles && (!Number.isFinite(cantidad) || cantidad < 1)) {
    showToast('error', 'La cantidad de árboles debe ser al menos 1.');
    $('cantidad').focus();
    return false;
  }
  if (!pideArboles && !cantidadVacia && (!Number.isFinite(cantidad) || cantidad < 1)) {
    showToast('error', 'Si indicas árboles en un desbroce, la cantidad debe ser al menos 1.');
    $('cantidad').focus();
    return false;
  }
  return true;
}

function modoEdicion(activo) {
  $('formTitle').textContent = activo ? 'Editar solicitud de poda' : 'Nueva solicitud de poda';
  $('btnGuardar').textContent = activo ? 'Guardar cambios' : 'Guardar solicitud';
}

function aplicarLectura(activo) {
  soloLectura = activo;
  $('modalPoda').classList.toggle('is-detalle', activo);
  CAMPOS_PODA.forEach((id) => {
    $(id).disabled = activo;
  });
  $('btnEditarDetalle').classList.toggle('hidden', !activo);
  if (activo) $('formTitle').textContent = 'Detalle de la solicitud';
}

function actualizarLugar() {
  const esLocalidad = $('tipoLocalidad').value === 'Localidad';
  $('lugarLabel').textContent = esLocalidad ? 'Localidad' : 'Colonia';
  $('colonia').placeholder = esLocalidad ? 'Nombre de la localidad' : 'Nombre de la colonia';
}

function pideCantidadArboles() {
  return $('tipoServicio').value !== 'Desbroce';
}

function actualizarCantidad() {
  const obligatorio = pideCantidadArboles();
  $('cantidad').required = obligatorio;
  $('cantidadReq').classList.toggle('hidden', !obligatorio);
}

function sincronizarEstatusConFecha() {
  if ($('fechaProgramada').value) {
    $('estatus').value = 'Programado';
    return;
  }
  if ($('estatus').value === 'Programado') $('estatus').value = 'Pendiente';
}

function cantidadVisible(row) {
  const cantidad = parseInt(row.cantidad_arboles, 10);
  if (row.tipo_servicio === 'Desbroce' && (!Number.isFinite(cantidad) || cantidad < 1)) return '—';
  return esc(row.cantidad_arboles);
}

function limpiar() {
  editando = null;
  aplicarLectura(false);
  $('formPoda').reset();
  $('cantidad').value = '1';
  $('fechaRecepcion').value = todayISO();
  $('estatus').value = 'Pendiente';
  $('tipoLocalidad').value = 'Valle de Santiago';
  $('tipoServicio').value = 'Poda';
  actualizarLugar();
  actualizarCantidad();
  modoEdicion(false);
}

function llenar(row) {
  editando = row;
  $('nombre').value = normalizarTexto(row.nombre_solicitante, true);
  $('telefono').value = normalizarTexto(row.telefono, true);
  $('permiso').value = normalizarTexto(row.numero_permiso, true);
  $('direccion').value = normalizarTexto(row.direccion, true);
  $('tipoLocalidad').value = row.tipo_localidad === 'Localidad' ? 'Localidad' : 'Valle de Santiago';
  $('colonia').value = normalizarTexto(row.colonia_comunidad, true);
  actualizarLugar();
  $('tipoServicio').value = ['Tala', 'Desbroce'].includes(row.tipo_servicio) ? row.tipo_servicio : 'Poda';
  const cantidad = parseInt(row.cantidad_arboles, 10);
  $('cantidad').value = row.tipo_servicio === 'Desbroce' && (!Number.isFinite(cantidad) || cantidad < 1)
    ? ''
    : String(Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1);
  actualizarCantidad();
  $('fechaRecepcion').value = row.fecha_recepcion || todayISO();
  $('fechaProgramada').value = row.fecha_programada || '';
  $('estatus').value = row.estatus || 'Pendiente';
  $('observaciones').value = normalizarTexto(row.observaciones, true);
  modoEdicion(true);
}

function abrir(row, pedirFecha = false, detalle = false) {
  if (row) llenar(row);
  else limpiar();
  aplicarLectura(Boolean(row) && detalle && !pedirFecha);
  const modal = $('modalPoda');
  if (!modal.open) modal.showModal();
  if (pedirFecha) {
    $('estatus').value = 'Programado';
    showToast('error', 'Indica la fecha programada para marcarla como programada.');
    $('fechaProgramada').focus();
    return;
  }
  if (!soloLectura) $('nombre').focus();
}

function cerrar() {
  const modal = $('modalPoda');
  if (modal.open) modal.close();
}

function limpiarEnlace() {
  const url = new URL(location.href);
  if (!url.searchParams.has('id') && !url.searchParams.has('pedirFecha')) return;
  url.searchParams.delete('id');
  url.searchParams.delete('pedirFecha');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

async function cambiarEstatus(id, estatus) {
  const row = registros.find((item) => item.id === id);
  if (!row || row.estatus === estatus) return;
  if (estatus === 'Programado' && !row.fecha_programada) {
    abrir(row, true);
    return;
  }
  const fecha = estatus === 'Realizado' && !row.fecha_programada ? todayISO() : row.fecha_programada;
  await savePoda({ ...row, estatus, fecha_programada: fecha });
  showToast('ok', estatus === 'Realizado' && !row.fecha_programada
    ? 'Se marcó como realizada y se anotó la fecha de hoy.'
    : 'Estatus actualizado.');
  await recargar();
}

export async function iniciar() {
  if (!paginaVigente('podas')) return;
  editando = null;
  bindToast();
  ['nombre', 'telefono', 'permiso', 'direccion', 'colonia', 'observaciones'].forEach((id) => vigilarTexto($(id)));
  $('tipoLocalidad').addEventListener('change', actualizarLugar);
  $('tipoServicio').addEventListener('change', actualizarCantidad);
  $('fechaProgramada').addEventListener('change', sincronizarEstatusConFecha);
  actualizarLugar();
  actualizarCantidad();
  const filtro = leerParametros().get('estatus');
  if (['Pendiente', 'Programado', 'Realizado'].includes(filtro)) $('filtroEstatus').value = filtro;

  vigilarTexto($('buscar'));
  $('buscar').addEventListener('input', pintar);
  $('filtroEstatus').addEventListener('change', pintar);
  bindResumenRapido(pintar);
  calendario = montarCalendario({
    tipo: 'poda',
    leerRegistros: () => registros,
    abrirRegistro: (id) => {
      const row = registros.find((item) => item.id === id);
      if (row) abrir(row);
    },
    verRegistro: (id) => {
      const row = registros.find((item) => item.id === id);
      if (row) abrir(row, false, true);
    },
  });
  const vista = bindCambioVista();
  if (filtro) vista.mostrarRegistros();
  $('btnNueva').addEventListener('click', () => abrir(null));
  $('btnEditarDetalle').addEventListener('click', () => {
    aplicarLectura(false);
    modoEdicion(true);
    $('nombre').focus();
  });
  $('btnCerrar').addEventListener('click', cerrar);
  $('btnCancelar').addEventListener('click', cerrar);
  $('btnLimpiar').addEventListener('click', limpiar);
  $('modalPoda').addEventListener('cancel', (event) => event.preventDefault());
  $('modalPoda').addEventListener('close', () => {
    soltarToast();
    limpiarEnlace();
    pintar();
  });

  $('formPoda').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (soloLectura) return;
    const datos = filaDatos();
    if (!exigirFecha(datos)) return;
    $('btnGuardar').disabled = true;
    try {
      await savePoda(datos);
      cerrar();
      showToast('ok', editando ? 'Cambios guardados.' : 'Solicitud guardada.');
      await recargar();
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo guardar la solicitud.');
    } finally {
      $('btnGuardar').disabled = false;
    }
  });

  $('tabla').addEventListener('click', async (event) => {
    const ver = event.target.closest('[data-ver]');
    if (ver) {
      const row = registros.find((item) => item.id === ver.dataset.ver);
      if (row) abrir(row, false, true);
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
    const ok = confirm(`¿ELIMINAR LA SOLICITUD DE ${normalizarTexto(row.nombre_solicitante, true)}? ESTA ACCIÓN NO SE PUEDE DESHACER.`);
    if (!ok) return;
    await deletePoda(row.id);
    showToast('ok', 'Solicitud eliminada.');
    await recargar();
  });
  $('tabla').addEventListener('change', async (event) => {
    const select = event.target.closest('[data-estatus]');
    if (!select) return;
    try {
      await cambiarEstatus(select.dataset.estatus, select.value);
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo cambiar el estatus.');
      pintar();
    }
  });

  try {
    await initDatabase();
    if (!paginaVigente('podas')) return;
    await recargar();
    if (!paginaVigente('podas')) return;
    const params = leerParametros();
    const id = params.get('id');
    if (!id) return;
    const row = registros.find((item) => item.id === id);
    if (row) abrir(row, params.get('pedirFecha') === '1');
    else showToast('error', 'No se encontró esa solicitud.');
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudo abrir la agenda de podas.');
  }
}

iniciar();
