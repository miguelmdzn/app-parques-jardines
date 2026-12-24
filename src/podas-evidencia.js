/** Fotos y PDF de evidencia de podas, con fichas al estilo de alumbrado. */

import { esc, fmtFecha } from './ui.js';

const ESTILO = `
  @page { size: letter portrait; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #1e293b; font-family: Arial, Helvetica, sans-serif; }
  .evidencia-print { padding: 8mm 10mm 0; }
  .doc-topbar { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: .3px; }
  .doc-title { margin: 8px 0 2px; text-align: center; font-size: 18px; }
  .doc-subtitle { text-align: center; font-size: 12px; margin-bottom: 10px; }
  .led-print-page { position: relative; display: flex; flex-direction: column; gap: 5px; padding-bottom: 14px; }
  .led-print-page + .led-print-page { break-before: page; page-break-before: always; padding-top: 8mm; }
  .led-print-num { position: absolute; right: 0; bottom: 0; font-size: 10px; color: #334155; }
  .report-card { border: 1px solid #cbd5e1; overflow: hidden; break-inside: avoid; page-break-inside: avoid; }
  .card-top { display: flex; justify-content: space-between; align-items: center; background: #1e3a5f; color: #fff; padding: 3px 8px; font-weight: 700; font-size: 12px; }
  .card-folio-block { display: flex; gap: 8px; }
  .card-status-text { text-transform: uppercase; font-weight: 800; letter-spacing: .8px; font-size: 11px; }
  .card-body-grid { display: grid; grid-template-columns: 58% 42%; }
  .card-left-pane { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 8px; padding: 4px 8px; border-right: 1px solid #cbd5e1; }
  .card-cell { display: flex; flex-direction: column; }
  .card-cell-span2 { grid-column: span 2; }
  .cell-caption { font-size: 8.5px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: .4px; margin-bottom: 2px; }
  .cell-data { font-size: 11.5px; font-weight: 500; line-height: 1.35; word-break: break-word; }
  .cell-personal { margin-top: 3px; }
  .card-right-pane { display: flex; flex-direction: column; padding: 4px 8px; }
  .photos-caption { font-size: 8.5px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
  .photos-box-container { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #cbd5e1; height: 148px; }
  .photo-half { display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden; border-right: 1px solid #cbd5e1; background: #f8fafc; height: 148px; }
  .photo-half:last-child { border-right: none; }
  .photo-half img { width: 100%; height: 148px; object-fit: cover; display: block; }
  .photo-empty-caption { font-size: 10.5px; font-weight: 600; color: #64748b; text-transform: uppercase; }
`;

export function evidenciaCompleta(row) {
  return Boolean(
    String(row?.turno_atencion || '').trim()
    && String(row?.fecha_atencion || '').trim()
    && String(row?.foto1 || '').trim()
    && String(row?.foto2 || '').trim()
  );
}

export function comprimirFoto(file) {
  return new Promise((resolve) => {
    if (!file) {
      resolve(null);
      return;
    }
    const lector = new FileReader();
    lector.onerror = () => resolve(null);
    lector.onload = () => {
      const imagen = new Image();
      imagen.onload = () => {
        const maxDim = 1200;
        const escala = Math.min(1, maxDim / Math.max(imagen.width, imagen.height));
        const lienzo = document.createElement('canvas');
        lienzo.width = Math.round(imagen.width * escala);
        lienzo.height = Math.round(imagen.height * escala);
        lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        resolve(lienzo.toDataURL('image/jpeg', 0.82));
      };
      imagen.onerror = () => resolve(null);
      imagen.src = lector.result;
    };
    lector.readAsDataURL(file);
  });
}

function fotoHtml(foto, numero) {
  if (foto) {
    return `<div class="photo-half"><img src="${foto}" alt="Foto ${numero}"></div>`;
  }
  return `<div class="photo-half"><span class="photo-empty-caption">FOTO ${numero}</span></div>`;
}

function tarjeta(row, indice) {
  const permiso = String(row.numero_permiso || '').trim() || 'SIN PERMISO';
  const lugar = row.tipo_localidad === 'Localidad' ? 'LOCALIDAD' : 'VALLE DE SANTIAGO';
  return `
    <article class="report-card">
      <header class="card-top">
        <div class="card-folio-block">
          <span>N.° ${indice}</span>
          <span>|</span>
          <span>PERMISO ${esc(permiso)}</span>
        </div>
        <span class="card-status-text">REALIZADO</span>
      </header>
      <div class="card-body-grid">
        <div class="card-left-pane">
          <div class="card-cell">
            <span class="cell-caption">FECHA DE ATENCIÓN</span>
            <span class="cell-data">${esc(fmtFecha(row.fecha_atencion))}</span>
          </div>
          <div class="card-cell">
            <span class="cell-caption">SOLICITA</span>
            <span class="cell-data">${esc(row.nombre_solicitante) || '—'}</span>
          </div>
          <div class="card-cell">
            <span class="cell-caption">TIPO DE SERVICIO</span>
            <span class="cell-data">${esc(row.tipo_servicio || 'Poda')}</span>
            <div class="cell-personal">
              <span class="cell-caption">TURNO</span>
              <span class="cell-data">${esc(row.turno_atencion) || '—'}</span>
            </div>
            <div class="cell-personal">
              <span class="cell-caption">TIPO</span>
              <span class="cell-data">${esc(row.tipo_solicitud === 'Bienestar' ? 'Bienestar' : 'Normal')}</span>
            </div>
          </div>
          <div class="card-cell">
            <span class="cell-caption">TIPO DE LOCALIDAD</span>
            <span class="cell-data">${esc(lugar)}</span>
            <div class="cell-personal">
              <span class="cell-caption">COLONIA O LOCALIDAD</span>
              <span class="cell-data">${esc(row.colonia_comunidad) || '—'}</span>
            </div>
          </div>
          <div class="card-cell card-cell-span2">
            <span class="cell-caption">DOMICILIO</span>
            <span class="cell-data">${esc(row.direccion) || '—'}</span>
          </div>
        </div>
        <div class="card-right-pane">
          <span class="photos-caption">FOTOGRAFÍAS</span>
          <div class="photos-box-container">
            ${fotoHtml(row.foto1, 1)}
            ${fotoHtml(row.foto2, 2)}
          </div>
        </div>
      </div>
    </article>`;
}

function paginas(registros) {
  const hojas = [];
  let numero = 1;
  const hoja = (html) => `<div class="led-print-page">${html}<span class="led-print-num">${numero++}</span></div>`;
  hojas.push(hoja(registros.slice(0, 3).map((row, i) => tarjeta(row, i + 1)).join('')));
  for (let i = 3; i < registros.length; i += 4) {
    hojas.push(hoja(registros.slice(i, i + 4).map((row, j) => tarjeta(row, i + j + 1)).join('')));
  }
  return hojas.join('');
}

export function htmlEvidencias(registros) {
  const lista = (registros || []).filter((row) => row.estatus === 'Realizado');
  const fechas = lista.map((row) => row.fecha_atencion).filter(Boolean).sort();
  const periodo = fechas.length
    ? (fechas[0] === fechas[fechas.length - 1] ? fmtFecha(fechas[0]) : `${fmtFecha(fechas[0])} – ${fmtFecha(fechas[fechas.length - 1])}`)
    : '—';
  const cuerpo = lista.length
    ? paginas(lista)
    : '<p>No hay podas realizadas con evidencia.</p>';
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Evidencias de podas</title><style>${ESTILO}</style></head><body>
    <section class="evidencia-print">
      <header>
        <div class="doc-topbar">
          <span>BITÁCORA DE ATENCIÓN | PARQUES Y JARDINES</span>
          <span>Fecha: ${esc(periodo)}</span>
        </div>
        <h1 class="doc-title">EVIDENCIAS DE PODAS</h1>
        <div class="doc-subtitle">Parques y Jardines · ${lista.length} ${lista.length === 1 ? 'atención' : 'atenciones'}</div>
      </header>
      ${cuerpo}
    </section>
  </body></html>`;
}

export function imprimirEvidencias(registros) {
  const lista = (registros || []).filter((row) => row.estatus === 'Realizado' && evidenciaCompleta(row));
  if (!lista.length) return Promise.reject(new Error('No hay evidencias completas para imprimir.'));
  const doc = htmlEvidencias(lista);
  return new Promise((resolve) => {
    let marco = document.getElementById('podaPrintFrame');
    if (!marco) {
      marco = document.createElement('iframe');
      marco.id = 'podaPrintFrame';
      marco.setAttribute('aria-hidden', 'true');
      marco.style.cssText = 'position:fixed;left:-1400px;top:0;width:1200px;height:900px;border:0;';
      document.body.appendChild(marco);
    }
    const ventana = marco.contentWindow;
    const documento = ventana.document;
    documento.open();
    documento.write(doc);
    documento.close();
    let cerrado = false;
    const terminar = () => {
      if (cerrado) return;
      cerrado = true;
      resolve();
    };
    ventana.addEventListener('afterprint', terminar, { once: true });
    setTimeout(() => {
      ventana.focus();
      ventana.print();
      setTimeout(terminar, 1200);
    }, 400);
  });
}
