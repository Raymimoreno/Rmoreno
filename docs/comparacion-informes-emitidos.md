# Informes emitidos vs. informe de la app (Ambiente, v1.3.0)

Revisión de 4 informes reales de Sí Consultores (2026): 2 EG (uno PBA, uno CABA), 1 CA (CABA) y 1 que se rotuló "CA" pero es un protocolo de ventilación (Higiene).
No se copian datos de clientes.

## 1. Estructura

| Sección del informe emitido | App v1.3.0 | Acción |
|---|---|---|
| Carátula, solicitante/locación/personal/objetivo | Sí (Carátula + Portada) | — |
| Evaluación: protocolo, datos de la empresa, extracción, datos ambientales, equipos | Sí (Cuerpo) | — |
| Resumen por conducto: coordenadas, hora inicio/fin, características del conducto, contaminantes (mg/Nm³ y mg/s), norma de análisis, límite de detección, instrumental | Parcial: tabla única, sin coordenadas, sin LD ni método por analito | Agregar coordenadas por conducto/punto, hora fin, LD y método |
| Etapa 1 (Res. 559/19) por conducto + hoja "Cálculo de concentración" con suma de conductos | No | Implementar (ver §3) |
| Opacidad Bacharach (humos negros) con referencia Dec. 198/06 Anexo IV (vehículos diésel) | No (solo opacidad % y Ringelmann PBA) | Agregar, con tipo de motor por conducto |
| Resultados puntuales (lecturas cada 15 min: hora, velocidad, T salida, ppm) | Parcial: lecturas en el Cuerpo | Hoja propia |
| Croquis de ubicación y registro fotográfico | No | Anexo con fotos de Drive (pie: punto, fecha y hora) |
| Cadena de custodia | Sí, generada | Además permitir adjuntar la CDC/protocolo **emitidos por el laboratorio externo** (N° propio) |
| Protocolo de laboratorio | Sí | — |
| Certificados de calibración (internos "C…" y externos) | Lista con vigencia | Adjuntar PDFs desde el link del registro de Instrumentos |

## 2. Numeración
- Los informes usan `EG ddmmaaaa-n` (EG) y `CAddmmaa-n` (CA), y el protocolo de laboratorio `CAddmmaa-01`. Son tres formatos distintos.
- La app usa `CA ddmmaaaa-n` / `EG ddmmaaaa-n`. Hay que fijar uno solo.

## 3. Etapa 1: cómo la aplican los informes
- **Fórmulas:**
  - Fb con Ta = 293 K.
  - uΔh = 21,4·Fb^0,75 si Fb < 55. Calculan también 38,7·Fb^0,6, el criterio de la planilla para Fb ≥ 55.
  - Para cada velocidad de viento u = 1, 2, 3, 5 y 10 m/s:
    - Δh = uΔh/u
    - he = hch + Δh
    - Cu/Q = 0,0414·he^-1,5
    - C/Q = (Cu/Q)/u
  - C(1 h) = 2·Q·máx(C/Q)/0,30.
  - Factores para los demás tiempos: 0,9 (3 h), 0,7 (8 h), 0,4 (24 h), 0,12 (3 meses) y 0,08 (1 año).
  - Resultado: mg/m³ × 1000 = µg/m³. Se suman los conductos.
- **Desvíos encontrados respecto de la Res. 559/19, Anexo III:**
  1. **Ta:** un informe usa la temperatura medida (292 K). La norma la fija en 293 K como "parámetro supuesto".
  2. **Altura efectiva menor a 10 m:** un informe aplica la Etapa I con he entre 7,2 y 9,5 m. La norma dice que el método "no debe ser utilizado con fuentes de emisión cuya altura efectiva es menor que 10 m". Ese resultado no es válido; corresponde Etapa II/III o justificar otro método.
  3. **Conclusión de incumplimiento:** un informe concluye "No cumple" porque C/0,30 supera la norma. La Etapa I es un sondeo: si supera el 30 %, **no** demuestra incumplimiento, sino que obliga a pasar a la Etapa II o III. La redacción correcta es "No verifica en Etapa I; requiere Etapa II/III".
  4. **NOx contra NO₂:** el mismo informe compara NOx total (como NO₂) con el estándar de NO₂. Es conservador, pero debe decirse en el informe. Si se quiere refinar, aplicar una relación NO₂/NOx justificada en Etapa II/III.
  5. **Aplicación en CABA:** la Res. 559/19 es de PBA. En CABA se puede usar como herramienta de referencia, pero hay que declararlo así y no presentarlo como exigencia normativa.
  6. **Sin la Etapa I completa:** ningún informe aplica el factor de 15 min ni el fondo Cb, ni considera el sombrerete (Δh = 0).

## 4. Errores de edición en los emitidos (para el control de calidad)
- **Restos de plantilla:**
  - "Colocar otra bomba con modelo".
  - "funcionamiento plano" (¿pleno?).
  - CDC de filtros Bacharach medidos in situ con "Refrigerada".
- **Opacidad Bacharach:** el marco legal fija 5 (aspirado o turbo con LDA) y 6 (turbo). La tabla de resultados pone 5 en las dos columnas.
- **Conclusión de la opacidad:** dice "EXCEDE el valor de 6" para un resultado igual a 6. Falta declarar el tipo de motor de cada conducto.
- **CA con un solo punto a barlovento:** mide fondo, no el impacto de la fuente. Para evaluar el impacto hace falta al menos un punto a sotavento.
- **CA de 62 minutos comparado en forma global** con estándares de 8 h y de 1 año: solo es válida la comparación con el estándar de 1 h. Para los demás tiempos, hay que decir "no comparable" o declarar el supuesto.
- **Protocolo de ventilación rotulado "INFORME_CA":** es de Higiene (renovaciones de aire), no calidad de aire ambiental.

## 5. Lo que la app ya controla de esto
- Compara cada resultado solo con el estándar del período que se carga. Si la norma no fija valor para ese período, lo avisa.
- **No** controla que la duración del muestreo (hora de inicio y fin) sea coherente con el período elegido. Hay que agregar ese aviso.
- "Pendiente" en lugar de 0.
- Los avisos de calibración vencida o distinta de la del registro.
- El OTM y su ubicación.
