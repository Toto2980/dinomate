# DinoMate · Especificación técnica pública del MVP

PWA móvil estática en español rioplatense para practicar sumas y restas enteras no negativas hasta 20. Esta versión describe requisitos de producto con ejemplos genéricos.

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

Quedan para iteraciones posteriores la exportación de progreso, los nuevos temas y los ajustes configurables para adultos.
