/**
 * Informes de Ambiente (calidad de aire y emisiones gaseosas).
 * Estructura tomada de los modelos de informe de Sí Consultores (CA/EG, PBA y CABA):
 *   1 Carátula · 2 Portada (solicitante, objetivo, marco legal) · 3 Cuerpo (evaluación, extracción, datos ambientales, equipos)
 *   4 Resumen y conclusiones · [Etapa 1, solo EG de PBA] · 5 Cadena de custodia · 6 Protocolos de informe · 7 Certificados de calibración
 *   N° de informe: DDMMAAAA-07-n (07 Medio Ambiente; 02 Higiene).
 * Los datos fijos de la consultora salen de la hoja "Ajustes"; los del cliente, de la hoja "Clientes".
 */

var INFORME_TIPOS = {
  calidad_aire: { titulo: 'Evaluación de Calidad de Aire', marco: 'ca', sigla: 'CA', depto: '07', cuerpo: 'aire' },
  emisiones: { titulo: 'Evaluación de Efluentes Gaseosos', marco: 'eg', sigla: 'EG', depto: '07', cuerpo: 'aire' }
};
/** Departamentos para la numeración de informes (Sí Consultores). */
var DEPTOS_ = { '02': 'Higiene y Seguridad', '07': 'Medio Ambiente'
};

var AJUSTES_DEF = [
  ['Empresa', 'SI Consultores S.R.L.'],
  ['CUIT empresa', '30-71045584-4'],
  ['Leyenda de certificación', 'Certificada ISO 9001:2015 en Evaluación y Valoración de Contaminantes, Consultoría de Higiene y Seguridad en el Trabajo y Medio Ambiente'],
  ['Laboratorio interviniente', 'SI Consultores S.R.L.'],
  ['Tomador de muestras (nombre y matrícula)', ''],
  ['Edición de informes', ''],
  ['Revisión de informes', ''],
  ['Facturar a', 'SI Consultores S.R.L.'],
  ['Logo (ID de archivo en Drive)', ''],
  ['Texto de confidencialidad', 'La información suministrada es confidencial y no puede ser reproducida parcial o integralmente sin la aprobación escrita del comitente.']
];

var MESES_ = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
var COLOR_ = { banda: '#1f4e3d', cab: '#e8f0e8', sec: '#d9e7dd', no: '#f8d7da', si: '#d4edda', pe: '#fff3cd' };

/** Crea la hoja Ajustes (clave/valor) y agrega las claves que falten sin pisar lo cargado. */
function ensureAjustes_(ss) {
  var sh = ss.getSheetByName(SH.AJUSTES) || ss.insertSheet(SH.AJUSTES);
  if (!sh.getLastRow()) sh.appendRow(['Clave', 'Valor']);
  var keys = sh.getDataRange().getValues().map(function (r) { return String(r[0]); });
  AJUSTES_DEF.forEach(function (kv) { if (keys.indexOf(kv[0]) < 0) sh.appendRow(kv); });
  sh.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground(COLOR_.cab);
}

function ajustes_() {
  var o = {};
  AJUSTES_DEF.forEach(function (kv) { o[kv[0]] = kv[1]; });
  var sh = ss_().getSheetByName(SH.AJUSTES);
  if (sh) sh.getDataRange().getValues().slice(1).forEach(function (r) { if (r[0]) o[String(r[0])] = String(r[1] === undefined ? '' : r[1]).trim(); });
  return o;
}

/** Fila de la hoja (como objeto por encabezado) que coincide con el cliente y, si hay, el establecimiento. */
function datosCliente_(cliente, estab) {
  var sh = ss_().getSheetByName(SH.CLIENTES), vals = sh.getDataRange().getValues();
  var h = vals[0].map(String), rows = vals.slice(1);
  var k = String(cliente || '').trim().toLowerCase(), e = String(estab || '').trim().toLowerCase();
  var m = rows.filter(function (r) { return String(r[0]).trim().toLowerCase() === k && (!e || String(r[1]).trim().toLowerCase() === e); })[0]
       || rows.filter(function (r) { return String(r[0]).trim().toLowerCase() === k; })[0];
  var o = {};
  CLIENTE_HEADERS.forEach(function (c) { var i = h.indexOf(c); o[c] = (m && i >= 0) ? String(m[i] === undefined ? '' : m[i]).trim() : ''; });
  o.encontrado = !!m;
  return o;
}

/** Registro de instrumentos indexado por N° de serie. */
function instrumentosPorSerie_() {
  var vals = ss_().getSheetByName(SH.INSTR).getDataRange().getValues(), h = vals[0].map(String), o = {};
  vals.slice(1).forEach(function (r) {
    var x = {}; INSTR_HEADERS.forEach(function (c) { var i = h.indexOf(c); x[c] = i >= 0 ? r[i] : ''; });
    if (x['N° serie'] !== '') o[String(x['N° serie']).trim().toLowerCase()] = x;
  });
  return o;
}

/**
 * payload: { tipo, cliente, establecimiento?, desde?, hasta?, objetivo?, conclusion? }
 * Recalcula cada registro desde "Datos (JSON)" con la configuración vigente.
 */
function informe_(s, p) {
  requireRole_(s, ['admin', 'tecnico']);
  var c = cfg_(), N = c.normas, def = INFORME_TIPOS[p.tipo], t = c.tipos[p.tipo];
  if (!def || !t) throw appErr_('VALIDATION', 'Tipo de informe inválido');
  var cliente = String(p.cliente || '').trim(), estab = String(p.establecimiento || '').trim();
  if (!cliente) throw appErr_('VALIDATION', 'Indicá el cliente');
  var desde = p.desde ? new Date(String(p.desde) + 'T00:00:00') : null, hasta = p.hasta ? new Date(String(p.hasta) + 'T23:59:59') : null;
  if ((desde && isNaN(desde)) || (hasta && isNaN(hasta))) throw appErr_('VALIDATION', 'Fechas inválidas');

  var regs = registrosInforme_(s, t, c, cliente, estab, desde, hasta);
  if (!regs.length) throw appErr_('VALIDATION', 'No hay registros de ' + cliente + (estab ? ' – ' + estab : '') + ' en ese período (los cargados antes de la v1.2.0 no tienen datos para informe)');

  var A = ajustes_();
  var jurs = uniq_(regs.map(function (x) { return N.jurKey(x.v.jurisdiccion); }));
  cliente = regs[0].v.cliente || cliente;                // nombre tal como se cargó
  var est0 = regs[0].v.establecimiento || estab;
  var cli = datosCliente_(cliente, est0);
  var fechas = uniq_(regs.map(function (x) { return fmtDia_(x.fecha); }));
  var protocolo = siguienteProtocolo_(def.depto, regs[0].fecha);
  var ctx = { s: s, c: c, N: N, def: def, tipo: p.tipo, regs: regs, A: A, jurs: jurs, cliente: cliente, est: est0, cli: cli,
              fechas: fechas, protocolo: protocolo, objetivo: String(p.objetivo || '').trim(), conclusion: String(p.conclusion || '').trim(),
              instr: instrumentosPorSerie_(), avisos: [] };
  ctx.provincia = cli['Provincia'] || (jurs.length === 1 ? ({ PBA: 'Provincia de Buenos Aires', CABA: 'Ciudad Autónoma de Buenos Aires' })[jurs[0]] || '' : '');
  ctx.filas = [];
  regs.forEach(function (x) { (x.res.filas || []).forEach(function (f) { ctx.filas.push({ x: x, f: f }); }); });

  var nombre = 'Informe ' + protocolo + ' – ' + cliente + (est0 ? ' – ' + est0 : '');
  var out = SpreadsheetApp.create(nombre);
  var root = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('ROOT_ID'));
  DriveApp.getFileById(out.getId()).moveTo(subfolder_(root, 'Informes'));
  ctx.logo = logoBlob_(A['Logo (ID de archivo en Drive)']);

  var primera = out.getSheets()[0];
  hojaCaratula_(out, ctx);
  hojaPortada_(out, ctx);
  hojaCuerpo_(out, ctx);
  hojaResumen_(out, ctx);
  if (p.tipo === 'emisiones') hojaEtapa1_(out, ctx);   // solo conductos de PBA; en CABA se omite (criterio Sí Consultores)
  hojaCadena_(out, ctx);
  hojaProtocolos_(out, ctx);
  hojaCertificados_(out, ctx);
  out.deleteSheet(primera);

  ss_().getSheetByName(SH.INFORMES).appendRow([new Date(), s.u, def.sigla, cliente, est0, protocolo, regs.length, out.getUrl()]);
  audit_(s.u, 'informe', protocolo + ' ' + t.hoja + ' ' + cliente + ' ' + fechas.join(','));
  if (!cli.encontrado) ctx.avisos.push('El cliente no está en la hoja Clientes: faltan CUIT, Id de establecimiento y domicilio.');
  return { url: out.getUrl(), nombre: nombre, protocolo: protocolo, registros: regs.length, filas: ctx.filas.length, avisos: ctx.avisos };
}

function registrosInforme_(s, t, c, cliente, estab, desde, hasta) {
  var sh = ss_().getSheetByName(t.hoja);
  if (!sh || sh.getLastRow() < 2) throw appErr_('VALIDATION', 'No hay registros cargados de ' + t.nombre);
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], ix = {};
  headers.forEach(function (h, i) { ix[h] = i; });
  var com = {}; c.comunes.forEach(function (f) { com[f.id] = f; });
  var cCli = ix[colLabel_(com.cliente)], cEst = ix[colLabel_(com.establecimiento)], cFec = ix[colLabel_(com.fecha_medicion)];
  function norm(x) { return String(x || '').trim().toLowerCase(); }
  var regs = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, headers.length).getValues().forEach(function (r) {
    if (!r[ix['ID']] || norm(r[cCli]) !== norm(cliente)) return;
    if (estab && norm(r[cEst]) !== norm(estab)) return;
    if (s.rol === 'tecnico' && String(r[ix['Usuario']]) !== s.u) return;
    var f = r[cFec] instanceof Date ? r[cFec] : new Date(r[cFec]);
    if (desde && f < desde) return;
    if (hasta && f > hasta) return;
    var v; try { v = JSON.parse(String(r[ix[COL_JSON]] || '')); } catch (e) { v = null; }
    if (!v) return;
    regs.push({ id: String(r[ix['ID']]), v: v, fecha: f, res: t.calc(v) || {}, tecnico: String(r[ix['Nombre']] || r[ix['Usuario']]) });
  });
  regs.sort(function (a, b) { return a.fecha - b.fecha; });
  return regs;
}

/**
 * N° de informe: DDMMAAAA-DD-n. Fecha del primer monitoreo, departamento (02 Higiene, 07 Medio Ambiente)
 * y correlativo por fecha y departamento (CA y EG comparten la numeración de 07).
 */
function siguienteProtocolo_(depto, fecha) {
  var base = Utilities.formatDate(fecha, Session.getScriptTimeZone(), 'ddMMyyyy') + '-' + depto + '-';
  var sh = ss_().getSheetByName(SH.INFORMES), n = 0;
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 6, sh.getLastRow() - 1, 1).getValues().forEach(function (r) {
    var x = String(r[0]); if (x.indexOf(base) === 0) n = Math.max(n, parseInt(x.slice(base.length), 10) || 0);
  });
  return base + (n + 1);
}

function logoBlob_(id) {
  if (!id) return null;
  try { return DriveApp.getFileById(id).getBlob(); } catch (e) { console.error('Logo: ' + e); return null; }
}

/* ======================= Hojas ======================= */

function hojaCaratula_(out, X) {
  var H = hoja_(out, 'Carátula', X, [90, 90, 90, 90, 90, 90]);
  H.row += 4;
  parrafo_(H, X.cliente, { size: 20, bold: true, align: 'center', h: 50 });
  H.row += 2;
  parrafo_(H, X.def.titulo, { size: 24, bold: true, align: 'center', h: 60, color: COLOR_.banda });
  parrafo_(H, X.jurs.map(function (j) { return X.N.JUR[j]; }).join(' · '), { size: 11, align: 'center', italic: true });
  H.row += 4;
  parrafo_(H, X.est ? 'Establecimiento: ' + X.est : '', { size: 12, align: 'center' });
  parrafo_(H, X.cli['Dirección'], { size: 12, align: 'center' });
  parrafo_(H, X.cli['Localidad'], { size: 12, align: 'center' });
  parrafo_(H, X.provincia, { size: 12, align: 'center' });
  H.row += 3;
  parrafo_(H, 'Protocolo de informe N° ' + X.protocolo, { size: 11, align: 'center', bold: true });
  H.row += 2;
  parrafo_(H, X.A['Empresa'], { size: 14, bold: true, align: 'right' });
  var f = X.regs[0].fecha;
  parrafo_(H, MESES_[f.getMonth()].charAt(0).toUpperCase() + MESES_[f.getMonth()].slice(1) + ' ' + f.getFullYear(), { size: 12, align: 'right' });
}

function hojaPortada_(out, X) {
  var H = hoja_(out, 'Portada', X, [170, 110, 110, 110, 110, 110]);
  kv_(H, [
    ['Solicitante:', X.cliente],
    ['Locación:', [X.cli['Dirección'], X.cli['Localidad'], X.provincia].filter(nz_).join(', ')],
    ['CUIT:', X.cli['CUIT']],
    ['Id establecimiento:', [X.cli['Id establecimiento'], X.est].filter(nz_).join(' – ')],
    ['Laboratorio interviniente:', laboratorios_(X)],
    ['Fecha(s) de monitoreo:', X.fechas.join(', ')]
  ]);
  H.row++;
  seccion_(H, 'Personal interviniente');
  kv_(H, [
    ['Tomador de muestras:', X.A['Tomador de muestras (nombre y matrícula)'] || uniq_(X.regs.map(function (x) { return x.tecnico; })).join(', ')],
    ['Edición de informes:', X.A['Edición de informes'] || X.s.nombre],
    ['Revisión de informes:', X.A['Revisión de informes']]
  ]);
  if (!X.A['Revisión de informes']) X.avisos.push('Falta "Revisión de informes" en la hoja Ajustes.');
  H.row++;
  seccion_(H, 'Objetivo');
  parrafo_(H, X.objetivo || objetivoAuto_(X), { wrap: true, h: 60 });
  H.row++;
  seccion_(H, (X.tipo === 'emisiones' ? 'EMISIONES GASEOSAS' : 'CALIDAD DE AIRE') + ' – Marco legal de referencia');
  X.jurs.forEach(function (j) {
    var etapa = etapasJur_(X, j);
    parrafo_(H, X.N.JUR[j] + (etapa ? ' – ' + etapa : ''), { bold: true, wrap: true });
    var lims = limitesUsados_(X, j);
    if (lims.length) tabla_(H, [['Sustancia', 'Valor', 'Unidad', 'Tiempo', 'Norma / tabla']].concat(lims), { widths: false });
    parrafo_(H, X.N.MARCO[j][X.def.marco], { wrap: true, h: 60, size: 9, italic: true });
    H.row++;
  });
}

function hojaCuerpo_(out, X) {
  var H = hoja_(out, 'Cuerpo', X, [120, 110, 110, 110, 110, 110, 110, 110]);
  parrafo_(H, X.def.titulo, { size: 16, bold: true, align: 'center' });
  kv_(H, [
    ['Protocolo N°:', X.protocolo],
    ['Fecha(s):', X.fechas.join(', ')],
    ['Laboratorio interviniente:', laboratorios_(X)],
    ['CUIT:', X.A['CUIT empresa']]
  ]);
  H.row++;
  seccion_(H, 'Datos de la empresa solicitante del estudio');
  kv_(H, [
    ['Razón social:', X.cliente], ['CUIT:', X.cli['CUIT']],
    ['Establecimiento:', [X.cli['Id establecimiento'], X.est].filter(nz_).join(' – ')], ['C.P.:', X.cli['Código postal']],
    ['Domicilio:', X.cli['Dirección']], ['Localidad:', X.cli['Localidad']], ['Teléfono:', X.cli['Teléfono']]
  ]);
  H.row++;
  kv_(H, [['Muestra extraída por:', X.A['Empresa']], ['Cadena(s) de custodia:', uniq_(X.regs.map(function (x) { return x.v.n_cdc; })).join(', ') || 'S/N']]);
  H.row++;

  seccion_(H, 'Extracción de la muestra');
  var ext = [['Fecha', X.tipo === 'emisiones' ? 'Conducto' : 'Punto', 'Parámetro', 'Hora inicio', 'Hora fin', 'Volumen (L)', 'Metodología', 'Origen']];
  X.filas.forEach(function (z) {
    ext.push([fmtDia_(z.x.fecha), lugar_(X, z.x), z.f.parametro, z.f.hora_inicio || horaDe_(z.x.fecha), z.f.hora_fin || '',
              z.f.volumen_l === null || z.f.volumen_l === undefined ? '' : z.f.volumen_l, z.f.metodo || '', z.f.modo || (z.f.protocolo || z.f.id_muestra ? 'Laboratorio' : 'Lectura directa')]);
  });
  tabla_(H, ext);
  H.row++;

  seccion_(H, 'Lugar de extracción y datos ambientales');
  var amb = X.tipo === 'emisiones'
    ? [['Conducto', 'Fuente', 'Coordenadas', 'T amb. (°C)', 'P (hPa)', 'HR (%)', 'Viento']].concat(X.regs.map(function (x) {
        return [x.v.conducto, x.v.fuente, x.v.coordenadas, x.v.temp_amb_c, x.v.presion_hpa, x.v.hr_amb, x.v.viento]; }))
    : [['Punto', 'Ubicación', 'Coordenadas', 'T (°C)', 'P (hPa)', 'HR (%)', 'Viento (km/h)', 'Dirección']].concat(X.regs.map(function (x) {
        return [lugar_(X, x), x.v.ubicacion, x.v.coordenadas, x.v.temp_c, x.v.presion_hpa, x.v.hr, x.v.viento_vel, x.v.viento_dir]; }));
  tabla_(H, amb);
  H.row++;

  if (X.tipo === 'emisiones') {
    seccion_(H, 'Datos del conducto y resultados de campo');
    tabla_(H, [['Conducto', 'Altura (m)', 'Sección', 'Diám./lados (m)', 'OTM (mm)', 'Sombrerete', 'Vel. media (m/s)', 'T gases (°C)', 'Caudal (Nm³/h)', 'O₂ (%)', 'Horas/día']]
      .concat(X.regs.map(function (x) {
        var v = x.v, o = x.res.salidas || {};
        return [v.conducto, v.altura_m, v.forma, v.forma === 'Rectangular' ? v.lado_a_m + ' × ' + v.lado_b_m : v.diametro_m, v.otm_mm, v.sombrerete,
                o.vel_media, o.temp_gas_media, o.caudal_nm3h, o.o2_medio, v.horas_dia];
      })));
    H.row++;
    seccion_(H, 'Lecturas en el conducto');
    var lec = [['Conducto', 'Hora', 'Velocidad (m/s)', 'T gases (°C)', 'O₂ (%)', 'CO (ppm)', 'NOx (ppm)', 'SO₂ (ppm)']];
    X.regs.forEach(function (x) { (x.v.lecturas || []).forEach(function (l) { lec.push([x.v.conducto, l.hora, l.vel, l.temp_gas, l.o2, l.co, l.nox, l.so2]); }); });
    tabla_(H, lec);
    var notas = uniq_([].concat.apply([], X.regs.map(function (x) { return x.res.notas || []; })));
    if (notas.length) parrafo_(H, 'Notas del cálculo: ' + notas.join(' · '), { wrap: true, size: 9, italic: true, h: 40 });
    H.row++;
  }

  seccion_(H, 'Equipos utilizados');
  tabla_(H, [['Instrumento', 'Marca / Modelo', 'N° de serie', 'Fecha de calibración']].concat(equipos_(X).map(function (e) {
    var cr = e.reg ? fmtDiaV_(e.reg['Fecha calibración']) : '', cc = isoADia_(e.calibracion);
    if (cr && cc && cr !== cc) X.avisos.push('Fecha de calibración de ' + e.serie + ': en campo ' + cc + ', en el registro ' + cr + '. Verificar.');
    return [e.nombre, e.modelo, e.serie, cc || cr]; })));
  var cond = uniq_(X.regs.map(function (x) { return x.v.condiciones; }));
  if (cond.length) { H.row++; seccion_(H, 'Condiciones de medición'); parrafo_(H, cond.join('\n'), { wrap: true, h: 50 }); }
}

function hojaResumen_(out, X) {
  var emis = X.tipo === 'emisiones';
  var H = hoja_(out, 'Resumen y conclusiones', X, emis ? [100, 120, 110, 110, 120, 120, 100, 100, 90, 110, 90, 110] : [110, 110, 140, 100, 100, 130, 80, 100, 100, 80, 70, 110]);
  parrafo_(H, (emis ? 'Evaluación de Emisiones Gaseosas' : 'Evaluaciones de Calidad de Aire') + ' – Tabla de valores registrados', { size: 14, bold: true, align: 'center' });
  kv_(H, [['Empresa:', X.cliente], ['CUIT:', X.cli['CUIT']], ['Id establecimiento:', X.cli['Id establecimiento']],
          ['Dirección:', [X.cli['Dirección'], X.cli['Localidad']].filter(nz_).join(', ')], ['Teléfono:', X.cli['Teléfono']],
          ['Fecha(s) de medición:', X.fechas.join(', ')]]);
  H.row++;
  var tab;
  if (emis) {
    tab = [['Conducto', 'Fuente', 'Coordenadas', 'Cadena de custodia', 'Protocolo para informe', 'Contaminante', 'Valor hallado (mg/Nm³)',
            'Tasa de emisión (mg/s)', 'Caudal (Nm³/h)', 'Valor de comparación', '% del valor', 'Evaluación']];
    X.filas.forEach(function (z) {
      var f = z.f;
      tab.push([z.x.v.conducto, z.x.v.fuente, z.x.v.coordenadas, esLab_(X, f) ? z.x.v.n_cdc || '' : '', f.protocolo || '', f.parametro,
                f.unidad === 'mg/Nm³' ? valorTxt_(f, true) : f.resultado_txt, f.tasa_mgs === null || f.tasa_mgs === undefined ? '' : redondeo_(f.tasa_mgs), f.caudal_nm3h,
                f.limite === null ? (f.tabla || 'Sin valor norma') : f.limite + ' ' + f.unidad_limite + (f.tabla ? ' (' + f.tabla + ')' : ''),
                f.pct === null ? '' : f.pct, estadoTxt_(f.estado)]);
    });
  } else {
    tab = [['Denominación', 'Ubicación', 'Coordenadas', 'Cadena de custodia', 'Protocolo para informe', 'Contaminante', 'Período',
            'Valor hallado', 'Valor a 25 °C (µg/m³)', 'Límite legal (1)', '% del límite', 'Evaluación']];
    X.filas.forEach(function (z) {
      var f = z.f;
      tab.push([lugar_(X, z.x), z.x.v.ubicacion, z.x.v.coordenadas, esLab_(X, f) ? z.x.v.n_cdc || '' : '', f.protocolo || '', f.parametro, f.periodo,
                valorTxt_(f) + (f.resultado === null ? '' : ' ' + f.unidad), f.ug25 === null ? '' : redondeo_(f.ug25),
                f.limite === null ? 'Sin valor norma' : f.limite + ' ' + f.unidad_limite, f.pct === null ? '' : f.pct, estadoTxt_(f.estado)]);
    });
  }
  var r0 = H.row;
  tabla_(H, tab);
  colorEstados_(H, r0, tab, tab[0].length);
  H.row++;

  seccion_(H, 'Conclusiones');
  parrafo_(H, conclusionTexto_(X), { wrap: true, h: 90 });
  if (X.conclusion) parrafo_(H, X.conclusion, { wrap: true, h: 60 });
  H.row++;
  var cc = conclusiones_(X.regs, X.tipo, X.jurs, X.N);
  var r1 = H.row;
  tabla_(H, cc);
  H.row++;
  var refs = uniq_(X.filas.map(function (z) { return z.f.tabla; }));
  if (!emis && refs.length) parrafo_(H, '(1) Valores norma para estándares de calidad de aire: ' + refs.join(' · ') + '.', { wrap: true, size: 9, italic: true, h: 30 });
  parrafo_(H, 'Resultados "< LD": se informa el límite de detección y se evalúa con ese valor (criterio conservador). Parámetros sin resultado: "Pendiente".',
           { wrap: true, size: 9, italic: true, h: 30 });
}

/* ======================= Etapa I (Res. OPDS 559/19, Anexo III) – solo PBA ======================= */

var ETAPA1_ = {
  Ta: 293, g: 9.81, us: [1, 2, 3, 5, 10],
  // Factores de conversión de la media horaria máxima a otros tiempos de promedio (7° paso)
  factores: { '15 min': 1.5, '1 h': 1, '3 h': 0.9, '8 h': 0.7, '24 h': 0.4, '3 meses': 0.12, '1 año': 0.08 }
};

/**
 * Cálculo puro de la Etapa I para un conducto.
 * c = { hch, ds, vs, tsC, sombrerete, tasas: {clave: mg/s} } → { fb, uDh, filas por u, maxCQ, valido, motivo, c1h: {clave: µg/m³} }
 * Criterios Sí Consultores: Ta = 293 K (fijo por norma); Fb ≥ 55 → 38,7·Fb^0,6 (Briggs, más conservador que el 3/4 impreso);
 * sombrerete o Ts ≤ Ta → Δh = 0; altura efectiva < 10 m → método no aplicable.
 */
function etapa1Conducto_(c) {
  var E = ETAPA1_, out = { faltan: [] };
  ['hch', 'ds', 'vs', 'tsC'].forEach(function (k) { if (c[k] === null || c[k] === undefined || isNaN(c[k])) out.faltan.push(k); });
  if (out.faltan.length) return out;
  var Ts = c.tsC + 273.15;
  out.Ts = Ts;
  out.sinElevacion = !!c.sombrerete || Ts <= E.Ta;
  out.fb = out.sinElevacion ? 0 : E.g * c.vs * c.ds * c.ds * (Ts - E.Ta) / (4 * Ts);
  out.uDh = out.sinElevacion ? 0 : (out.fb < 55 ? 21.4 * Math.pow(out.fb, 0.75) : 38.7 * Math.pow(out.fb, 0.6));
  out.filas = E.us.map(function (u) {
    var dh = out.uDh / u, he = c.hch + dh, cuq = 0.0414 * Math.pow(he, -1.5);
    return { u: u, dh: dh, he: he, cuq: cuq, cq: cuq / u };
  });
  out.maxCQ = Math.max.apply(null, out.filas.map(function (f) { return f.cq; }));
  out.heMin = Math.min.apply(null, out.filas.map(function (f) { return f.he; }));
  out.valido = out.heMin >= 10;
  out.c1h = {};
  Object.keys(c.tasas || {}).forEach(function (k) { out.c1h[k] = 2 * c.tasas[k] * out.maxCQ * 1000; });   // mg/m³ → µg/m³
  return out;
}

/** Clave de calidad de aire contra la que se compara cada contaminante emitido. */
function claveCAEtapa1_(N, k) {
  var ca = k === 'NOx' ? 'NO2' : k;
  return N.periodosCA('PBA', ca).length ? ca : null;
}

function hojaEtapa1_(out, X) {
  var regs = X.regs.filter(function (x) { return X.N.jurKey(x.v.jurisdiccion) === 'PBA'; });
  if (!regs.length) return;
  var N = X.N, E = ETAPA1_;
  var H = hoja_(out, 'Etapa 1', X, [170, 90, 90, 90, 90, 90, 90, 90]);
  parrafo_(H, 'MODELO DE DISPERSIÓN – ETAPA I (sondeo simple)', { size: 14, bold: true, align: 'center' });
  parrafo_(H, 'Res. OPDS 559/19, Anexo III (Dec. 1074/18, Ley 5965). Modelo bigaussiano de peor caso: la concentración total estimada se compara con el 30 % del Valor Norma de la Tabla A / Nivel Guía de la Tabla B del Dec. 1074/18, Anexo III. ' +
           'Si la supera, el resultado no implica incumplimiento: corresponde pasar a la Etapa II o III.', { wrap: true, size: 9, italic: true, h: 45 });
  parrafo_(H, 'Supuestos: Ta = 293 K; u = 1, 2, 3, 5 y 10 m/s; uΔh = 21,4·Fb^0,75 (Fb < 55) o 38,7·Fb^0,6 (Fb ≥ 55); Δh = 0 con sombrerete o Ts ≤ Ta; ' +
           'Cu/Q = 0,0414·he^-1,5; C(1 h) = 2·Q·máx(C/Q); sin concentración de fondo (Cb = 0) salvo indicación.', { wrap: true, size: 9, h: 40 });
  H.row++;

  var tot = {}, etapas = [], invalidos = [], porCond = [];
  regs.forEach(function (x) {
    var s = x.res.salidas || {}, v = x.v;
    var ds = v.forma === 'Rectangular' ? (Number(v.lado_a_m) > 0 && Number(v.lado_b_m) > 0 ? Math.sqrt(4 * v.lado_a_m * v.lado_b_m / Math.PI) : null) : num_(v.diametro_m);
    var tasas = {};
    (x.res.filas || []).forEach(function (f) {
      if (f.tasa_mgs === null || f.tasa_mgs === undefined || f.estado === 'PENDIENTE') return;
      var k = claveCAEtapa1_(N, f.clave);
      if (k) tasas[f.clave] = (tasas[f.clave] || 0) + f.tasa_mgs;
    });
    var r = etapa1Conducto_({ hch: num_(v.altura_m), ds: ds, vs: num_(s.vel_media), tsC: num_(s.temp_gas_media), sombrerete: v.sombrerete === 'SI', tasas: tasas });
    var nom = v.conducto + (v.fuente ? ' – ' + v.fuente : '');
    seccion_(H, nom);
    if (r.faltan.length) {
      parrafo_(H, 'Faltan datos para la Etapa I: ' + r.faltan.map(function (k) { return ({ hch: 'altura del conducto', ds: 'diámetro', vs: 'velocidad de gases', tsC: 'temperatura de gases' })[k]; }).join(', ') + '.', { wrap: true });
      X.avisos.push('Etapa 1: faltan datos del conducto ' + v.conducto + '.');
      H.row++; return;
    }
    if (v.forma === 'Rectangular') parrafo_(H, 'Conducto rectangular: se usa el diámetro equivalente ds = √(4·A/π).', { size: 9, italic: true });
    tabla_(H, [['Dato', 'Valor'], ['Ta (K)', E.Ta], ['Ts (K)', redondeo_(r.Ts)], ['Ts (°C)', redondeo_(num_(s.temp_gas_media))], ['Diámetro ds (m)', redondeo_(ds)],
               ['Altura hch (m)', num_(v.altura_m)], ['Velocidad Vs (m/s)', redondeo_(num_(s.vel_media))], ['Fb (m⁴/s³)', Number(r.fb.toPrecision(4))], ['uΔh (m²/s)', Number(r.uDh.toPrecision(4))]]
      .concat(Object.keys(tasas).map(function (k) { return ['Q ' + k + ' (mg/s)', redondeo_(tasas[k])]; })));
    if (r.sinElevacion) parrafo_(H, v.sombrerete === 'SI' ? 'Descarga con sombrerete: Δh = 0.' : 'Ts ≤ Ta: Δh = 0.', { size: 9, italic: true });
    H.row++;
    tabla_(H, [['u (m/s)'].concat(r.filas.map(function (f) { return f.u; })),
               ['Δh (m)'].concat(r.filas.map(function (f) { return Number(f.dh.toFixed(2)); })),
               ['he (m)'].concat(r.filas.map(function (f) { return Number(f.he.toFixed(2)); })),
               ['C·u/Q'].concat(r.filas.map(function (f) { return Number(f.cuq.toPrecision(4)); })),
               ['C/Q (s/m³)'].concat(r.filas.map(function (f) { return Number(f.cq.toPrecision(4)); }))]);
    parrafo_(H, 'Máximo C/Q: ' + r.maxCQ.toPrecision(4) + ' s/m³', { bold: true });
    if (!r.valido) {
      parrafo_(H, 'ETAPA I NO APLICABLE: altura efectiva mínima ' + r.heMin.toFixed(2) + ' m (< 10 m). La Res. 559/19 indica que el método no debe utilizarse con fuentes de altura efectiva menor a 10 m. Evaluar en Etapa II/III.',
               { wrap: true, bold: true, h: 40 });
      invalidos.push(v.conducto);
      X.avisos.push('Etapa 1: el conducto ' + v.conducto + ' tiene altura efectiva < 10 m; no se suma y requiere Etapa II/III.');
      H.row++; return;
    }
    if (!Object.keys(tasas).length) parrafo_(H, 'Sin tasas de emisión de contaminantes con valor de calidad de aire en el Dec. 1074/18 (o resultados pendientes).', { wrap: true, size: 9, italic: true });
    Object.keys(r.c1h).forEach(function (k) { tot[k] = (tot[k] || 0) + r.c1h[k]; });
    porCond.push({ nom: nom, c1h: r.c1h });
    etapas.push(x.v.etapa_pba || '3ª etapa');
    H.row++;
  });

  // Cálculo de concentración: suma de conductos por contaminante y tiempo de promedio
  seccion_(H, 'Cálculo de concentración – suma de conductos');
  var etapa = uniq_(etapas)[0] || '3ª etapa', etIx = N.ETAPAS.PBA.indexOf(etapa);
  if (uniq_(etapas).length > 1) X.avisos.push('Etapa 1: los conductos tienen distintas etapas de la Tabla A; se usó ' + etapa + '.');
  var tab = [['Contaminante', 'Período', 'Conductos (µg/m³)', 'Total C (µg/m³)', 'C / 0,30 (µg/m³)', 'Valor norma (µg/m³)', 'Tabla', 'Resultado']];
  var hayNO = false, hayNOx = false;
  Object.keys(tot).forEach(function (k) {
    var ca = claveCAEtapa1_(N, k);
    N.periodosCA('PBA', ca).forEach(function (per) {
      var fac = E.factores[per];
      var lim = N.buscarCA('PBA', ca, per, etIx < 0 ? 3 : etIx)[0];
      if (!lim || lim.unidad !== 'µg/m³') return;
      if (fac === undefined) { tab.push([k, per, '', '', '', lim.ug, lim.tabla, 'Sin factor de conversión en la Etapa I para ' + per]); return; }
      var c = tot[k] * fac, ok = c <= 0.3 * lim.ug;
      if (!ok) hayNO = true;
      if (k === 'NOx') hayNOx = true;
      tab.push([k === 'NOx' ? 'NOx (como NO₂) vs NO₂' : k, per, porCond.map(function (pc) { return pc.c1h[k] === undefined ? '' : redondeo_(pc.c1h[k] * fac); }).join(' + '),
                redondeo_(c), redondeo_(c / 0.3), lim.ug, lim.tabla + (lim.tipo ? ' – ' + lim.tipo : ''), ok ? 'Verifica Etapa I' : 'No verifica: requiere Etapa II/III']);
    });
  });
  if (tab.length === 1) parrafo_(H, 'No hay contaminantes con resultado y valor de comparación para sumar.', { italic: true });
  else {
    var r0 = H.row;
    tabla_(H, tab);
    for (var i = 1; i < tab.length; i++) {
      var col = /^Verifica/.test(tab[i][7]) ? COLOR_.si : /^No verifica/.test(tab[i][7]) ? COLOR_.no : COLOR_.pe;
      H.sh.getRange(r0 + i, 8).setBackground(col);
    }
  }
  H.row++;
  seccion_(H, 'Conclusión Etapa I');
  var txt = [];
  if (tab.length > 1) txt.push(hayNO
    ? 'La concentración estimada supera el 30 % del valor de comparación en al menos un contaminante o período. Esto no constituye un incumplimiento: según la Res. 559/19, corresponde evaluar en Etapa II (sondeo detallado) o Etapa III (modelo con meteorología horaria).'
    : 'Para los conductos evaluados, la concentración total estimada no supera el 30 % de los valores de comparación del Dec. 1074/18 (' + etapa + ' de la Tabla A). No se requiere continuar con las Etapas II y III.');
  if (invalidos.length) txt.push('Conductos excluidos por altura efectiva menor a 10 m (requieren Etapa II/III): ' + invalidos.join(', ') + '.');
  if (hayNOx) txt.push('El NOx total, expresado como NO₂, se compara con el estándar de NO₂ (criterio conservador).');
  txt.push('No se sumó concentración de fondo (Cb = 0).');
  parrafo_(H, txt.join(' '), { wrap: true, h: 90 });
  if (hayNO) X.avisos.push('Etapa 1: hay contaminantes que no verifican el 30 %; el informe debe indicar Etapa II/III, no "no cumple".');
}

function num_(x) { var n = parseFloat(String(x === undefined || x === null ? '' : x).replace(',', '.')); return isNaN(n) ? null : n; }

function hojaCadena_(out, X) {
  var H = hoja_(out, 'Cadena de custodia', X, [110, 80, 150, 150, 90, 90, 40, 40, 40]);
  var mues = X.filas.filter(function (z) { return esLab_(X, z.f); });
  if (!mues.length) {
    parrafo_(H, 'CERTIFICADO DE CADENA DE CUSTODIA', { size: 14, bold: true, align: 'center' });
    parrafo_(H, 'No hubo muestras derivadas a laboratorio: todas las determinaciones de este informe fueron por lectura directa en campo.', { wrap: true, h: 40 });
    return;
  }
  if (mues.some(function (z) { return !z.x.v.n_cdc; })) X.avisos.push('Hay muestras de laboratorio sin N° de cadena de custodia.');
  var grupos = {}, orden = [];
  mues.forEach(function (z) { var k = z.x.v.n_cdc || 'S/N ' + fmtDia_(z.x.fecha); if (!grupos[k]) { grupos[k] = []; orden.push(k); } grupos[k].push(z); });
  orden.forEach(function (k, gi) {
    if (gi) H.row += 2;
    var L = grupos[k], x0 = L[0].x, v0 = x0.v;
    parrafo_(H, 'CERTIFICADO DE CADENA DE CUSTODIA – N° ' + k, { size: 14, bold: true, align: 'center', bg: COLOR_.cab });
    kv_(H, [
      ['Razón social:', X.cliente],
      ['Domicilio de extracción:', [X.cli['Dirección'], X.cli['Localidad']].filter(nz_).join(', ')],
      ['Cuerpo muestreado:', 'Aire (X)   Suelo ( )   Agua ( )'],
      ['Fecha:', uniq_(L.map(function (z) { return fmtDia_(z.x.fecha); })).join(' - ') + '    Hora: ' + horaDe_(x0.fecha)],
      ['Metodología de extracción:', uniq_(L.map(function (z) { return z.f.metodo; })).join(' / ')],
      ['Personal que tomó la muestra:', uniq_(L.map(function (z) { return z.x.tecnico; })).join(', ') + '        Firma: ______________________'],
      ['Tipo y material de envase:', v0.envase || ''],
      ['Condiciones de transporte y almacenamiento:', v0.transporte || '']
    ]);
    var cond = { Buena: 0, Regular: 1, Mala: 2 };
    var tb = [['ID muestra', 'Volumen (L)', 'Análisis solicitado', 'Ubicación de extracción', 'Fecha de toma', 'N° CDC', 'B', 'R', 'M']];
    L.forEach(function (z) {
      var ci = cond[z.x.v.condicion_muestra], m = ['', '', ''];
      if (ci !== undefined) m[ci] = 'X';
      tb.push([z.f.id_muestra || '', z.f.volumen_l === null || z.f.volumen_l === undefined ? '' : z.f.volumen_l, z.f.parametro,
               [lugar_(X, z.x), z.x.v.ubicacion].filter(nz_).join(' – '), fmtDia_(z.x.fecha), z.x.v.n_cdc || ''].concat(m));
    });
    tabla_(H, tb);
    kv_(H, [
      ['Protocolo a nombre de:', X.cliente],
      ['Laboratorio analista:', uniq_(L.map(function (z) { return z.x.v.laboratorio; })).join(', ')],
      ['Facturar a:', X.A['Facturar a']],
      ['CUIT de facturación:', X.A['CUIT empresa']],
      ['Observaciones:', ''],
      ['Confidencialidad:', X.A['Texto de confidencialidad']]
    ]);
    H.row++;
    tabla_(H, [['', 'Nombre', 'Fecha', 'Hora', 'Firma'],
               ['Entregó por ' + X.A['Empresa'], uniq_(L.map(function (z) { return z.x.tecnico; })).join(', '), '', '', ''],
               ['Recibió la muestra', '', '', '', '']]);
  });
}

function hojaProtocolos_(out, X) {
  var H = hoja_(out, 'Protocolos de informe', X, [120, 130, 150, 150, 130, 150]);
  parrafo_(H, 'Protocolos de Informe', { size: 16, bold: true, align: 'center' });
  var tb = [['ID muestra', X.tipo === 'emisiones' ? 'Conducto' : 'Punto', 'Parámetro', 'Laboratorio', 'N° de protocolo', 'Estado']];
  var falta = 0;
  X.filas.forEach(function (z) {
    if (!esLab_(X, z.f)) return;
    var est = z.f.protocolo ? (z.f.resultado === null ? 'Protocolo sin resultado cargado' : 'Recibido') : 'Pendiente';
    if (!z.f.protocolo) falta++;
    tb.push([z.f.id_muestra || '', lugar_(X, z.x), z.f.parametro, z.x.v.laboratorio || '', z.f.protocolo || '', est]);
  });
  if (tb.length === 1) parrafo_(H, 'Sin determinaciones de laboratorio en este informe.', {});
  else tabla_(H, tb);
  H.row++;
  var directas = X.filas.filter(function (z) { return !esLab_(X, z.f); });
  if (directas.length) {
    seccion_(H, 'Determinaciones por lectura directa (registro de campo)');
    tabla_(H, [['Registro', X.tipo === 'emisiones' ? 'Conducto' : 'Punto', 'Parámetro', 'Instrumento', 'N° de serie', 'Fecha']]
      .concat(directas.map(function (z) { return [z.x.id.slice(0, 8), lugar_(X, z.x), z.f.parametro, z.x.v.instrumento, z.x.v.n_serie, fmtDia_(z.x.fecha)]; })));
    H.row++;
  }
  parrafo_(H, 'Adjuntar a continuación, en este orden, los protocolos emitidos por el laboratorio (PDF).', { italic: true, wrap: true, h: 30 });
  if (falta) X.avisos.push(falta + ' determinación(es) de laboratorio sin N° de protocolo.');
  avisosCodigoMuestra_(X);
}

/**
 * Codificación de muestras derivadas a laboratorio (criterio Sí Consultores):
 *  - filtros para pesada: código preimpreso de 3 números + 1 letra (tipo de filtro), ej. 123A;
 *  - tubos: DDMMAA-sigla del contaminante-correlativo, ej. 151226-NO2-1 (fecha del muestreo).
 * Devuelve { tipo: 'filtro'|'tubo'|null, error: texto|'' }.
 */
function codigoMuestra_(id, fecha) {
  var x = String(id || '').trim();
  if (!x) return { tipo: null, error: 'sin ID de muestra' };
  if (/^\d{3}[A-Za-z]$/.test(x)) return { tipo: 'filtro', error: '' };
  var m = /^(\d{2})(\d{2})(\d{2})-([A-Za-z0-9.,]+)-(\d+)$/.exec(x);
  if (!m) return { tipo: null, error: 'no sigue la codificación (filtro 123A o tubo DDMMAA-SIGLA-n)' };
  if (esFecha_(fecha)) {
    var f = Utilities.formatDate(fecha, Session.getScriptTimeZone(), 'ddMMyy');
    if (f !== m[1] + m[2] + m[3]) return { tipo: 'tubo', error: 'la fecha del código (' + m[1] + m[2] + m[3] + ') no coincide con la del muestreo (' + f + ')' };
  }
  return { tipo: 'tubo', error: '' };
}

function avisosCodigoMuestra_(X) {
  var vistos = {}, malos = [];
  X.filas.filter(function (z) { return esLab_(X, z.f); }).forEach(function (z) {
    var id = String(z.f.id_muestra || '').trim(), r = codigoMuestra_(id, z.x.fecha);
    if (r.error) malos.push((id || z.f.parametro + ' en ' + lugar_(X, z.x)) + ': ' + r.error);
    if (id) { if (vistos[id]) malos.push(id + ': ID repetido'); vistos[id] = true; }
  });
  if (malos.length) X.avisos.push('IDs de muestra a revisar: ' + uniq_(malos).join('; ') + '.');
}

function hojaCertificados_(out, X) {
  var H = hoja_(out, 'Certificados de calibración', X, [140, 130, 100, 100, 100, 110, 130, 160, 130]);
  parrafo_(H, 'Certificados de Calibración', { size: 16, bold: true, align: 'center' });
  var tb = [['Instrumento', 'Marca / Modelo', 'N° de serie', 'Fecha de calibración', 'Vencimiento', 'N° certificado', 'Ente calibrador', 'Certificado (link)', 'Estado a la fecha de medición']];
  var r0 = H.row;
  equipos_(X).forEach(function (e) {
    var reg = e.reg, venc = reg ? reg['Vencimiento calibración'] : '', est;
    if (!reg) { est = 'No está en el registro de instrumentos'; X.avisos.push('Instrumento ' + e.serie + ' sin datos en la hoja Instrumentos.'); }
    else if (esFecha_(venc) && venc < e.ultima) { est = 'VENCIDO'; X.avisos.push('Calibración vencida: ' + e.nombre + ' ' + e.serie + '.'); }
    else if (esFecha_(venc)) est = 'Vigente';
    else est = 'Sin fecha de vencimiento';
    if (reg && !reg['Certificado (link)']) X.avisos.push('Falta el link al certificado de ' + e.nombre + ' ' + e.serie + '.');
    tb.push([e.nombre, e.modelo, e.serie, reg ? fmtDiaV_(reg['Fecha calibración']) : e.calibracion, fmtDiaV_(venc),
             reg ? reg['N° certificado'] : '', reg ? reg['Ente calibrador'] : '', reg ? reg['Certificado (link)'] : '', est]);
  });
  tabla_(H, tb);
  for (var i = 1; i < tb.length; i++) {
    var e = tb[i][8];
    H.sh.getRange(r0 + i, 9).setBackground(e === 'Vigente' ? COLOR_.si : e === 'VENCIDO' ? COLOR_.no : COLOR_.pe);
  }
  H.row++;
  parrafo_(H, 'Adjuntar a continuación los certificados de calibración vigentes de los equipos listados (PDF).', { italic: true, wrap: true, h: 30 });
}

/* ======================= Contenido ======================= */

function objetivoAuto_(X) {
  var params = uniq_(X.filas.map(function (z) { return z.f.parametro + (z.f.periodo ? ' (' + z.f.periodo + ')' : ''); }));
  if (X.tipo === 'emisiones') {
    var cond = uniq_(X.regs.map(function (x) { return x.v.conducto; }));
    return 'La evaluación de las emisiones gaseosas de ' + cond.length + ' conducto(s) (' + cond.join(', ') + ') para los parámetros: ' + params.join(', ') +
      '. Se determinan concentraciones normalizadas, caudales y tasas de emisión.';
  }
  var ubic = {}; X.regs.forEach(function (x) { var u = x.v.ubicacion || 'Sin ubicación'; ubic[u] = (ubic[u] || 0) + 1; });
  var pts = uniq_(X.regs.map(function (x) { return lugar_(X, x); }));
  return 'La evaluación de ' + pts.length + ' punto(s) de calidad de aire (' + Object.keys(ubic).map(function (u) { return ubic[u] + ' ' + u.toLowerCase(); }).join(', ') +
    ') para los parámetros: ' + params.join(', ') + '.';
}

function conclusionTexto_(X) {
  var no = X.filas.filter(function (z) { return z.f.estado === 'NO'; }), pe = X.filas.filter(function (z) { return z.f.estado === 'PENDIENTE'; });
  var si = X.filas.filter(function (z) { return z.f.estado === 'SI'; });
  var normas = X.jurs.map(function (j) { var e = etapasJur_(X, j); return X.N.JUR[j] + (e ? ' (' + e + ')' : ''); }).join(' y ');
  var txt = [];
  if (no.length) {
    var por = {}; no.forEach(function (z) { (por[z.f.parametro] = por[z.f.parametro] || []).push(lugar_(X, z.x)); });
    txt.push('Los valores hallados SUPERAN los valores de referencia de ' + normas + ' para: ' +
      Object.keys(por).map(function (k) { return k + ' en ' + uniq_(por[k]).join(', '); }).join('; ') + '.');
    if (si.length) txt.push('El resto de los parámetros con valor de comparación no supera los valores establecidos.');
  } else if (si.length) {
    txt.push('Los valores hallados NO SUPERAN los valores establecidos en ' + normas + ' para los parámetros evaluados.');
  }
  if (pe.length) txt.push('Quedan pendientes: ' + uniq_(pe.map(function (z) { return z.f.parametro; })).join(', ') + '. El informe no es definitivo hasta contar con esos resultados.');
  var sin = X.filas.filter(function (z) { return z.f.estado === 'N/A'; });
  if (sin.length) txt.push('Sin valor norma de comparación: ' + uniq_(sin.map(function (z) { return z.f.parametro; })).join(', ') + '.');
  if (X.tipo === 'emisiones' && X.jurs.indexOf('PBA') >= 0)
    txt.push('En la Provincia de Buenos Aires el Dec. 1074/18 no fija valores de emisión en chimenea: el cumplimiento se evalúa por modelación de la dispersión contra la calidad de aire (Res. 559/19) y por los límites de la LEGA/DISPO.');
  if (X.tipo !== 'emisiones' && X.regs.some(function (x) { return /barlovento/i.test(x.v.ubicacion || ''); }) && X.regs.some(function (x) { return /sotavento/i.test(x.v.ubicacion || ''); }))
    txt.push('El aporte de la actividad puede estimarse por la diferencia entre los puntos a sotavento y a barlovento; esta lectura es una simplificación y no reemplaza un análisis de dispersión.');
  return txt.join('\n') || 'Sin resultados evaluables.';
}

/** Valores de comparación efectivamente usados (para la tabla de marco legal). */
function limitesUsados_(X, j) {
  var vistos = {}, out = [];
  X.filas.forEach(function (z) {
    var f = z.f;
    if (X.N.jurKey(z.x.v.jurisdiccion) !== j || f.limite === null || f.limite === undefined) return;
    var k = [f.parametro, f.limite, f.unidad_limite, f.periodo, f.tabla].join('|');
    if (vistos[k]) return; vistos[k] = 1;
    out.push([f.parametro, f.limite, f.unidad_limite, f.periodo || '', f.tabla || '']);
  });
  return out;
}

function etapasJur_(X, j) {
  return uniq_(X.regs.filter(function (x) { return X.N.jurKey(x.v.jurisdiccion) === j; })
    .map(function (x) { return j === 'PBA' ? x.v.etapa_pba : j === 'CABA' ? x.v.etapa_caba : ''; })).join(', ');
}

function equipos_(X) {
  var vistos = {}, out = [];
  X.regs.forEach(function (x) {
    var serie = String(x.v.n_serie || '').trim(), k = serie.toLowerCase() || x.v.instrumento;
    if (!k) return;
    if (vistos[k]) { if (x.fecha > vistos[k].ultima) vistos[k].ultima = x.fecha; return; }
    var reg = X.instr[serie.toLowerCase()] || null;
    var e = { nombre: x.v.instrumento || (reg ? reg['Instrumento'] : ''), modelo: reg ? String(reg['Marca / Modelo']) : '', serie: serie,
              calibracion: x.v.fecha_calibracion || '', reg: reg, ultima: x.fecha };
    vistos[k] = e; out.push(e);
  });
  return out;
}

function laboratorios_(X) {
  var labs = uniq_(X.regs.map(function (x) { return x.v.laboratorio; }));
  return [X.A['Laboratorio interviniente']].concat(labs).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(' / ');
}

/** Determinación derivada a laboratorio (lleva cadena de custodia y protocolo). En EG: analitos; el analizador y la opacidad son de campo. */
function esLab_(X, f) {
  if (X.tipo === 'emisiones') return f.unidad === 'mg/Nm³' && f.metodo !== 'Analizador de gases de combustión' && f.clave !== 'opacidad' && f.clave !== 'ringelmann';
  return f.modo === 'Laboratorio';
}
function redondeo_(x) { var a = Math.abs(x); return a >= 100 ? Math.round(x) : a >= 1 ? Math.round(x * 10) / 10 : Math.round(x * 1000) / 1000; }
function lugar_(X, x) { return X.tipo === 'emisiones' ? (x.v.conducto || '') : (x.v.punto || x.v.sector || ''); }
function valorTxt_(f, red) { return f.resultado === null ? 'Pendiente' : (f.menor_ld ? '< ' : '') + (red ? redondeo_(f.resultado) : f.resultado); }
function estadoTxt_(e) { return ({ SI: 'Cumple', NO: 'No cumple', PENDIENTE: 'Pendiente', 'N/A': 'Sin valor norma' })[e] || e || ''; }

/* ======================= Formato ======================= */

/** Hoja nueva con banda superior (logo + leyenda de certificación). Devuelve el cursor {sh, row, w}. */
function hoja_(out, nombre, X, anchos) {
  var sh = out.insertSheet(nombre), w = anchos.length;
  anchos.forEach(function (a, i) { sh.setColumnWidth(i + 1, a); });
  sh.setHiddenGridlines(true);
  var leyenda = X.A['Leyenda de certificación'];
  var col = X.logo ? 3 : 1;
  sh.getRange(1, col, 1, w - col + 1).merge().setValue(leyenda).setFontSize(8).setFontStyle('italic').setWrap(true)
    .setHorizontalAlignment('right').setVerticalAlignment('middle');
  sh.setRowHeight(1, 45);
  if (X.logo) {
    try { var img = sh.insertImage(X.logo, 1, 1); var k = 40 / Math.max(img.getHeight(), 1); img.setHeight(40).setWidth(Math.round(img.getWidth() * k)); }
    catch (e) { console.error('insertImage: ' + e); }
  }
  sh.getRange(2, 1, 1, w).setBackground(COLOR_.banda);
  sh.setRowHeight(2, 4);
  return { sh: sh, row: 4, w: w };
}

function parrafo_(H, txt, o) {
  o = o || {};
  var r = H.sh.getRange(H.row, 1, 1, H.w).merge().setValue(seguro_(txt));
  if (o.size) r.setFontSize(o.size);
  if (o.bold) r.setFontWeight('bold');
  if (o.italic) r.setFontStyle('italic');
  if (o.align) r.setHorizontalAlignment(o.align);
  if (o.color) r.setFontColor(o.color);
  if (o.bg) r.setBackground(o.bg);
  if (o.wrap) r.setWrap(true).setVerticalAlignment('top');
  if (o.h) H.sh.setRowHeight(H.row, o.h);
  H.row++;
}

function seccion_(H, txt) {
  H.sh.getRange(H.row, 1, 1, H.w).merge().setValue(seguro_(txt.toUpperCase())).setFontWeight('bold').setBackground(COLOR_.sec);
  H.row++;
}

/** Pares etiqueta / valor: etiqueta en la columna A (negrita), valor combinado en el resto. */
function kv_(H, pares) {
  pares.forEach(function (p) {
    H.sh.getRange(H.row, 1).setValue(seguro_(p[0])).setFontWeight('bold').setVerticalAlignment('top');
    H.sh.getRange(H.row, 2, 1, H.w - 1).merge().setValue(seguro_(p[1])).setWrap(true);
    H.row++;
  });
}

function tabla_(H, m) {
  var w = Math.max.apply(null, m.map(function (x) { return x.length; }));
  writeBlock_(H.sh, H.row, m);
  var rg = H.sh.getRange(H.row, 1, m.length, w);
  rg.setBorder(true, true, true, true, true, true).setWrap(true).setVerticalAlignment('middle').setFontSize(9);
  H.sh.getRange(H.row, 1, 1, w).setFontWeight('bold').setBackground(COLOR_.cab).setHorizontalAlignment('center');
  H.row += m.length;
}

function colorEstados_(H, r0, tab, col) {
  for (var i = 1; i < tab.length; i++) {
    var e = tab[i][col - 1];
    H.sh.getRange(r0 + i, col).setBackground(e === 'Cumple' ? COLOR_.si : e === 'No cumple' ? COLOR_.no : e === 'Pendiente' ? COLOR_.pe : '#ffffff');
  }
}

/** Escribe una matriz (rellena filas cortas) y evita que un texto se interprete como fórmula. */
function writeBlock_(sh, row, m) {
  var w = Math.max.apply(null, m.map(function (x) { return x.length; }));
  var vals = m.map(function (x) {
    var y = x.slice(); while (y.length < w) y.push('');
    return y.map(seguro_);
  });
  sh.getRange(row, 1, vals.length, w).setValues(vals);
}

function seguro_(z) {
  if (z === null || z === undefined) return '';
  return typeof z === 'string' && /^[=+\-@]/.test(z) ? "'" + z : z;
}
function nz_(x) { return x !== null && x !== undefined && String(x).trim() !== ''; }
function uniq_(a) { return a.filter(function (x, i) { return nz_(x) && a.indexOf(x) === i; }); }
function esFecha_(d) { return Object.prototype.toString.call(d) === '[object Date]' && !isNaN(d); }
function fmtDia_(d) { return esFecha_(d) ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy') : String(d || ''); }
function fmtDiaV_(d) { return esFecha_(d) ? fmtDia_(d) : String(d || ''); }
function isoADia_(x) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(x || ''); }
function horaDe_(d) { return esFecha_(d) ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'HH:mm') : ''; }

/** Una conclusión por parámetro (y período): cumple / no cumple (dónde) / sin valor / pendiente. */
function conclusiones_(regs, tipo, jurs, N) {
  var g = {}, orden = [];
  regs.forEach(function (x) {
    (x.res.filas || []).forEach(function (f) {
      var k = f.parametro + (f.periodo ? ' (' + f.periodo + ')' : '');
      if (!g[k]) { g[k] = []; orden.push(k); }
      g[k].push({ f: f, donde: tipo === 'emisiones' ? x.v.conducto : (x.v.punto || x.v.sector || '') + (x.v.ubicacion ? ' – ' + x.v.ubicacion : '') });
    });
  });
  var t = [['Parámetro', 'Conclusión', 'Detalle']];
  orden.forEach(function (k) {
    var L = g[k], no = L.filter(function (z) { return z.f.estado === 'NO'; }), pe = L.filter(function (z) { return z.f.estado === 'PENDIENTE'; });
    var si = L.filter(function (z) { return z.f.estado === 'SI'; }), tabla = (si[0] || no[0] || {}).f;
    var ref = tabla && tabla.tabla ? tabla.tabla : '';
    var concl, det = '';
    if (no.length) { concl = 'No cumple' + (ref ? ' con ' + ref : ''); det = 'Supera en: ' + no.map(function (z) { return z.donde + ' (' + z.f.resultado_txt + ')'; }).join('; '); }
    else if (pe.length) { concl = 'Pendiente'; det = pe.map(function (z) { return z.donde + ': ' + z.f.obs; }).join('; '); }
    else if (si.length) { concl = 'Cumple' + (ref ? ' con ' + ref : ''); var mx = Math.max.apply(null, si.map(function (z) { return z.f.pct === null ? 0 : z.f.pct; }));
      det = si.some(function (z) { return z.f.pct !== null; }) ? 'Máximo: ' + String(mx).replace('.', ',') + ' % del valor' : 'Resultados < LD'; }
    else { concl = 'Sin valor de comparación'; det = L[0].f.obs; }
    t.push([k, concl, det]);
  });
  if (tipo === 'emisiones') {
    t.push(['', '', '']);
    jurs.forEach(function (j) { t.push(['Nota (' + j + ')', N.MARCO[j].eg, '']); });
    if (jurs.indexOf('PBA') >= 0) t.push(['Modelación', 'Las tasas de emisión (mg/s) son el insumo del modelo de dispersión (Res. 559/19).', 'Los resultados < LD se calculan con el LD (criterio conservador).']);
  }
  return t;
}
