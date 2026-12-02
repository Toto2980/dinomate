# DinoMate · Decisiones técnicas

- **Cliente estático.** Vite y TypeScript con HTML y CSS. El navegador ejecuta todo el juego. Las ilustraciones SVG son propias y se sirven con la app.
- **IndexedDB transaccional.** Cada acción lee el estado vigente y escribe en la misma transacción si coincide la revisión. Así, dos pestañas no pueden consumir dos veces un intento o contabilizar dos veces la misma sesión. La fecha de cierre se calcula con el reloj local.
- **Un esquema inicial versionado.** La versión 1 conserva un snapshot de cada actividad y permite detectar un esquema incompatible sin iniciar de cero sobre él. Al incorporar una versión 2 habrá que implementar y probar su migración explícita.
- **Caché de instalación separado.** La build calcula el conjunto de archivos y una huella de versión. Un worker nuevo espera el cierre de las páginas activas durante una actualización. El aviso de modo offline requiere confirmación del caché.
- **Voz local.** Se filtran las voces a español con `localService === true`. La síntesis recibe la consigna, sin nombre del dino ni datos de respuestas.
- **Dificultad.** En cada actividad ordinaria se toma la última evidencia independiente de la habilidad. Con al menos cuatro aciertos en las últimas cinco observaciones se ofrece una variante del escalón siguiente si existe. Con dos errores entre las últimas tres se ofrece apoyo o un escalón anterior. Los nodos del mapa siguen disponibles.
- **Repaso.** El primer error genera una entrada por ejercicio. La siguiente lección incluye una variante con otros operandos. Una variante que sigue costando permanece en cola sin multiplicar ese mismo pendiente.
- **GitHub Pages.** Archivos propios y URLs relativas para servir la build desde la subruta del repositorio. La publicación se dispara manualmente desde el workflow luego de verificar.
