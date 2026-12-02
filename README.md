# DinoMate

Aventura de matemáticas con seis lecciones de suma y resta hasta 20, cinco de multiplicación, cuatro de división y un repaso combinado. Se puede recorrer el valle a solas o en familia, con objetos que se tocan, se reparten y se agrupan. [Jugar a DinoMate](https://toto2980.github.io/dinomate/)

## Pasar a la v1.1

Cerrá todas las ventanas de DinoMate y volvé a abrir el mismo ícono o dirección con conexión. Si todavía ves el mapa anterior, cerrá y abrí otra vez para activar la actualización ya descargada. Conservá los datos del sitio. El mapa incorpora los botones **Multiplicación**, **División** y **Repaso combinado**. Desde cualquiera de los dos recorridos nuevos podés empezar los cuatro desafíos opcionales de exploración.

## Abrir en la computadora

Requiere Node.js 24 y npm. Desde la carpeta del proyecto:

~~~sh
npm ci
npm test
npm run build
npm run preview
~~~

Abrí la dirección que imprima Vite. El modo de desarrollo se inicia con `npm run dev`. Usá la build de producción para probar la instalación y el modo sin conexión.

Para ejecutar el recorrido de Chromium:

~~~sh
npx playwright-core install chromium
npm run test:browser
~~~

También podés indicar un Chrome o Chromium local con la variable `DINOMATE_CHROMIUM`. El recorrido levanta un servidor local temporal bajo `/dinomate/`.

## Instalar en el celular

1. Abrí la URL HTTPS de GitHub Pages con Safari en iPhone o Chrome en Android.
2. En iPhone, tocá Compartir y **Agregar a inicio**. Si Safari ofrece **Abrir como app web**, mantenelo activado. En Android, usá **Instalar app** o **Agregar a pantalla principal** en el menú.
3. Abrí DinoMate desde su ícono con conexión. Esperá el aviso **Listo sin conexión**.
4. Activá el modo avión y volvé a abrirla desde el ícono para comprobar que podés retomar una actividad.

DinoMate lee consignas cuando el navegador ofrece una voz local en español. La misma consigna está escrita en pantalla. Borrar los datos del sitio, reinstalar el navegador o cambiar de dispositivo puede implicar empezar de nuevo. La app no sincroniza el progreso.

## Publicar una versión

Seleccioná **GitHub Actions** en **Settings → Pages**. En **Actions → Verificar y publicar DinoMate**, elegí **Run workflow** sobre `main`. El workflow ejecuta las pruebas y publica la carpeta `dist` si pasan. Las rutas relativas sirven la app bajo el subdirectorio del repositorio.

- [Configurar GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Guía de Safari de Apple](https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios)

## Primera partida

Ofrecé una exploración corta o una lección juntos. Dejá que el jugador elija probar la pista, explicar su cuenta o parar. Después pueden intentar una variante con objetos de la casa, sin pantalla.

Requisitos, decisiones y evidencia en [SRS.md](SRS.md), [DECISIONS.md](DECISIONS.md), [PEDAGOGY.md](PEDAGOGY.md) y [TESTING.md](TESTING.md).
