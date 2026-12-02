# DinoMate · Decisiones técnicas

## Versión 1.1

- Se conserva el nombre de IndexedDB, el origen, la subruta y el ID del manifest. La migración de esquema 1 a 2 añade el diagnóstico complementario y los conocimientos presentados. Conserva el número de revisión, los snapshots de ejercicios y el contador por fecha.
- Las nuevas lecciones reutilizan las sesiones de cinco actividades y el límite diario compartido. Cada tipo de tablero usa el mismo modelo de grupos, elementos por grupo, total y resto que la corrección matemática. Los movimientos del tablero se conservan en la pestaña.
- El repaso combinado elige entre habilidades presentadas, da lugar a las distintas operaciones disponibles y considera errores recientes y falta de práctica. Al migrar se toma como evidencia de presentación la práctica infantil previa.
- El panel calcula evidencia a partir de ejercicios y su tipo de representación. Para considerar afianzada una habilidad pide cuatro aciertos independientes en las últimas cinco observaciones y alguna solución correcta de tipo conceptual en esa ventana.

## Versión inicial

- **Cliente estático.** Vite y TypeScript con HTML y CSS. El navegador ejecuta todo el juego. Las ilustraciones SVG son propias y se sirven con la app.
- **IndexedDB transaccional.** Cada acción lee el estado vigente y escribe en la misma transacción si coincide la revisión. Así, dos pestañas no pueden consumir dos veces un intento o contabilizar dos veces la misma sesión. La fecha de cierre se calcula con el reloj local.
- **Un esquema inicial versionado.** La versión 1 conserva un snapshot de cada actividad y permite detectar un esquema incompatible sin iniciar de cero sobre él. Al incorporar una versión 2 habrá que implementar y probar su migración explícita.
- **Caché de instalación separado.** La build calcula el conjunto de archivos y una huella de versión. Un worker nuevo espera el cierre de las páginas activas durante una actualización. El aviso de modo offline requiere confirmación del caché.
- **Voz local.** Se filtran las voces a español con `localService === true`. La síntesis recibe la consigna, sin nombre del dino ni datos de respuestas.
- **Dificultad.** En cada actividad ordinaria se toma la última evidencia independiente de la habilidad. Con al menos cuatro aciertos en las últimas cinco observaciones se ofrece una variante del escalón siguiente si existe. Con dos errores entre las últimas tres se ofrece apoyo o un escalón anterior. Los nodos del mapa siguen disponibles.
- **Repaso.** El primer error genera una entrada por ejercicio. La siguiente lección incluye una variante con otros operandos. Una variante que sigue costando permanece en cola sin multiplicar ese mismo pendiente.
- **GitHub Pages.** Archivos propios y URLs relativas para servir la build desde la subruta del repositorio. La publicación se dispara manualmente desde el workflow luego de verificar.
