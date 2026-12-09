import { bindCambioVista, montarCalendario } from './agenda-calendario.js';
import { initDatabase, getAllPipas, savePipa, deletePipa, searchLocalidades, findOrCreateLocalidad } from './db.js';
import { $, actualizarResumenEstatus, bindResumenRapido, bindToast, claseEstatus, esc, escTexto, etiquetaLocalidad, fmtFecha, leerParametros, normalizarTexto, paginaVigente, showToast, soltarToast, todayISO, vigilarTexto } from './ui.js';

let registros = [];
let editando = null;
let busquedaTimer = null;
let calendario = { refrescar() {} };

function coincide(row, texto) {
  if (!texto) return true;
  const bolsa = [row.nombre, row.telefono, row.direccion, row.colonia_comunidad, row.tipo_localidad, row.observaciones]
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
    tabla.innerHTML = '<tr><td colspan="8" class="empty">No hay solicitudes con ese filtro.</td></tr>';
    return;
  }
  tabla.innerHTML = visibles.map((row) => `
    <tr>
      <td>${escTexto(row.nombre)}</td>
      <td>${row.telefono ? escTexto(row.telefono) : '—'}</td>
      <td>${escTexto(row.direccion)}</td>
      <td>${esc(etiquetaLocalidad(row))}</td>
      <td>${fmtFecha(row.fecha_solicitud)}</td>
      <td>${fmtFecha(row.fecha_programada)}</td>
      <td>
        <select class="estatus-select ${claseEstatus(row.estatus)}" data-estatus="${esc(row.id)}" aria-label="Estatus de ${escTexto(row.nombre)}">
          ${['Pendiente', 'Programado', 'Realizado'].map((op) => `<option value="${op}" ${op === row.estatus ? 'selected' : ''}>${op.toUpperCase()}</option>`).join('')}
        </select>
      </td>
      <td class="acciones">
        <button class="btn btn-ghost" type="button" data-editar="${esc(row.id)}">Editar</button>
        <button class="btn btn-danger" type="button" data-eliminar="${esc(row.id)}">Eliminar</button>
      </td>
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
    nombre: $('nombre').value,
    telefono: $('telefono').value,
    direccion: $('direccion').value,
    tipo_localidad: $('tipoLocalidad').value,
    colonia_comunidad: $('colonia').value,
    fecha_solicitud: $('fechaSolicitud').value,
    fecha_programada: $('fechaProgramada').value,
    estatus: $('estatus').value,
    observaciones: $('observaciones').value,
  };
}

function exigir(datos) {
  if (!datos.nombre.trim() || !datos.direccion.trim() || !datos.fecha_solicitud) {
    showToast('error', 'Faltan el nombre, la dirección o la fecha de solicitud.');
    return false;
  }
  if (datos.estatus === 'Programado' && !datos.fecha_programada) {
    showToast('error', 'Indica la fecha programada para una pipa en estatus Programado.');
    $('fechaProgramada').focus();
    return false;
  }
  return true;
}

function modoEdicion(activo) {
  $('formTitle').textContent = activo ? 'Editar solicitud de pipa' : 'Nueva solicitud de pipa';
  $('btnGuardar').textContent = activo ? 'Guardar cambios' : 'Guardar solicitud';
}

function limpiar() {
  editando = null;
  $('formPipa').reset();
  $('fechaSolicitud').value = todayISO();
  $('tipoLocalidad').value = 'Cabecera municipal';
  $('estatus').value = 'Pendiente';
  modoEdicion(false);
}

function llenar(row) {
  editando = row;
  $('nombre').value = normalizarTexto(row.nombre, true);
  $('telefono').value = normalizarTexto(row.telefono, true);
  $('direccion').value = normalizarTexto(row.direccion, true);
  $('tipoLocalidad').value = row.tipo_localidad || 'Cabecera municipal';
  $('colonia').value = normalizarTexto(row.colonia_comunidad, true);
  $('fechaSolicitud').value = row.fecha_solicitud || todayISO();
  $('fechaProgramada').value = row.fecha_programada || '';
  $('estatus').value = row.estatus || 'Pendiente';
  $('observaciones').value = normalizarTexto(row.observaciones, true);
  modoEdicion(true);
}

function abrir(row, pedirFecha = false) {
  if (row) llenar(row);
  else limpiar();
  const modal = $('modalPipa');
  if (!modal.open) modal.showModal();
  if (pedirFecha) {
    $('estatus').value = 'Programado';
    showToast('error', 'Indica la fecha programada para marcarla como programada.');
    $('fechaProgramada').focus();
    return;
  }
  $('nombre').focus();
}

function cerrar() {
  const modal = $('modalPipa');
  if (modal.open) modal.close();
}

function limpiarEnlace() {
  const url = new URL(location.href);
  if (!url.searchParams.has('id') && !url.searchParams.has('pedirFecha')) return;
  url.searchParams.delete('id');
  url.searchParams.delete('pedirFecha');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function ocultarSugerencias() {
  const lista = $('listaColonias');
  lista.classList.add('hidden');
  lista.innerHTML = '';
}

async function mostrarSugerencias(query) {
  const lista = $('listaColonias');
  const tipo = $('tipoLocalidad').value;
  const resultados = await searchLocalidades(query, tipo);
  const q = query.trim();
  const exacta = resultados.some((item) => item.nombre.toLowerCase() === q.toLowerCase());
  lista.innerHTML = '';

  if (q && !exacta) {
    const agregar = document.createElement('li');
    agregar.className = 'autocomplete-item autocomplete-item-add';
    agregar.innerHTML = `<span>Agregar “${esc(q)}”</span>`;
    agregar.addEventListener('mousedown', async (event) => {
      event.preventDefault();
      $('colonia').value = normalizarTexto(q, true);
      try {
        await findOrCreateLocalidad(q, tipo);
      } catch (err) {
        console.warn(err);
      }
      ocultarSugerencias();
    });
    lista.appendChild(agregar);
  }

  resultados.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'autocomplete-item';
    li.innerHTML = `<span>${esc(item.nombre)}</span><small>${item.tipo === 'Comunidad' ? 'COMUNIDAD' : 'CABECERA MUNICIPAL'}</small>`;
    li.addEventListener('mousedown', (event) => {
      event.preventDefault();
      $('colonia').value = normalizarTexto(item.nombre, true);
      $('tipoLocalidad').value = item.tipo;
      ocultarSugerencias();
    });
    lista.appendChild(li);
  });

  lista.classList.toggle('hidden', lista.children.length === 0);
}

function prepararBusqueda() {
  const input = $('colonia');
  vigilarTexto(input);
  input.addEventListener('input', () => {
    clearTimeout(busquedaTimer);
    const q = input.value.trim();
    if (q.length < 1) {
      ocultarSugerencias();
      return;
    }
    busquedaTimer = setTimeout(() => mostrarSugerencias(q), 180);
  });
  input.addEventListener('focus', () => {
    if (input.value.trim().length >= 1) mostrarSugerencias(input.value.trim());
  });
  input.addEventListener('blur', () => setTimeout(ocultarSugerencias, 160));
  $('tipoLocalidad').addEventListener('change', () => {
    if (input.value.trim().length >= 1) mostrarSugerencias(input.value.trim());
  });
}

async function cambiarEstatus(id, estatus) {
  const row = registros.find((item) => item.id === id);
  if (!row || row.estatus === estatus) return;
  if (estatus === 'Programado' && !row.fecha_programada) {
    abrir(row, true);
    return;
  }
  const fecha = estatus === 'Realizado' && !row.fecha_programada ? todayISO() : row.fecha_programada;
  await savePipa({ ...row, estatus, fecha_programada: fecha });
  showToast('ok', estatus === 'Realizado' && !row.fecha_programada
    ? 'Se marcó como realizada y se anotó la fecha de hoy.'
    : 'Estatus actualizado.');
  await recargar();
}

export async function iniciar() {
  if (!paginaVigente('agua')) return;
  editando = null;
  clearTimeout(busquedaTimer);
  bindToast();
  ['nombre', 'telefono', 'direccion', 'observaciones'].forEach((id) => vigilarTexto($(id)));
  prepararBusqueda();
  const filtro = leerParametros().get('estatus');
  if (['Pendiente', 'Programado', 'Realizado'].includes(filtro)) $('filtroEstatus').value = filtro;

  vigilarTexto($('buscar'));
  $('buscar').addEventListener('input', pintar);
  $('filtroEstatus').addEventListener('change', pintar);
  bindResumenRapido(pintar);
  calendario = montarCalendario({
    tipo: 'pipa',
    leerRegistros: () => registros,
    abrirRegistro: (id) => {
      const row = registros.find((item) => item.id === id);
      if (row) abrir(row);
    },
  });
  const vista = bindCambioVista();
  if (filtro) vista.mostrarRegistros();
  $('btnNueva').addEventListener('click', () => abrir(null));
  $('btnCerrar').addEventListener('click', cerrar);
  $('btnCancelar').addEventListener('click', cerrar);
  $('btnLimpiar').addEventListener('click', limpiar);
  $('modalPipa').addEventListener('cancel', (event) => event.preventDefault());
  $('modalPipa').addEventListener('close', () => {
    soltarToast();
    ocultarSugerencias();
    limpiarEnlace();
    pintar();
  });

  $('formPipa').addEventListener('submit', async (event) => {
    event.preventDefault();
    const datos = filaDatos();
    if (!exigir(datos)) return;
    const eraEdicion = Boolean(editando);
    $('btnGuardar').disabled = true;
    try {
      if (datos.colonia_comunidad) {
        await findOrCreateLocalidad(datos.colonia_comunidad, datos.tipo_localidad);
      }
      await savePipa(datos);
      cerrar();
      showToast('ok', eraEdicion ? 'Cambios guardados.' : 'Solicitud guardada.');
      await recargar();
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo guardar la solicitud.');
    } finally {
      $('btnGuardar').disabled = false;
    }
  });

  $('tabla').addEventListener('click', async (event) => {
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
    const ok = confirm(`¿ELIMINAR LA SOLICITUD DE ${normalizarTexto(row.nombre, true)}? ESTA ACCIÓN NO SE PUEDE DESHACER.`);
    if (!ok) return;
    await deletePipa(row.id);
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
    if (!paginaVigente('agua')) return;
    await recargar();
    if (!paginaVigente('agua')) return;
    const params = leerParametros();
    const id = params.get('id');
    if (!id) return;
    const row = registros.find((item) => item.id === id);
    if (row) abrir(row, params.get('pedirFecha') === '1');
    else showToast('error', 'No se encontró esa solicitud.');
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudieron abrir las solicitudes de agua.');
  }
}

iniciar();
