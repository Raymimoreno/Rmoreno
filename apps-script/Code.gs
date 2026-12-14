/**
 * App de mediciones de campo – Ambiente e Higiene y Seguridad
 * Backend Google Apps Script. Datos en Google Sheets, fotos en Google Drive (Drive del dueño).
 *
 * Despliegue: Ejecutar como "Yo" + Acceso "Cualquier usuario". El staff NO necesita acceso a tu Drive:
 * se autentica con usuario + PIN contra la hoja "Usuarios".
 */

var SESSION_TTL = 21600;            // 6 h (máximo de CacheService)
var MAX_FAILS = 5;                  // intentos de login antes de bloquear
var LOCK_SECONDS = 900;             // bloqueo 15 min
var MAX_FOTOS = 4;
var ROLES = ['admin', 'tecnico', 'lector'];
var SH = { USERS: 'Usuarios', CLIENTES: 'Clientes', INSTR: 'Instrumentos', AUDIT: 'Auditoria', AJUSTES: 'Ajustes', INFORMES: 'Informes' };
var USER_HEADERS = ['Usuario', 'Nombre', 'Rol', 'Activo', 'PinHash', 'Salt', 'Ultimo acceso', 'Creado'];
var CLIENTE_HEADERS = ['Cliente', 'Establecimiento', 'Dirección', 'Localidad', 'Contacto', 'CUIT', 'Id establecimiento', 'Código postal', 'Provincia', 'Teléfono'];
var INSTR_HEADERS = ['Instrumento', 'Marca / Modelo', 'N° serie', 'Fecha calibración', 'Vencimiento calibración', 'Certificado (link)', 'Activo', 'N° certificado', 'Ente calibrador'];
var COL_JSON = 'Datos (JSON)';      // valores crudos de cada registro: permiten recalcular y armar informes

/* ======================= Web app ======================= */

function doGet() {
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Mediciones de campo')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/** Único punto de entrada desde el navegador. Nunca lanza: devuelve {ok,data} o {ok:false,code,error}. */
function api(token, action, payload) {
  try {
    payload = payload || {};
    if (action === 'login') return ok_(login_(payload));
    var s = session_(token);
    switch (action) {
      case 'bootstrap': return ok_(bootstrap_(s));
      case 'submit':    return ok_(submit_(s, payload));
      case 'list':      return ok_(list_(s, payload));
      case 'changePin': return ok_(changePin_(s, payload));
      case 'logout':    CacheService.getScriptCache().remove('s_' + token); return ok_(true);
      case 'listUsers': requireRole_(s, ['admin']); return ok_(listUsers_());
      case 'createUser': requireRole_(s, ['admin']); return ok_(adminCreateUser_(s, payload));
      case 'resetPin':  requireRole_(s, ['admin']); return ok_(adminResetPin_(s, payload));
      case 'setActivo': requireRole_(s, ['admin']); return ok_(adminSetActivo_(s, payload));
      case 'informe':   return ok_(informe_(s, payload || {}));
      default: throw appErr_('BAD_REQUEST', 'Acción desconocida');
    }
  } catch (e) {
    if (!e.code) console.error(e && e.stack || e);
    return { ok: false, code: e.code || 'ERROR', error: e.code ? e.message : 'Error interno: ' + e.message };
  }
}

/* ======================= Setup (ejecutar 1 vez desde el editor) ======================= */

function setup() {
  var props = PropertiesService.getScriptProperties();
  var ssId = props.getProperty('SS_ID');
  var ss;
  if (ssId) {
    ss = SpreadsheetApp.openById(ssId);
    ensureSheets_(ss);
    Logger.log('Ya estaba configurado. Hojas actualizadas: ' + ss.getUrl());
    return;
  }
  var root = DriveApp.createFolder('Mediciones de campo - HyS y Ambiente');
  var fotos = root.createFolder('Fotos');
  ss = SpreadsheetApp.create('Mediciones de campo - Base de datos');
  DriveApp.getFileById(ss.getId()).moveTo(root);
  props.setProperties({ SS_ID: ss.getId(), FOTOS_ID: fotos.getId(), ROOT_ID: root.getId() });
  ensureSheets_(ss);
  ss.getSheets().forEach(function (sh) {
    if (/^(Hoja ?1|Sheet ?1)$/i.test(sh.getName()) && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  var email = Session.getEffectiveUser().getEmail().toLowerCase();
  var pin = createUser_(email, 'Administrador', 'admin');
  Logger.log('Carpeta: ' + root.getUrl());
  Logger.log('Base de datos: ' + ss.getUrl());
  Logger.log('USUARIO ADMIN: ' + email + '   PIN INICIAL: ' + pin + '   (cambialo al ingresar)');
}

/** Utilidad de emergencia: si perdiste el PIN del admin, ejecutala desde el editor. */
function resetearPinAdmin() {
  var email = Session.getEffectiveUser().getEmail().toLowerCase();
  var u = findUser_(email);
  if (!u) { Logger.log('No existe el usuario ' + email); return; }
  Logger.log('Nuevo PIN para ' + email + ': ' + setPin_(u.r));
}

function ensureSheets_(ss) {
  ensureHeaders_(ss, SH.USERS, USER_HEADERS);
  ensureHeaders_(ss, SH.CLIENTES, CLIENTE_HEADERS);
  ensureHeaders_(ss, SH.INSTR, INSTR_HEADERS);
  ensureHeaders_(ss, SH.AUDIT, ['Fecha', 'Usuario', 'Acción', 'Detalle']);
  ensureHeaders_(ss, SH.INFORMES, ['Fecha', 'Usuario', 'Tipo', 'Cliente', 'Establecimiento', 'Protocolo', 'Registros', 'URL']);
  ensureAjustes_(ss);
  var tipos = cfg_().tipos;
  Object.keys(tipos).forEach(function (k) { ensureHeaders_(ss, tipos[k].hoja, recordHeaders_(k)); });
}

/** Crea la hoja si no existe y agrega al final las columnas que falten (no borra ni reordena). */
function ensureHeaders_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  var lastCol = sh.getLastColumn();
  var cur = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  var missing = headers.filter(function (h) { return cur.indexOf(h) < 0; });
  if (missing.length) sh.getRange(1, cur.length + 1, 1, missing.length).setValues([missing]);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#e8f0e8');
  return sh;
}

/* ======================= Config compartida ======================= */

var CFG_CACHE_ = null;
function cfg_() {
  if (!CFG_CACHE_) {
    var src = (include('Normas') + '\n' + include('Config')).replace(/<\/?script[^>]*>/gi, '');
    CFG_CACHE_ = new Function(src + '\nreturn APP_CONFIG;')();
  }
  return CFG_CACHE_;
}

function colLabel_(f) { return f.label + (f.unit ? ' (' + f.unit + ')' : ''); }

function recordHeaders_(tipoId) {
  var c = cfg_(), t = c.tipos[tipoId];
  var h = ['ID', 'Fecha carga', 'Usuario', 'Nombre'];
  c.comunes.forEach(function (f) { h.push(colLabel_(f)); });
  h.push('Latitud', 'Longitud', 'Precisión GPS (m)');
  t.campos.forEach(function (f) { h.push(colLabel_(f)); });
  (t.salidas || []).forEach(function (f) { h.push(colLabel_(f)); });
  h.push('Cumple', 'Detalle evaluación', 'Fotos', 'Versión app', COL_JSON);
  return h;
}

/* ======================= Auth ======================= */

function ss_() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (!id) throw appErr_('SETUP', 'La app no está configurada: ejecutá setup() desde el editor.');
  return SpreadsheetApp.openById(id);
}

function hash_(salt, pin) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function randomPin_() {
  var hex = Utilities.getUuid().replace(/-/g, '');
  return String(parseInt(hex.slice(0, 12), 16) % 1000000 + 1000000).slice(1); // 6 dígitos
}

function findUser_(usuario) {
  var sh = ss_().getSheetByName(SH.USERS);
  var v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === usuario) {
      return { r: i + 1, usuario: usuario, nombre: String(v[i][1]), rol: String(v[i][2]).toLowerCase(),
               activo: String(v[i][3]).toUpperCase(), hash: String(v[i][4]), salt: String(v[i][5]) };
    }
  }
  return null;
}

function setPin_(row, pin) {
  pin = pin || randomPin_();
  var salt = Utilities.getUuid();
  ss_().getSheetByName(SH.USERS).getRange(row, 5, 1, 2).setValues([[hash_(salt, pin), salt]]);
  return pin;
}

function createUser_(usuario, nombre, rol) {
  usuario = String(usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._@+-]{3,80}$/.test(usuario)) throw appErr_('VALIDATION', 'Usuario inválido (usar email o nombre sin espacios)');
  if (ROLES.indexOf(rol) < 0) throw appErr_('VALIDATION', 'Rol inválido');
  if (findUser_(usuario)) throw appErr_('VALIDATION', 'El usuario ya existe');
  var pin = randomPin_(), salt = Utilities.getUuid();
  ss_().getSheetByName(SH.USERS).appendRow([usuario, nombre || usuario, rol, 'SI', hash_(salt, pin), salt, '', new Date()]);
  return pin;
}

function login_(p) {
  var u = String(p.usuario || '').trim().toLowerCase(), pin = String(p.pin || '').trim();
  var cache = CacheService.getScriptCache(), fk = 'f_' + u;
  var fails = Number(cache.get(fk) || 0);
  if (fails >= MAX_FAILS) throw appErr_('LOCKED', 'Demasiados intentos fallidos. Esperá 15 minutos.');
  var row = u ? findUser_(u) : null;
  if (!row || row.activo !== 'SI' || hash_(row.salt, pin) !== row.hash) {
    cache.put(fk, String(fails + 1), LOCK_SECONDS);
    audit_(u, 'login_fallido', '');
    throw appErr_('BAD_LOGIN', 'Usuario o PIN incorrecto');
  }
  cache.remove(fk);
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var s = { u: row.usuario, nombre: row.nombre, rol: row.rol };
  cache.put('s_' + token, JSON.stringify(s), SESSION_TTL);
  ss_().getSheetByName(SH.USERS).getRange(row.r, 7).setValue(new Date());
  audit_(u, 'login', '');
  return { token: token, user: s };
}

function session_(token) {
  if (!token) throw appErr_('AUTH', 'Sesión no iniciada');
  var cache = CacheService.getScriptCache();
  var raw = cache.get('s_' + token);
  if (!raw) throw appErr_('AUTH', 'Sesión vencida, volvé a ingresar');
  var s = JSON.parse(raw);
  var u = findUser_(s.u);                       // baja inmediata si el admin desactiva al usuario
  if (!u || u.activo !== 'SI') { cache.remove('s_' + token); throw appErr_('AUTH', 'Usuario desactivado'); }
  s.rol = u.rol; s.nombre = u.nombre;
  cache.put('s_' + token, JSON.stringify(s), SESSION_TTL);  // renovación deslizante
  return s;
}

function requireRole_(s, roles) {
  if (roles.indexOf(s.rol) < 0) throw appErr_('FORBIDDEN', 'No tenés permisos para esta acción');
}

function changePin_(s, p) {
  var u = findUser_(s.u);
  if (hash_(u.salt, String(p.actual || '')) !== u.hash) throw appErr_('VALIDATION', 'PIN actual incorrecto');
  var nuevo = String(p.nuevo || '');
  if (!/^\d{6,10}$/.test(nuevo)) throw appErr_('VALIDATION', 'El PIN nuevo debe tener entre 6 y 10 dígitos');
  if (/^(\d)\1+$/.test(nuevo) || '0123456789'.indexOf(nuevo) >= 0) throw appErr_('VALIDATION', 'PIN demasiado simple');
  setPin_(u.r, nuevo);
  audit_(s.u, 'cambio_pin', '');
  return true;
}

/* ======================= Admin ======================= */

function listUsers_() {
  var v = ss_().getSheetByName(SH.USERS).getDataRange().getValues();
  return v.slice(1).filter(function (r) { return r[0]; }).map(function (r) {
    return { usuario: String(r[0]), nombre: String(r[1]), rol: String(r[2]), activo: String(r[3]), ultimo: fmt_(r[6]) };
  });
}

function adminCreateUser_(s, p) {
  var pin = createUser_(p.usuario, String(p.nombre || '').trim(), String(p.rol || ''));
  audit_(s.u, 'crear_usuario', p.usuario + ' (' + p.rol + ')');
  return { pin: pin };
}

function adminResetPin_(s, p) {
  var u = findUser_(String(p.usuario || '').toLowerCase());
  if (!u) throw appErr_('VALIDATION', 'Usuario inexistente');
  var pin = setPin_(u.r);
  audit_(s.u, 'reset_pin', u.usuario);
  return { pin: pin };
}

function adminSetActivo_(s, p) {
  var u = findUser_(String(p.usuario || '').toLowerCase());
  if (!u) throw appErr_('VALIDATION', 'Usuario inexistente');
  if (u.usuario === s.u) throw appErr_('VALIDATION', 'No podés desactivarte a vos mismo');
  ss_().getSheetByName(SH.USERS).getRange(u.r, 4).setValue(p.activo ? 'SI' : 'NO');
  audit_(s.u, p.activo ? 'activar_usuario' : 'desactivar_usuario', u.usuario);
  return true;
}

/* ======================= Datos ======================= */

function bootstrap_(s) {
  var ss = ss_();
  var cli = ss.getSheetByName(SH.CLIENTES).getDataRange().getValues().slice(1).filter(function (r) { return r[0]; });
  var ins = ss.getSheetByName(SH.INSTR).getDataRange().getValues().slice(1)
    .filter(function (r) { return r[0] && String(r[6]).toUpperCase() !== 'NO'; })
    .map(function (r) {
      return { nombre: String(r[0]), modelo: String(r[1]), serie: String(r[2]),
               calibracion: fmtDate_(r[3]), vence: fmtDate_(r[4]) };
    });
  var out = {
    user: s,
    version: cfg_().version,
    clientes: cli.map(function (r) { return { cliente: String(r[0]), establecimiento: String(r[1]) }; }),
    instrumentos: ins
  };
  if (s.rol === 'admin') out.sheetUrl = ss.getUrl();
  return out;
}

function submit_(s, rec) {
  requireRole_(s, ['admin', 'tecnico']);
  var c = cfg_(), t = c.tipos[rec.tipo];
  if (!t) throw appErr_('VALIDATION', 'Tipo de medición inválido');
  if (!/^[0-9a-f-]{36}$/i.test(String(rec.id || ''))) throw appErr_('VALIDATION', 'ID inválido');

  var ss = ss_(), sh = ss.getSheetByName(t.hoja);
  if (!sh) throw appErr_('SETUP', 'Falta la hoja ' + t.hoja + ': ejecutá setup()');
  if (idExists_(sh, rec.id)) return { id: rec.id, duplicado: true };   // reenvío desde la cola offline

  var v = {}, errores = [];
  takeFields_(c.comunes, rec.comunes, v, errores, '');
  takeFields_(t.campos, rec.campos, v, errores, '');
  if (errores.length) throw appErr_('VALIDATION', errores.join(' | '));

  var res = t.calc(v) || {};
  var links = saveFotos_(rec, t);

  var g = rec.geo || {};
  var data = { 'ID': rec.id, 'Fecha carga': new Date(), 'Usuario': s.u, 'Nombre': s.nombre,
               'Latitud': numOrBlank_(g.lat), 'Longitud': numOrBlank_(g.lng), 'Precisión GPS (m)': numOrBlank_(g.acc),
               'Cumple': res.cumple || '', 'Detalle evaluación': res.detalle || '', 'Fotos': links.join('\n'),
               'Versión app': c.version };
  var json = JSON.stringify(v);
  data[COL_JSON] = json.length < 49000 ? json : '';     // datos crudos para regenerar informes (límite de celda: 50.000)
  c.comunes.forEach(function (f) { data[colLabel_(f)] = toCell_(f, v[f.id]); });
  t.campos.forEach(function (f) { data[colLabel_(f)] = toCell_(f, v[f.id]); });
  (t.salidas || []).forEach(function (f) {
    var x = res.salidas ? res.salidas[f.id] : null;
    data[colLabel_(f)] = (x === null || x === undefined) ? '' : x;
  });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (idExists_(sh, rec.id)) return { id: rec.id, duplicado: true };
    var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    sh.appendRow(headers.map(function (h) { return data.hasOwnProperty(h) ? data[h] : ''; }));
  } finally {
    lock.releaseLock();
  }
  audit_(s.u, 'alta_medicion', t.hoja + ' ' + rec.id);
  return { id: rec.id, cumple: res.cumple, detalle: res.detalle, fotos: links.length };
}

/** Valida y normaliza campos (incluye grupos repetibles y campos condicionales). */
function takeFields_(fields, src, out, errores, pref) {
  src = src || {};
  fields.forEach(function (f) {
    if (!cfg_().visible(f, src)) { out[f.id] = f.type === 'group' ? [] : ''; return; }
    if (f.type === 'group') {
      var arr = Array.isArray(src[f.id]) ? src[f.id] : [];
      if (arr.length < (f.min || 0)) errores.push(pref + f.label + ': mínimo ' + f.min);
      if (f.max && arr.length > f.max) errores.push(pref + f.label + ': máximo ' + f.max);
      out[f.id] = arr.slice(0, f.max || 50).map(function (it, i) {
        var o = {}; takeFields_(f.campos, it, o, errores, pref + (f.itemLabel || 'Ítem') + ' ' + (i + 1) + ' – '); return o;
      });
      return;
    }
    var x = src[f.id];
    if (x === undefined || x === null) x = '';
    x = String(x).trim();
    if (f.type === 'number' && x !== '') {
      var n = Number(x.replace(',', '.'));
      if (isNaN(n)) errores.push(pref + f.label + ': no es un número');
      else if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) errores.push(pref + f.label + ': fuera de rango');
      x = n;
    }
    if (f.type === 'select' && x !== '' && f.options.indexOf(x) < 0) errores.push(pref + f.label + ': opción inválida');
    if (f.required && x === '') errores.push(pref + f.label + ': obligatorio');
    out[f.id] = x;
  });
}

function idExists_(sh, id) {
  if (sh.getLastRow() < 2) return false;
  return !!sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
}

function saveFotos_(rec, t) {
  var fotos = (rec.fotos || []).slice(0, MAX_FOTOS);
  if (!fotos.length) return [];
  var base = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOTOS_ID'));
  var folder = subfolder_(subfolder_(base, t.hoja), Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM'));
  return fotos.map(function (dataUrl, i) {
    var m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(String(dataUrl));
    if (!m) throw appErr_('VALIDATION', 'Foto ' + (i + 1) + ' inválida');
    if (m[3].length > 8 * 1024 * 1024) throw appErr_('VALIDATION', 'Foto ' + (i + 1) + ' demasiado grande');
    var name = rec.id + '_' + (i + 1) + '.' + (m[2] === 'jpeg' ? 'jpg' : m[2]);
    var existing = folder.getFilesByName(name);                         // idempotencia si se reintenta
    var file = existing.hasNext() ? existing.next() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], name));
    return file.getUrl();
  });
}

function subfolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function list_(s, p) {
  var c = cfg_(), ss = ss_(), out = [];
  var soloMios = s.rol === 'tecnico' || p.mios;
  Object.keys(c.tipos).forEach(function (k) {
    if (p.tipo && p.tipo !== k) return;
    var t = c.tipos[k], sh = ss.getSheetByName(t.hoja);
    if (!sh || sh.getLastRow() < 2) return;
    var n = Math.min(sh.getLastRow() - 1, 200);
    var start = sh.getLastRow() - n + 1;
    var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var ix = {}; headers.forEach(function (h, i) { ix[h] = i; });
    var rows = sh.getRange(start, 1, n, headers.length).getValues();
    function col(r, f) { var i = ix[colLabel_(f)]; return i === undefined ? '' : r[i]; }
    var com = {}; c.comunes.forEach(function (f) { com[f.id] = f; });
    rows.forEach(function (r) {
      if (!r[ix['ID']]) return;
      if (soloMios && String(r[ix['Usuario']]) !== s.u) return;
      out.push({
        id: String(r[ix['ID']]), tipo: t.nombre, carga: r[ix['Fecha carga']] instanceof Date ? r[ix['Fecha carga']].getTime() : 0,
        fecha: fmt_(col(r, com.fecha_medicion)), cliente: String(col(r, com.cliente)),
        establecimiento: String(col(r, com.establecimiento)), sector: String(col(r, com.sector)),
        punto: String(col(r, com.punto)), cumple: String(r[ix['Cumple']] || ''),
        detalle: String(r[ix['Detalle evaluación']] || ''), usuario: String(r[ix['Nombre']] || r[ix['Usuario']])
      });
    });
  });
  out.sort(function (a, b) { return b.carga - a.carga; });
  return out.slice(0, Math.min(Number(p.limit) || 60, 200));
}

/* ======================= Informes (ambiente – aire) ======================= */

/* Informes: ver Informe.gs */

/* ======================= Utilidades ======================= */

function toCell_(f, x) {
  if (f.type === 'group') {
    return (x || []).map(function (it, i) {
      return (i + 1) + ') ' + f.campos.filter(function (sf) { return it[sf.id] !== '' && it[sf.id] !== undefined; })
        .map(function (sf) { return sf.label + ': ' + it[sf.id] + (sf.unit ? ' ' + sf.unit : ''); }).join('; ');
    }).join('\n');
  }
  if (x === '' || x === null || x === undefined) return '';
  if (f.type === 'date') { var d = new Date(String(x) + 'T00:00:00'); return isNaN(d) ? x : d; }
  if (f.type === 'datetime') { var dt = new Date(String(x)); return isNaN(dt) ? x : dt; }
  if (typeof x === 'string' && /^[=+\-@]/.test(x)) return "'" + x;   // evita inyección de fórmulas
  return x;
}
function numOrBlank_(x) { return (x === null || x === undefined || x === '' || isNaN(Number(x))) ? '' : Number(x); }
function fmt_(d) { return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : String(d || ''); }
function fmtDate_(d) { return d instanceof Date ? Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(d || ''); }
function audit_(u, accion, detalle) {
  try { ss_().getSheetByName(SH.AUDIT).appendRow([new Date(), u, accion, detalle]); } catch (e) { console.error(e); }
}
function ok_(data) { return { ok: true, data: data }; }
function appErr_(code, msg) { var e = new Error(msg); e.code = code; return e; }
