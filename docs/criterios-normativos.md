# Criterios normativos aplicados en la app

Fuente: Dec. 351/79, texto actualizado y Anexos I a IV (Infoleg / argentina.gob.ar), entregados por el usuario el 13/12/2026.

## Vigencia de los anexos

| Anexo del Dec. 351/79 | Contenido | Situación |
|---|---|---|
| I | Reglamentación (articulado) | Vigente |
| II (art. 60) | Carga térmica: calor (TGBH) y frío | Sustituido por la Res. 295/03, art. 3°. El texto entregado ya trae el método TGBH por tasa metabólica, grupos homogéneos de exposición (GHE), valor límite permisible y valor límite de acción, analizado hora por hora |
| III (art. 61) | Contaminantes químicos (CMP) | Sustituido por la Res. 295/03, art. 4° |
| IV (arts. 71 a 84) | Iluminación y color | Vigente |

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
