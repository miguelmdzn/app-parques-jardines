/**
 * Borrado permanente. Se activa con el botón de la barra lateral
 * y dura mientras la aplicación sigue abierta.
 */

const SESSION_KEY = 'parques_admin_session';
const PASSWORD = 'AlumPValle+';
const listeners = new Set();

export function isAdmin() {
  return sessionStorage.getItem(SESSION_KEY) === '1';
}

export function onAdminChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  const on = isAdmin();
  document.body.classList.toggle('is-admin', on);
  const badge = document.querySelector('.sidebar-brand-badge');
  badge?.classList.toggle('is-admin-on', on);
  badge?.setAttribute('title', on ? 'Modo administrador activo' : 'Modo administrador');
  listeners.forEach((fn) => {
    try { fn(on); } catch (err) { console.error(err); }
  });
}

function setAdmin(on) {
  if (on) sessionStorage.setItem(SESSION_KEY, '1');
  else sessionStorage.removeItem(SESSION_KEY);
  notify();
}

function showToast(type, message) {
  const toast = document.getElementById('toast');
  const msg = document.getElementById('toastMessage');
  if (!toast || !msg) return;
  msg.textContent = message;
  toast.classList.remove('hidden', 'toast-error', 'toast-ok');
  toast.classList.add(type === 'error' ? 'toast-error' : 'toast-ok');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add('hidden'), 4200);
}

function openGate() {
  ensureModals();
  const gate = document.getElementById('adminGate');
  const input = document.getElementById('adminPasswordInput');
  const error = document.getElementById('adminGateError');
  if (isAdmin()) {
    setAdmin(false);
    showToast('ok', 'Modo administrador desactivado.');
    return;
  }
  error?.classList.add('hidden');
  if (input) input.value = '';
  gate.classList.remove('hidden');
  input?.focus();
}

function ensureModals() {
  if (document.getElementById('adminGate')) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div id="adminGate" class="modal-overlay hidden" role="dialog" aria-modal="true">
      <div class="modal-card admin-gate-card">
        <button type="button" class="modal-close" id="adminGateCancel" aria-label="Cerrar">&times;</button>
        <h2>Inserta la contraseña</h2>
        <p>El modo administrador permite borrar registros de forma permanente.</p>
        <form id="adminPassForm" class="form-grid">
          <label class="field col-4">
            <span class="field-label">Contraseña</span>
            <input type="password" id="adminPasswordInput" class="field-input" autocomplete="off" spellcheck="false" data-keep-case="true">
          </label>
          <div class="col-4 form-actions">
            <button type="submit" class="btn btn-primary" id="adminGateOk">Entrar</button>
          </div>
        </form>
        <p class="rq-aviso hidden" id="adminGateError">Contraseña incorrecta.</p>
      </div>
    </div>
    <div id="adminConfirm" class="modal-overlay hidden" role="dialog" aria-modal="true">
      <div class="modal-card">
        <h2>Confirmar eliminación</h2>
        <p id="adminConfirmText"></p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" id="adminConfirmNo">Cancelar</button>
          <button type="button" class="btn btn-danger" id="adminConfirmYes">Eliminar</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  const gate = document.getElementById('adminGate');
  const input = document.getElementById('adminPasswordInput');
  const error = document.getElementById('adminGateError');
  document.getElementById('adminGateCancel').addEventListener('click', () => gate.classList.add('hidden'));
  document.getElementById('adminPassForm').addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value === PASSWORD) {
      gate.classList.add('hidden');
      setAdmin(true);
      showToast('ok', 'Modo administrador activo.');
    } else {
      error.classList.remove('hidden');
      input.focus();
    }
  });
}

export function confirmPermanentDelete(message) {
  ensureModals();
  const modal = document.getElementById('adminConfirm');
  document.getElementById('adminConfirmText').textContent = message;
  modal.classList.remove('hidden');
  return new Promise((resolve) => {
    const yes = document.getElementById('adminConfirmYes');
    const no = document.getElementById('adminConfirmNo');
    const finish = (value) => {
      modal.classList.add('hidden');
      yes.removeEventListener('click', onYes);
      no.removeEventListener('click', onNo);
      resolve(value);
    };
    const onYes = () => finish(true);
    const onNo = () => finish(false);
    yes.addEventListener('click', onYes);
    no.addEventListener('click', onNo);
  });
}

export function bindAdminDelete({
  buttonId = 'btnAdminDelete',
  isEditing,
  message,
  getId,
  removeLocal,
  after,
}) {
  const refresh = () => {
    const btn = document.getElementById(buttonId);
    if (!btn) return;
    btn.classList.toggle('hidden', !(isAdmin() && Boolean(isEditing())));
  };
  onAdminChange(refresh);
  document.getElementById(buttonId)?.addEventListener('click', async () => {
    if (!isAdmin() || !isEditing()) return;
    const id = getId();
    if (!id) return;
    const ok = await confirmPermanentDelete(message || '¿Eliminar este registro de forma permanente? Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await removeLocal(id);
    } catch (err) {
      console.error(err);
      showToast('error', err?.message || 'No se pudo eliminar el registro.');
      return;
    }
    showToast('ok', 'Registro eliminado de la base de datos.');
    if (after) await after();
  });
  refresh();
  return refresh;
}

function armarBadge() {
  const badge = document.querySelector('.sidebar-brand-badge');
  if (!badge || badge.dataset.adminArmed === '1') return;
  badge.dataset.adminArmed = '1';
  badge.addEventListener('click', openGate);
}

ensureModals();
notify();
armarBadge();
document.addEventListener('DOMContentLoaded', armarBadge);
