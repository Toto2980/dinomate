# DinoMate · Verificación del MVP

## Versión 1.1

Pasaron 31 pruebas de Node. El catálogo nuevo se verificó con 25.920 combinaciones de habilidad, etapa, dificultad y semilla, más 3.240 variantes equivalentes. Se comprobaron la aritmética, el divisor positivo, el resto menor al divisor, la equivalencia con la escena y las regresiones del catálogo anterior.

En Chromium con viewport móvil se probó el diagnóstico complementario, la reanudación, la manipulación por toque, la ayuda, la variante guiada, el turno adulto y el repaso limitado a conocimientos presentados. Se recargó una actividad de reparto sin red y se abrieron los cuatro paneles por operación. El mismo recorrido pasó en WebKit 27.2 en Windows con vista móvil. Se revisaron visualmente las pantallas de grupos y reparto. No se ensayó esta versión en un teléfono físico.

La actualización se ensayó compilando el commit público anterior `a64a57c`, creando una partida ficticia y sirviendo la nueva build sobre la misma dirección. El worker anterior cedió el control después del cierre de la pestaña. Se compararon los valores de IndexedDB antes y después, incluida la revisión, la sesión cooperativa, los intentos, la cola de repaso, las lecciones completas, la exploración pausada, el nombre y la voz. Se pudo responder y continuar en la v1.1. Para repetir este caso, definir `DINOMATE_PREVIOUS_DIST` con la ruta a la build anterior antes de ejecutar `npm run test:browser`.

La siguiente matriz documenta el recorrido de la versión inicial.

## Reproducir

- `npm test` ejecuta pruebas de catálogo, transiciones, estadísticas, adaptación, límite diario y precaché con Node 24.
- `npm run build` verifica TypeScript estricto y produce la PWA en `dist`.
- `npm run test:browser` ejecuta los recorridos con Chromium sobre el resultado de esa build. El README indica cómo instalar Chromium o señalar un ejecutable disponible.

## Matriz de aceptación

| Prueba | Evidencia |
|---|---|
| T01–02. Nombre, diagnóstico, omisión y reanudación | Chromium mediante teclado y toque, recarga después de pausar, continuación del segundo bloque y finalización sin afectar el límite. |
| T03. Validez matemática | La suite verifica las diez consignas iniciales, 8.192 casos generados y 800 variantes de repaso. Incluye cero, resultados únicos, rangos y correspondencia con la representación. |
| T04–05. Error, reintento y guía | Pruebas de dominio y navegador. Se corrigió un caso que bloqueaba la resolución guiada después del tercer error. |
| T06 y T09. Repaso y adaptación | Las pruebas verifican que cambien los operandos y que la adaptación use solo la evidencia independiente de práctica. |
| T07–08. Ayuda y colaboración | Transiciones verificadas con intentos de ambos actores. El recorrido de navegador abre la ayuda, registra apoyo, alterna y salta turnos adultos. |
| T10–11. Límite y persistencia | Tres cierres, intento de cuarta lección bloqueado, recarga, fecha siguiente y escrituras simultáneas desde dos pestañas verificadas en Chromium. |
| T12. Área de adultos | Estados vacío y con actividad verificados en Chromium. El acceso pide una confirmación deliberada. |
| T13. Offline | Chromium recargó bajo `/dinomate/` sin red y reanudó una lección. El manifest no produjo errores de instalabilidad en un perfil temporal normal. WebKit 27.2 con perfil de iPhone 13 activó el worker, confirmó el caché y conservó el nombre ficticio al recargar sin red. Se corrigió un tiempo de espera demasiado corto para la activación. |
| T14–15. Movimiento, voz y acceso | Pruebas con movimiento reducido, lectura silenciada, teclado, toque y anchos de 320, 390 y 1440 px. La verificación de lectura audible queda para un dispositivo con voz local en español. |
| T16. Build y subruta | TypeScript estricto, build reproducible y pruebas de recursos, manifest y worker bajo `/dinomate/`. GitHub Actions repite las pruebas antes de desplegar. |
| T17. Privacidad | El navegador observó solicitudes de un solo origen. El proyecto público incluye documentación técnica anonimizada y fixtures ficticios. |
| T18. Actualización | Chromium instaló un worker con nueva versión, esperó el cierre de la pestaña y conservó la lección al volver. La app parte del esquema 1. |
| T19. Fallo de almacenamiento | Chromium mostró un aviso cuando IndexedDB estaba bloqueado. |
| T20. Safari en dispositivo real | Pendiente de instalar desde la pantalla de inicio y comprobar recarga en modo avión, progreso y voz disponible. |

Queda pendiente la primera partida familiar. El funcionamiento pedagógico y el rendimiento táctil en el dispositivo principal se observarán durante esa prueba.
