import { paginaVigente } from './ui.js';

export function iniciar() {
  if (!paginaVigente('gasolina')) return;
}

iniciar();
