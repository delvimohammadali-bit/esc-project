# Forma Website Builder

Forma turns a project brief into a downloadable website package with four separate, linked webpages. The builder uses HTML, CSS, and plain JavaScript. It runs in the browser and does not require a backend or package installation.

## Project files

- `index.html` — builder landing page, six template choices, and project brief form.
- `template-editorial.html`, `template-minimal.html`, `template-bold.html`, `template-playful.html`, `template-luxe.html`, and `template-nature.html` — separate preview webpages linked from the template cards.
- `styles.css` — responsive styling for the builder.
- `script.js` — form handling, photo uploads, page generation, preview, and ZIP export.
- `template-preview.css` and `template-preview.js` — the responsive sample websites and Desktop, Tablet, and Phone preview controls.
- `assets/tree-logo.svg` — compact geometric tree logo used by the builder and generated sites.

## Generated website package

The download contains four actual webpages, each with navigation links to all four page files:

- `index.html` — Home
- `about.html` — About
- `services.html` — Services
- `contact.html` — Contact
- `site.css` — shared styles for the generated pages
- `assets/` — the Forma tree mark and any uploaded logo or photos

The six starter templates are Editorial, Minimal, Bold, Playful, Luxe, and Nature. Each card opens its own modeled sample website. Use the Desktop, Tablet, and Phone controls on both the template sample and the generated-site live preview to see the layout adapt. Editorial uses blue shades, and Luxe uses black and gold. The template preview links back to the builder with that design selected. The builder also accepts a detailed brief and up to four photos.

## Run locally on macOS

Open this folder in VS Code. From **Terminal → New Terminal**, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://localhost:8000](http://localhost:8000) in a browser. Keep the terminal open while using the builder. Press **Control+C** in the terminal to stop the server.

## How generation works

1. `readBrief()` gathers the form inputs.
2. A selected template and the brief determine the generated page content and shared stylesheet.
3. The preview is built from the Home page and can switch between the four pages.
4. The ZIP writer stores the four HTML pages, stylesheet, logo, and uploaded photos in one archive.

Text and uploaded images are handled locally in the browser. The built-in logo is a compact SVG adaptation of the supplied tree artwork. Replace `assets/tree-logo.svg` to use the original image file exactly if you have its source image saved separately.
