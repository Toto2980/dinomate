# DinoMate · Especificación de requisitos v1.1

PWA móvil en español rioplatense para explorar las cuatro operaciones. Suma y resta conservan el rango hasta 20. Las nuevas operaciones usan enteros pequeños y productos de hasta 100.

| Identificador | Criterio de aceptación |
|---|---|
| RF-01 | Nombrar al dinosaurio y conservar ese nombre al volver. |
| RF-02 | Guía visual original, consigna escrita y lectura repetible si existe voz local en español. Silencio disponible. |
| RF-03 | Camino de seis lecciones, avance visible y recomendación derivada de la exploración. |
| RF-04 | Diez actividades de exploración en dos bloques, con omisión y reanudación, sin nota. |
| RF-05–06 | Operaciones correctas hasta 20, con agrupación, retirada de objetos, recta y respuesta numérica. |
| RF-07–09 | Una pista tras el primer error, apoyo guiado, salida libre y variante de repaso en una lección posterior. |
| RF-10 | Adaptación determinista por habilidad. La evidencia de práctica independiente del niño se evalúa aparte. |
| RF-11–13 | Juego solo o por turnos, posibilidad de saltar el turno adulto y ayuda contextual con registro de asistencia. |
| RF-14–15 | Tres lecciones completas por fecha local. Cierre amable y actividad opcional fuera de pantalla. |
| RF-16–18 | Seguimiento básico, progreso local, guardado transaccional y reanudación de sesión. |
| RF-19 | Manifest, instalación y uso offline tras precarga exitosa. |
| RF-20 | Entrada deliberada al área de adultos mediante confirmación simple. |

La exploración no consume el límite. Las lecciones tienen cinco ejercicios. Los contenidos cubren conteo y comparación, suma y resta hasta 10, operaciones hasta 20 sin cruzar y cruzando 10, y problemas breves.

Usa Vite, TypeScript estricto, IndexedDB y un service worker con recursos propios. Elegir voz local e iniciar lectura requiere interacción. Los datos del sitio pueden depender del navegador, la instalación y el origen. La interfaz presenta alternativas táctiles y por teclado, movimiento reducido y mensajes que se entienden sin depender del color. Chrome Android y Safari iOS son plataformas objetivo.

## Ampliación autorizada el 2 de diciembre de 2026

| ID | Resultado que debe poder comprobarse |
|---|---|
| RF-29 | Abrir los caminos de multiplicación y división con cualquier historial. Una presentación y un ejemplo preceden a la práctica de cada concepto. |
| RF-30 | Construir grupos iguales, saltar de 2, 5 y 10, relacionar suma repetida y producto, organizar filas y columnas y girarlas para ver la conmutatividad. Practicar otras tablas y estrategias mentales progresivamente. |
| RF-31 | Repartir por igual y formar grupos de tamaño dado. Conectar el reparto con el producto inverso. En la lección avanzada distinguir grupos completos y sobrantes. Todos los divisores son positivos. |
| RF-32 | Pasar de objetos y apoyo visual al símbolo, a una situación cotidiana y al repaso. Después de guía intensiva ofrecer una variante equivalente. La ayuda, turnos y cap diario se conservan en los tres caminos. |
| RF-33 | Explorar grupos y repartos mediante un diagnóstico complementario independiente y reanudable. Mantener la exploración anterior y su resultado. |
| RF-34 | Mezclar conocimientos ya presentados según evidencia individual y errores, incluyendo las cuatro operaciones cuando corresponda. |
| RF-35 | Ver por operación el nivel orientativo, habilidades con evidencia, errores, resolución independiente y asistida, y recomendación de refuerzo. Identificar el tipo de tarea para interpretar los resultados. |
| RNF-15 | Actualizar en el mismo origen y subruta conservando nombre, preferencias, intentos, sesión activa, diagnóstico, repaso y límite. Ensayar la transición desde la versión publicada antes de desplegar. |
| RNF-16 | Verificar aritmética, manipulaciones, cooperación, móvil, actualización y funcionamiento offline. Registrar por separado los ensayos en dispositivos físicos. |

Se reutilizan el motor de sesiones, el almacenamiento transaccional, la voz local, la arquitectura estática y el precaché. La ampliación excluye algoritmos escritos de división, decimales y negativos.
