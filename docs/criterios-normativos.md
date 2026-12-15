# Criterios normativos aplicados en la app

Fuentes entregadas por el usuario el 13/12/2026:

- Dec. 351/79: texto actualizado y Anexos I a V.
- Res. MTEySS 295/03, texto original.
- Res. SRT 30/23: carga térmica y estrés por calor.

## Vigencia de los anexos

| Anexo del Dec. 351/79 | Contenido | Situación |
|---|---|---|
| I | Reglamentación (articulado) | Vigente |
| II (art. 60) | Carga térmica | Sustituido por la Res. 295/03, art. 3°. **El estrés por calor se evalúa con la Res. SRT 30/23** |
| III (art. 61) | Contaminantes químicos (CMP) | Sustituido por la Res. 295/03, art. 4° |
| IV (arts. 71 a 84) | Iluminación y color | Vigente |
| V (arts. 85 a 94) | Acústica, ultrasonido y vibraciones | Sustituido por la Res. 295/03, art. 5° |

## Contaminantes químicos (Res. 295/03, que sustituye al Anexo III)

- **CMP**: concentración media ponderada para 8 h/día y 40 h/semana.
- **CMP-CPT**: media ponderada en 15 min, que no se puede superar en ningún momento.
  - Por encima del CMP-CPT: como máximo 15 min, hasta 4 veces por día, y al menos 60 min entre exposiciones.
- **CMP-C**: valor techo. Si no se puede hacer una medición instantánea, se muestrea durante 15 min o menos.
- **Muestra válida**: una muestra corta sirve para comparar con el valor techo, pero no con el CMP ponderado. Para el CMP hacen falta muestras suficientes, tomadas a lo largo del ciclo o del turno.
- **ppm**: definidas "en condiciones normales de temperatura y presión (25 °C, 760 torr)".
  - La app refiere el volumen muestreado a esas condiciones: V · (P/760) · (298,15/T).
  - Para convertir entre ppm y mg/m³ usa 24,45 L/mol y el PM de la tabla.
- **Turnos de trabajo con horario especial**: la norma solo dice que *"requiere una consideración particular"*. **No fija ninguna fórmula.**
  - La app ofrece Brief y Scala, FR = (8/h)·(24−h)/16, como **criterio técnico elegible**, o "Sin corrección" con un aviso para justificarlo.
  - La corrección se aplica solo al CMP ponderado, nunca al CMP-CPT ni al CMP-C.
  - La Res. 295/03 original (línea "Turnos de trabajo con horario especial") confirma el mismo texto, sin fórmula.
- **Desviaciones fuertes**: la norma cita como ejemplo el trabajo continuo fuerte por encima de 25 °C TGBH y más del 25 % de horas extra semanales. En esos casos pide reajustar los límites con prudencia. La app avisa cuando la jornada supera 10 h.
- **Mezclas (Apéndice C)**:
  - Efectos aditivos: Σ Ci/Ti > 1 significa que se supera el límite (ejemplo A.1 de la norma: 2,05).
  - Efectos independientes: se evalúa cada fracción por separado.
  - **Pendiente**: requiere cargar varios contaminantes por muestreo.

## Iluminación (Anexo IV, vigente)

- Iluminancia mínima según la tabla 1 (por tarea visual) y la tabla 2 (por destino del local).
- **Uniformidad**: E mínima ≥ E media / 2.
  - E media: media aritmética de todo el local.
  - E mínima: menor valor sobre las superficies de trabajo o sobre un plano horizontal a 0,80 m del suelo.
  - No se aplica a lugares de tránsito ni a iluminación de emergencia.
- Las relaciones máximas de luminancia están en la tabla 3. La iluminación general, cuando se complementa con iluminación localizada, debe cumplir la tabla 4.

## Estrés por calor (Res. SRT 30/23)

- **Unidad de análisis**: cada **hora cronológica** (60 min) se evalúa por separado. Las horas no son acumulables.
- **Índice TGBH**:
  - Sin carga solar: 0,7·tbh + 0,3·tg.
  - Con carga solar: 0,7·tbh + 0,2·tg + 0,1·tbs.
  - Si el TGBH varía dentro de la hora, se pondera por tiempo (4.1.5).
- **Corrección por vestimenta**: TGBHef = TGBH + VAR. Valores de VAR (Tabla 1):
  - Ropa de algodón y overol de material tejido: 0.
  - Overol SMS: +0,5.
  - Overol de poliolefina: +1.
  - Ropa de doble capa: +3.
  - Overol barrera de vapor: +11.
  - Si la ropa cambia dentro de la hora, el VAR se pondera por tiempo.
- **Tasa metabólica (TM)**: se calcula una por tarea y luego se pondera por tiempo. Hay dos métodos:
  - Método a: Tabla 2 (parte del cuerpo y carga) más Tabla 3 (postura).
  - Método b: valores de la Tabla 4.
  - Se puede usar otro método normalizado si se deja registrada la norma.
  - La Tabla 5 clasifica la TM por categoría. Es informativa y no interviene en el cálculo.
- **Valores límite**:
  - VLP = 56,7 − 11,5·log₁₀(TM). Aplica a trabajadores aclimatados (Tabla 8).
  - VLA = 59,9 − 14,1·log₁₀(TM). Funciona además como VLP para trabajadores no aclimatados (Tabla 9).
  - Verificado: con TM = 261 W da VLP 28,9 °C, y con TM = 207 W da VLA 27,2 °C.
- **Si se supera el VLA**: corresponden controles generales y la Nómina de Trabajadores Expuestos (Res. SRT 37/10, código ESOP 80001).
- **Régimen trabajo/descanso (9.1)**:
  - Fórmula general: ft = (A−B)/[(C−D)+(A−B)]·60.
    - A: límite en la zona de descanso. Vale 33,7 °C si la TM de descanso es ≤ 100 W; si no, se calcula el VLP con la TM de descanso.
    - B: TGBH en la zona de descanso.
    - C: TGBH en el puesto (la app usa el TGBHef).
    - D: VLP con la TM del trabajo.
  - Fórmula simplificada, para aclimatados que descansan en el mismo puesto: (31,7−B)/(31,7−D)·60.
  - En ambos casos se exige B < A.
- **Aclimatación**: requiere un plan de 5 a 14 días (Tablas 6 y 7). La aclimatación se pierde con 7 o más días sin exposición.
- **Posible errata en la Tabla 2**: la fila "Un abrazo" debe ser "Un brazo". Además publica un valor medio de **146 W** para carga Media, que contradice su propio rango (180 a 216 W). **La app usa 198 W** (punto medio del rango). Confirmar.
  - En "Ambos brazos", los valores medios 216 y 252 W tampoco coinciden con los rangos publicados ("menor a 173" y "173 a 270"). La app usa los valores medios tal como están publicados.
- **Pendiente**: estrés por frío (Res. 295/03, Anexo III), con temperatura equivalente de enfriamiento.

## Ruido (Res. 295/03, Anexo V)

- **Criterio**: 85 dBA para 8 h, con tasa de intercambio de 3 dB. Tiempo permitido T = 480/2^((L−85)/3) min.
- **Varios niveles en la jornada**: se suma Σ Ci/Ti. Si la suma es mayor que 1, se supera el límite. **Solo se computan los períodos de 80 dBA o más.**
- **Con dosímetro** (criterio 85 dBA y 3 dB): el límite se supera si la dosis es mayor que 100 %.
  - La app proyecta la dosis a la jornada: D·Te/Tmedición.
  - También informa el LAeq,8h = 85 + 10·log₁₀(D/100).
- **Ruido de impulso**: pico C ≤ 140 dB.
- **Si se supera el límite**: programa completo de conservación de la audición, con audiometrías.
- **Pendiente**: vibraciones mano-brazo y cuerpo entero (Res. 295/03, Anexo V) y ultrasonido.

---

# Ambiente – Aire

Valores en `apps-script/Normas.html`, transcriptos de los textos oficiales del Drive (dic. 2026). No hay valores cargados de memoria.

## Fuentes verificadas

| Jurisdicción | Norma | Qué se usa | Verificación |
|---|---|---|---|
| PBA | Dec. 1074/18, Anexo III (IF-2018-19824908-GDEBA-OPDS) | Tabla A (valores norma por etapa), Tabla B (niveles guía), Tabla C (sedimentables) | PDF original, `pdftotext -layout` |
| PBA | Dec. 1074/18, Anexo IV | Opacidad (≥ 20 % no se permite) y Ringelmann (minutos por hora) | Ídem |
| PBA | Dec. 1074/18, Apéndice I | ppm ↔ mg/m³: 24,45 L/mol (calidad de aire, 25 °C) y 22,4 L/mol (emisión, 0 °C) | Ídem |
| CABA | Dec. 198/06, Anexo III sustituido por Res. 68/APrA/21, Anexo I (IF-2021-12564371-GCABA-APRA) | Estándares de calidad de aire, 5 etapas, en µg/m³ y ppb/ppm | PDF original |
| CABA | Dec. 198/06, art. 4 | Los LEFs (límites de emisión de fuentes fijas) no están fijados | Texto del decreto |
| Nación | Dec. 831/93, Anexo II, Tabla 10 | Niveles guía de calidad de aire (mg/m³, 20/30/60 min) | Texto del decreto |
| Nación | Dec. 831/93, Anexo II, Tabla 11 | Estándares de emisión en mg/s (chimenea de 30 m) | Ídem |
| Nación | Ley 20.284, Anexo II | **No cargada**: no hay texto verificado | Pendiente |

## Criterios de cálculo

**Calidad de aire**
- Se compara con el valor del mismo período de promedio. Si la norma no fija ese período: "N/A" con los períodos disponibles.
- Unidades: si se midió en ppm/ppb y la norma fija ppb (CABA), se compara en ppb; si no, se pasa a µg/m³ con 24,45 L/mol.
- Resultados a condiciones de campo: C₂₅ = C · (1013,25/P) · (T + 273,15)/298,15.
- `< LD`: cumple si LD ≤ valor; si LD > valor, "PENDIENTE (no concluyente)".
- Una medición puntual no prueba cumplimiento de pautas estadísticas (percentil 98/99, media anual): la pauta se informa junto al resultado.

**Emisiones**
- Qn = v · A · (273,15/Ts) · (P/1013,25); base seca si se carga la humedad: Qn · (1 − H/100).
- ppm → mg/Nm³ = ppm · PM/22,4. Condiciones de conducto → normales: C · (Ts/273,15) · (1013,25/P).
- Corrección por O₂ (solo para comparar con límites de permiso): C · (21 − O₂ref)/(21 − O₂med). La tasa másica usa la concentración real.
- Tasa = C · Qn (mg/s). Con `< LD` se usa el LD (conservador, igual que en los informes Etapa 1).
- PBA: sin valores norma de emisión → "N/A, evaluar por dispersión (Res. 559/19)", salvo límites de LEGA/DISPO cargados. Opacidad y Ringelmann según Anexo IV.
- CABA: LEFs no fijados → "N/A", salvo límites del permiso de emisión.
- Nación: tasa vs Tabla 11 (chimenea de 30 m) como referencia, con sus condiciones de validez.

## Decisiones a validar

1. **Etapa vigente**
   - PBA: por defecto el técnico elige; la 3ª etapa es operativa desde sept. 2022, salvo prórroga zonal.
   - CABA: **definido, 5ª etapa** (criterio del usuario y de los modelos de informe de Sí Consultores). La app la preselecciona; el técnico puede cambiarla. Pendiente: confirmar si la Comisión Asesora fijó el cronograma de las etapas 4 y 5. Si no lo fijó, el informe debe decir que se compara con la 5ª etapa como criterio conservador y no como exigencia vigente.
2. **Ley 20.284**: falta el texto para cargar su Anexo II.
3. **CABA, art. 3 del Dec. 198/06**: menciona valores de corto plazo de la Ordenanza 39.025 para fuentes puntuales; no están cargados.
4. **Dec. 1074/18, Tabla C**: falta la "fracción carbonosa" (0,1 mg/cm³, 24 h). La unidad es atípica y no se cargó.

## Numeración e identificación de muestras (decisión Sí Consultores, dic. 2026)
- **N° de informe:** `DDMMAAAA-DD-n`.
  - Fecha del primer monitoreo.
  - Departamento: 02 Higiene, 07 Medio Ambiente.
  - Correlativo por fecha y departamento: CA y EG comparten el de 07.
- **Muestras derivadas a laboratorio:**
  - **Filtros para pesada:** código preimpreso de 3 números y 1 letra; la letra indica el tipo de filtro (ej. `123A`).
  - **Tubos:** `DDMMAA-SIGLA-n`, con la fecha del muestreo, la sigla del contaminante y un correlativo (ej. `151226-NO2-1`).
  - El informe avisa si un ID no sigue la codificación, si la fecha del tubo no coincide con la del muestreo o si un ID está repetido.

## Etapa 1 en el informe EG (v1.4.0)
- **Alcance:** solo conductos de PBA. En CABA se omite (decisión Sí Consultores).
- **Criterios:**
  - Ta = 293 K, fija por norma.
  - Fb ≥ 55 → 38,7·Fb^0,6 (Briggs, como la planilla de Sí Consultores).
  - Con sombrerete o Ts ≤ Ta, Δh = 0.
  - Conductos rectangulares con diámetro equivalente.
- **Conductos excluidos:** los de altura efectiva menor a 10 m no se suman; se informan como "Etapa I no aplicable, requiere Etapa II/III".
- **Comparación:** contra el 30 % del valor de la Tabla A (etapa elegida en el formulario, por defecto la 3ª) o de la Tabla B.
- **Redacción del resultado:** "Verifica Etapa I" o "No verifica: requiere Etapa II/III". Nunca "no cumple".
- **NOx:** como NO₂ contra el estándar de NO₂ (conservador).
- **Fondo:** sin fondo (Cb = 0); se declara en el informe.
- **Contraste:** reproduce las Etapas 1 emitidas, con diferencias menores al 0,3 % por redondeo de Fb.

## Informes de Ambiente (v1.3.0)

La estructura sigue los modelos de informe CA y EG de Sí Consultores (PBA y CABA).

| Hoja | Contenido | Fuente de los datos |
|---|---|---|
| Carátula | Cliente, título, jurisdicción, domicilio, N° de protocolo, mes y año | Registros + hoja Clientes |
| Portada | Solicitante, CUIT, Id de establecimiento, personal interviniente, objetivo, marco legal con los valores efectivamente usados | Ajustes + Normas.html |
| Cuerpo | Datos de la empresa, extracción (hora, volumen, método), datos ambientales, conducto y lecturas (EG), equipos | Registros |
| Resumen y conclusiones | Tabla de valores hallados contra el límite, conclusión redactada, conclusión por parámetro | Cálculo de la app |
| Cadena de custodia | Un certificado por N° de CDC, solo con las muestras derivadas a laboratorio | Campos de CDC del registro |
| Protocolos de informe | N° de protocolo del laboratorio por muestra; las lecturas directas se listan aparte | Registros |
| Certificados de calibración | Datos de cada equipo y su estado a la fecha de medición | Hoja Instrumentos |

**Criterios:**
- Una determinación de laboratorio sin N° de protocolo, o una calibración vencida, no frena el informe: se informa como aviso. El informe no debe emitirse con avisos abiertos.
- Si la fecha de calibración cargada en campo no coincide con la del registro de instrumentos, se informa como aviso.
- La conclusión se redacta a partir de los resultados: SUPERAN / NO SUPERAN, lista de pendientes y parámetros sin valor norma. Para EG en PBA se agrega la nota de modelación (Res. 559/19). El texto adicional del técnico va debajo.

## Res. 559/19, Anexo III: Etapa I (sondeo simple), comparada con el modelo Excel de Sí Consultores

Ecuaciones leídas de la imagen del texto oficial (páginas 7 a 9 de 35 del Anexo):

| Paso | Res. 559/19 | Modelo "Conducto n" | Comentario |
|---|---|---|---|
| Empuje | Fb = g·Vs·ds²·(Ts−Ta)/(4·Ts), con Ta = 293 K | Igual | OK |
| Elevación de la pluma | Fb < 55: uΔh = 21,4·Fb^(3/4). Fb ≥ 55: uΔh = 38,7·Fb^**(3/4)** (así figura) | Fb ≥ 55: 38,7·Fb^**0,6** | La norma impresa repite el exponente 3/4. La fórmula de Briggs, de la que viene el coeficiente 38,7, usa 0,6. Con 0,6 la pluma sube menos y la concentración es mayor (más conservador). **Decidir y dejar escrito el criterio** |
| Δh nulo | Δh = 0 si Ts < Ta **o el conducto tiene sombrerete** | No verificado en la planilla | Revisar que el modelo lo aplique |
| Altura efectiva | he = hch + Δh, para u = 1, 2, 3, 5 y 10 m/s | Igual | Método no válido si he < 10 m o si la pluma intercepta el terreno |
| Concentración relativa | Cu/Q = 0,0414·he^−1,5; C/Q = (Cu/Q)/u | Igual | En la imagen falta el signo del exponente; −1,5 es el valor físico |
| C1 | 2·Q·máx(C/Q) (factor de seguridad 2) | Igual | Las chimeneas se suman |
| Otros períodos | 15 min ×1,5 · 3 h ×0,9 · 8 h ×0,7 · 24 h ×0,4 · 3 meses ×0,12 · 1 año ×0,08 | Sin 15 min | Agregar 15 min si se compara con un valor de 15 min |
| 30 % | Dividir por 0,30 y comparar con el valor de Tabla A | Igual | |
| Fondo | Cmáx = Cp + Cb (concentración de fondo, si corresponde) | No incluye fondo | Agregar si hay datos de calidad de aire de fondo |

**OTM (Anexo IV), aplicado en la app:**
- **Diámetro:** al menos 100 mm si solo se miden gases de combustión; al menos 150 mm si se muestrean otros analitos.
- **Ubicación recomendada:** 8 D aguas abajo y 2 D aguas arriba de la última y la próxima perturbación.
- **Ubicación mínima:** 2 D aguas abajo y 0,5 D aguas arriba.
- **Plataforma:** el OTM debe quedar a 1,2–1,6 m del piso de la plataforma.
