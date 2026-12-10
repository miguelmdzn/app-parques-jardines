import { deletePersonal, getAllPersonal, initDatabase, nombrePersonal, savePersonal } from './db.js';
import { $, bindToast, botonesFila, esc, escTexto, paginaVigente, showToast, soltarToast, vigilarTexto } from './ui.js';

let registros = [];
let editando = null;
let soloLectura = false;

const CAMPOS = ['nombres', 'apellido1', 'apellido2', 'cargo', 'numeroTrabajador', 'numeroChecador', 'estatus'];

function clase(estatus) {
  return estatus === 'Inactivo' ? 'estatus-pendiente' : 'estatus-programado';
}

function coincide(row, texto) {
  if (!texto) return true;
  const bolsa = [nombrePersonal(row), row.cargo, row.numero_trabajador, row.numero_checador].join(' ').toLowerCase();
  return bolsa.includes(texto);
}

function pintar() {
  const texto = $('buscar').value.trim().toLowerCase();
  const estatus = $('filtroEstatus').value;
  const visibles = registros.filter((row) => (!estatus || row.estatus === estatus) && coincide(row, texto));
  $('total').textContent = String(visibles.length);
  const tabla = $('tabla');
  if (!visibles.length) {
    tabla.innerHTML = '<tr><td colspan="6" class="empty">No hay personal con ese filtro.</td></tr>';
    return;
  }
  tabla.innerHTML = visibles.map((row) => `
    <tr>
      <td>${escTexto(nombrePersonal(row) || 'SIN NOMBRE')}</td>
      <td>${escTexto(row.cargo || '—')}</td>
      <td>${row.numero_trabajador ? escTexto(row.numero_trabajador) : '—'}</td>
      <td>${row.numero_checador ? escTexto(row.numero_checador) : '—'}</td>
      <td>
        <select class="estatus-select ${clase(row.estatus)}" data-estatus="${esc(row.id)}" aria-label="Estatus de ${escTexto(nombrePersonal(row))}">
          ${['Activo', 'Inactivo'].map((op) => `<option value="${op}" ${op === row.estatus ? 'selected' : ''}>${op.toUpperCase()}</option>`).join('')}
        </select>
      </td>
      <td class="acciones">${botonesFila(row.id)}</td>
    </tr>
  `).join('');
}

function datos() {
  return {
    id: editando?.id,
    created_at: editando?.created_at,
    nombres: $('nombres').value,
    apellido1: $('apellido1').value,
    apellido2: $('apellido2').value,
    cargo: $('cargo').value,
    numero_trabajador: $('numeroTrabajador').value,
    numero_checador: $('numeroChecador').value,
    estatus: $('estatus').value,
  };
}

function aplicarLectura(activo) {
  soloLectura = activo;
  $('modalFicha').classList.toggle('is-detalle', activo);
  CAMPOS.forEach((id) => {
    $(id).disabled = activo;
  });
  $('btnEditarDetalle').classList.toggle('hidden', !activo);
  if (activo) $('formTitle').textContent = 'Detalle del trabajador';
}

function limpiar() {
  editando = null;
  aplicarLectura(false);
  $('formFicha').reset();
  $('estatus').value = 'Activo';
  $('formTitle').textContent = 'Nuevo trabajador';
  $('btnGuardar').textContent = 'Guardar personal';
}

function llenar(row) {
  editando = row;
  $('nombres').value = row.nombres || '';
  $('apellido1').value = row.apellido1 || '';
  $('apellido2').value = row.apellido2 || '';
  $('cargo').value = row.cargo || '';
  $('numeroTrabajador').value = row.numero_trabajador || '';
  $('numeroChecador').value = row.numero_checador || '';
  $('estatus').value = row.estatus || 'Activo';
  $('formTitle').textContent = 'Editar trabajador';
  $('btnGuardar').textContent = 'Guardar cambios';
}

function abrir(row, detalle = false) {
  if (row) llenar(row);
  else limpiar();
  aplicarLectura(Boolean(row) && detalle);
  const modal = $('modalFicha');
  if (!modal.open) modal.showModal();
}

function cerrar() {
  $('modalFicha').close();
  limpiar();
}

async function recargar() {
  registros = await getAllPersonal();
  pintar();
}

export async function iniciar() {
  if (!paginaVigente('personal')) return;
  editando = null;
  bindToast();
  ['nombres', 'apellido1', 'apellido2', 'cargo', 'numeroTrabajador', 'numeroChecador', 'buscar'].forEach((id) => vigilarTexto($(id)));
  $('buscar').addEventListener('input', pintar);
  $('filtroEstatus').addEventListener('change', pintar);
  $('btnNueva').addEventListener('click', () => abrir(null));
  $('btnEditarDetalle').addEventListener('click', () => {
    aplicarLectura(false);
    $('formTitle').textContent = 'Editar trabajador';
    $('btnGuardar').textContent = 'Guardar cambios';
    $('nombres').focus();
  });
  $('btnCerrar').addEventListener('click', cerrar);
  $('btnCancelar').addEventListener('click', cerrar);
  $('btnLimpiar').addEventListener('click', limpiar);
  $('modalFicha').addEventListener('cancel', (event) => event.preventDefault());
  $('modalFicha').addEventListener('close', () => {
    soltarToast();
    limpiar();
  });
  $('formFicha').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (soloLectura) return;
    if (!$('nombres').value.trim()) {
      showToast('error', 'Escribe al menos el nombre.');
      return;
    }
    $('btnGuardar').disabled = true;
    try {
      const eraEdicion = Boolean(editando);
      await savePersonal(datos());
      cerrar();
      showToast('ok', eraEdicion ? 'Cambios guardados.' : 'Personal guardado.');
      await recargar();
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo guardar el personal.');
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
    if (!confirm(`¿ELIMINAR A ${nombrePersonal(row) || 'ESTE TRABAJADOR'}? ESTA ACCIÓN NO SE PUEDE DESHACER.`)) return;
    await deletePersonal(row.id);
    showToast('ok', 'Personal eliminado.');
    await recargar();
  });
  $('tabla').addEventListener('change', async (event) => {
    const select = event.target.closest('[data-estatus]');
    if (!select) return;
    const row = registros.find((item) => item.id === select.dataset.estatus);
    if (!row || row.estatus === select.value) return;
    try {
      await savePersonal({ ...row, estatus: select.value });
      showToast('ok', 'Estatus actualizado.');
      await recargar();
    } catch (err) {
      console.error(err);
      showToast('error', 'No se pudo cambiar el estatus.');
      pintar();
    }
  });
  try {
    await initDatabase();
    if (!paginaVigente('personal')) return;
    await recargar();
  } catch (err) {
    console.error(err);
    showToast('error', 'No se pudo abrir el personal.');
  }
}

iniciar();
