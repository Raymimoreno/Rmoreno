# App de mediciones de campo (ambiente e higiene y seguridad)

Es una app web para cargar mediciones de campo desde el celular, la tablet o la PC, con varios usuarios.
Los datos quedan en **tu Google Drive**: van a una planilla de Google Sheets y las fotos a carpetas.
Corre en Google Apps Script, así que no paga hosting ni servidor.

## Qué hace

- **Login propio con usuario y PIN**: el staff no necesita una cuenta de Google ni acceso a tu Drive.
- **Roles**:
  - `admin`: carga datos, ve todo y gestiona usuarios.
  - `tecnico`: carga datos y ve solo lo suyo.
  - `lector`: solo consulta.
- **Tipos de medición**: ruido, iluminación, carga térmica, contaminantes químicos y material particulado, efluentes, calidad de aire (inmisión), emisiones gaseosas (fuente fija), puesta a tierra, y "otra".
- **Evaluación en vivo** mientras se carga (cumple o no cumple):
  - dosis de ruido;
  - uniformidad de la iluminación;
  - TGBH;
  - porcentaje del CMP;
  - resistencia de puesta a tierra.
- **Control de instrumentos**: al elegir el equipo se completan el N° de serie y la fecha de calibración, y avisa si la calibración está vencida.
- **Ubicación y fotos**:
  - GPS, con opción de cargarlo a mano si el navegador lo bloquea;
  - hasta 4 fotos, que se comprimen en el equipo y se guardan en `Fotos/<tipo>/<año-mes>/` en Drive.
- **Funcionamiento con poca señal**: si se corta la señal, la medición queda guardada en el equipo y se envía sola cuando vuelve. Si un envío se repite, no se duplica el registro.
- **Auditoría**: queda registrado quién ingresó, quién cargó cada medición y qué cambios hizo el admin.

## Instalación (unos 20 minutos, una sola vez)

1. Entrá a https://script.google.com con **tu** cuenta, es decir, la del Drive donde querés los datos. Creá un **Proyecto nuevo** y llamalo "Mediciones de campo".
2. **Copiá los archivos de `apps-script/`**:
   - `Code.gs`: pegalo en el `Código.gs` que viene por defecto, reemplazando todo su contenido.
   - `Informe.gs`: creá un archivo de secuencia de comandos con **+ → Secuencia de comandos**, llamalo `Informe` y pegá el contenido.
   - `Index.html`, `Normas.html` y `Config.html`: creá cada uno con **+ → HTML**, usando exactamente esos nombres sin la extensión (`Index`, `Normas` y `Config`), y pegá el contenido.
   - `appsscript.json`: en ⚙️ *Configuración del proyecto*, activá "Mostrar el archivo de manifiesto appsscript.json" y pegá el contenido.
3. **Ejecutá la configuración inicial**:
   1. Elegí la función `setup` en la barra de arriba y tocá **Ejecutar**.
   2. Aceptá los permisos. Si aparece "Google no verificó la app", entrá en *Configuración avanzada → Ir a…*. Es tu propio script.
   3. En el **Registro de ejecución** vas a ver tres datos: el link de la carpeta, el link de la planilla y el **PIN inicial del admin**. Anotá el PIN.
4. **Publicá la app**:
   1. Entrá en **Implementar → Nueva implementación → Tipo: Aplicación web**.
   2. *Ejecutar como*: **Yo**.
   3. *Quién tiene acceso*: **Cualquier usuario**. La app se protege con su propio login y el staff no necesita cuenta de Google.
   4. Copiá la **URL de la aplicación web**. Esa URL es la app.
5. **Primer ingreso**:
   1. Abrí la URL, ingresá con tu email y el PIN inicial, y cambialo en **Cambiar PIN**.
   2. En **Usuarios**, creá a cada persona del staff. A cada uno se le genera un PIN, que tenés que pasarle por privado.
6. **Cargá los catálogos en la planilla**. Se pueden ir completando después:
   - Hoja `Clientes`: Cliente y Establecimiento. Se usan para autocompletar.
   - Hoja `Instrumentos`: nombre, modelo, N° de serie, fecha de calibración y vencimiento. Esto habilita el aviso de calibración vencida.
7. **En los celulares**: abrí la URL en Chrome o Safari y usá *Agregar a pantalla de inicio* para tenerla como ícono.

### Actualizar la app más adelante

Si editás el código: entrá en **Implementar → Administrar implementaciones → ✏️ → Versión: Nueva versión**.
De esa manera la URL no cambia.

Si agregaste tipos de medición o campos en `Config.html`, después ejecutá `setup()` otra vez.
Agrega las hojas y columnas nuevas y no borra datos.

### Si perdés el PIN de admin

Ejecutá la función `resetearPinAdmin` desde el editor. El PIN nuevo aparece en el registro de ejecución.

## Limitaciones conocidas

- **Sin señal desde el inicio**: la app tiene que **abrirse con conexión** al menos una vez en la jornada.
  - Si la señal se pierde después, sigue funcionando y guarda todo en el equipo. No hay que cerrar la pestaña.
  - Lo que no puede es **abrirse** sin señal, porque Google Apps Script no permite instalar un modo offline completo (service worker).
  - Si trabajás seguido en lugares sin cobertura, la fase 2 es mover la interfaz a una PWA instalable, manteniendo este mismo backend.
- **iPhone (Safari)**: los datos que quedan pendientes más de 7 días sin abrir la app pueden borrarse. Hay que sincronizar en el día.
- **Aire (calidad de aire y emisiones)**: los valores de Dec. 1074/18 (PBA), Res. 68/APrA/21 (CABA) y Dec. 831/93 (Nación, referencia) están precargados en `Normas.html`, transcriptos de los textos oficiales. La Ley 20.284 todavía no está cargada. Ver `docs/criterios-normativos.md`.
- **Informes (v1.3.0)**: "Generar informe" crea una planilla en la carpeta `Informes` con la estructura de los modelos de Sí Consultores: Carátula · Portada (solicitante, objetivo, marco legal) · Cuerpo (extracción, datos ambientales, conducto, equipos) · Resumen y conclusiones · Cadena de custodia · Protocolos de informe · Certificados de calibración. Numera el informe como `DDMMAAAA-07-n` (fecha del primer monitoreo, departamento 07 Medio Ambiente, correlativo por fecha y departamento; 02 queda para Higiene) y lo registra en la hoja `Informes`. **v1.4.0:** en emisiones de PBA agrega la hoja "Etapa 1" (Res. 559/19) con la suma de conductos; en CABA se omite. Controla la codificación de las muestras de laboratorio (filtros `123A`, tubos `DDMMAA-SIGLA-n`). Al terminar lista lo que hay que revisar antes de emitir: calibraciones vencidas, protocolos o cadenas de custodia faltantes, cliente sin CUIT. Antes del primer informe:
  1. Completá la hoja `Ajustes`: tomador de muestras con matrícula, edición, revisión y el ID del logo en Drive.
  2. En `Clientes`, cargá CUIT, Id de establecimiento, código postal, provincia y teléfono.
  3. En `Instrumentos`, cargá N° de certificado, ente calibrador y link al certificado.
  4. Volvé a ejecutar `setup()` para que se agreguen las columnas y hojas nuevas.
  Los PDF del laboratorio y los certificados se adjuntan después de las hojas "Protocolos de informe" y "Certificados de calibración", igual que en los modelos.
- **Otros límites normativos de referencia**: el VL de TGBH, la iluminancia requerida, el CMP, los límites de efluentes y el máximo de puesta a tierra **los carga el técnico**. No están precargados porque dependen de:
  - la tarea, la carga metabólica y el régimen de trabajo;
  - la jurisdicción;
  - el esquema de conexión a tierra.
  Si en vez de eso se precargaran tablas, conviene validarlas antes.
- **Ruido**: la dosis se calcula para un solo período de exposición, con criterio de 85 dBA, 8 h e intercambio de 3 dB. Las jornadas con varios niveles distintos se cargan como mediciones separadas y se suman en el informe.
- **Corrección de datos**: los registros ya enviados se corrigen en la planilla, y eso solo puede hacerlo el admin. El staff no tiene acceso a la planilla.
- **Volumen**: Google Sheets funciona bien hasta decenas de miles de filas por hoja. Para más volumen conviene archivar por año.

## Estructura

```
apps-script/
  Code.gs          backend: login, roles, guardado, fotos, auditoría
  Index.html       interfaz para móvil, PC y tablet, con cola sin conexión (IndexedDB)
  Normas.html      biblioteca normativa de aire (valores verificados, con fuente)
  Informe.gs       generador de informes de Ambiente (CA / EG)
  Config.html      formularios y cálculos de cada tipo de medición (se editan acá)
  appsscript.json  manifiesto (zona horaria Argentina, publicación como app web)
```
