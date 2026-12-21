# CENTRO

Cuaderno personal offline-first (PWA) para sostener los 4 pilares diarios con el sistema **Estándar / Piso mínimo** y la regla de **nunca fallar dos días seguidos**.

Sin frameworks, sin dependencias, sin servidores ni rastreadores. Todo vive localmente en tu navegador (`localStorage`).

## Estructura del proyecto

```text
centro/
├── index.html
├── styles.css
├── app.js
├── manifest.webmanifest
├── sw.js
├── icons/
│   ├── icon.svg
│   ├── icon-180.png
│   ├── icon-192.png
│   ├── icon-512.png
│   └── icon-maskable-512.png
├── .gitignore
├── .nojekyll
└── README.md
```

## Subir a Git y GitHub Pages

1. Descomprime este archivo y entra a la carpeta `centro/`:

```bash
cd centro
git init -b main
git add .
git commit -m "Initial commit: CENTRO PWA"
git remote add origin https://github.com/TU-USUARIO/centro.git
git push -u origin main
```

2. En GitHub, abre **Settings → Pages**.
3. En **Build and deployment → Source**, elige **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/ (root)`, y pulsa **Save**.
5. En 1–2 minutos tu app estará publicada en `https://TU-USUARIO.github.io/centro/`.

Todas las rutas (`./`) son relativas, así que funciona igual en una subcarpeta de GitHub Pages o en la raíz de Netlify Drop.

## Prueba local rápida

Como es una PWA, el Service Worker requiere `http://localhost` o `https://`:

```bash
python3 -m http.server 8000
```

Abre `http://localhost:8000` en tu navegador.

## Instalación en celular

- **Android (Chrome):** abre la URL HTTPS → menú **⋮ → Instalar y crear acceso directo → Instalar**.
- **iPhone (Safari):** abre la URL HTTPS → **Compartir → Agregar a Inicio** (con **Abrir como app web** activado).
