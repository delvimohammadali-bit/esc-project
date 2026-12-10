/*
 * Forma's website builder.
 * This file handles template selection, the project brief, local image uploads,
 * four-page HTML generation, browser preview, and ZIP export.
 */

const form = document.querySelector('#briefForm');
const generateButton = document.querySelector('#generateButton');
const downloadButton = document.querySelector('#downloadButton');
const previewWrap = document.querySelector('#previewWrap');
const pageSelect = document.querySelector('#pageSelect');
const toast = document.querySelector('#toast');
const colorInput = document.querySelector('#accentColor');
const colorValue = document.querySelector('#colorValue');
const templateInput = document.querySelector('#templateChoice');

const MAX_IMAGE_SIZE = 8 * 1024 * 1024;
const MAX_PHOTOS = 4;
const encoder = new TextEncoder();
let generatedPages = [];
let selectedLogo = null;
let selectedPhotos = [];
let defaultLogoDataUrl = '';
let defaultLogoPromise = Promise.resolve();
let notificationTimer;
let previewDevice = 'desktop';

const templateSettings = {
  editorial: {
    name: 'Editorial', page: '#f1f6fb', text: '#233b55', muted: '#647b91', surface: '#e1ebf4', accent: '#4e7eaa', font: 'serif', radius: '3px', hero: 'split'
  },
  minimal: {
    name: 'Minimal', page: '#fbfbf8', text: '#222925', muted: '#737a75', surface: '#f0f1ed', font: 'sans', radius: '2px', hero: 'minimal'
  },
  bold: {
    name: 'Bold', page: '#1b211e', text: '#f4f4ec', muted: '#c3c9bd', surface: '#282f2a', font: 'sans', radius: '0px', hero: 'bold'
  },
  playful: {
    name: 'Playful', page: '#fff8ef', text: '#362d28', muted: '#786d62', surface: '#fae8d9', font: 'rounded', radius: '18px', hero: 'playful'
  },
  luxe: {
    name: 'Luxe', page: '#151515', text: '#f3ead6', muted: '#c4b58f', surface: '#24211b', accent: '#c9a442', font: 'serif', radius: '0px', hero: 'luxe'
  },
  nature: {
    name: 'Nature', page: '#edf2e7', text: '#24372b', muted: '#697c67', surface: '#dce8d1', font: 'serif', radius: '9px', hero: 'nature'
  }
};

// A template preview page can send its choice back to the builder in the URL.
const requestedTemplate = new URLSearchParams(window.location.search).get('template');
if (requestedTemplate && templateSettings[requestedTemplate]) {
  templateInput.value = requestedTemplate;
  const selectedSettings = templateSettings[requestedTemplate];
  if (selectedSettings.accent) {
    colorInput.value = selectedSettings.accent;
    colorValue.textContent = selectedSettings.accent.toUpperCase();
  }
}

/* Keep user text safe when it is inserted into generated HTML. */
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function readBrief() {
  return {
    name: document.querySelector('#siteName').value.trim(),
    description: document.querySelector('#description').value.trim(),
    audience: document.querySelector('#audience').value.trim(),
    goal: document.querySelector('#goal').value,
    services: document.querySelector('#services').value.trim(),
    details: document.querySelector('#details').value.trim(),
    email: document.querySelector('#email').value.trim(),
    phone: document.querySelector('#phone').value.trim(),
    location: document.querySelector('#location').value.trim(),
    social: document.querySelector('#social').value.trim(),
    tagline: document.querySelector('#tagline').value.trim(),
    accent: colorInput.value,
    template: templateInput.value
  };
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(notificationTimer);
  notificationTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

/* Read the small bundled Forma tree mark for same-origin preview embedding. */
async function loadDefaultLogo() {
  try {
    const response = await fetch('assets/tree-logo.svg');
    if (!response.ok) throw new Error('Could not load the Forma logo.');
    const svg = await response.text();
    defaultLogoDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } catch (error) {
    defaultLogoDataUrl = '';
  }
}

/* Convert an image file to a data URL so it can appear in the preview and ZIP. */
function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Choose a PNG, JPG, or WebP image.'));
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      reject(new Error(`${file.name} is larger than 8 MB.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name,
      type: file.type,
      dataUrl: String(reader.result)
    });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function renderUploadList(target, images, onRemove) {
  target.replaceChildren();
  images.forEach((image, index) => {
    const item = document.createElement('div');
    item.className = 'upload-item';

    const thumbnail = document.createElement('img');
    thumbnail.src = image.dataUrl;
    thumbnail.alt = '';

    const name = document.createElement('span');
    name.textContent = image.name;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'upload-remove';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${image.name}`);
    remove.addEventListener('click', () => onRemove(index));

    item.append(thumbnail, name, remove);
    target.append(item);
  });
}

function handleLogoSelection(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  readImageFile(file)
    .then((image) => {
      selectedLogo = image;
      renderUploadList(document.querySelector('#logoList'), [image], () => {
        selectedLogo = null;
        event.target.value = '';
        renderUploadList(document.querySelector('#logoList'), [], () => {});
      });
      showToast('Your logo is ready to use.');
    })
    .catch((error) => showToast(error.message));
}

function handlePhotoSelection(event) {
  const files = Array.from(event.target.files || []);
  if (files.length > MAX_PHOTOS) {
    showToast(`Choose up to ${MAX_PHOTOS} photos.`);
  }

  Promise.all(files.slice(0, MAX_PHOTOS).map(readImageFile))
    .then((images) => {
      selectedPhotos = images;
      renderPhotoList();
      showToast(`${images.length} photo${images.length === 1 ? '' : 's'} added.`);
    })
    .catch((error) => showToast(error.message));
}

function renderPhotoList() {
  renderUploadList(document.querySelector('#photoList'), selectedPhotos, (index) => {
    selectedPhotos.splice(index, 1);
    document.querySelector('#photoUpload').value = '';
    renderPhotoList();
  });
}

/* The four navigation items are separate HTML files in the downloaded site. */
function buildNavigation(activePage) {
  const links = [
    ['index.html', 'Home'],
    ['about.html', 'About'],
    ['services.html', 'Services'],
    ['contact.html', 'Contact']
  ];

  return links.map(([href, label]) => `
    <a href="${href}"${href === activePage ? ' aria-current="page"' : ''}>${label}</a>
  `).join('');
}

function getCallToAction(goal) {
  const labels = {
    contact: 'Get in touch',
    booking: 'Book now',
    sales: 'Shop now',
    portfolio: 'View my work',
    information: 'Learn more'
  };
  return labels[goal] || labels.contact;
}

function getServiceList(value) {
  const items = value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
  return items.length ? items.slice(0, 6) : ['Thoughtful service', 'Made for you', 'A better experience'];
}

function getPageStyles(settings, accent) {
  const headingFont = settings.font === 'serif' ? "'Playfair Display', Georgia, serif" : "'DM Sans', sans-serif";
  const bodyFont = settings.font === 'rounded' ? "'DM Sans', sans-serif" : "'DM Sans', sans-serif";

  return `
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap');
    :root {
      --page: ${settings.page};
      --text: ${settings.text};
      --muted: ${settings.muted};
      --surface: ${settings.surface};
      --accent: ${accent};
      --radius: ${settings.radius};
      --heading-font: ${headingFont};
      --body-font: ${bodyFont};
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; color: var(--text); background: var(--page); font-family: var(--body-font); }
    a { color: inherit; }
    .site-nav { min-height: 76px; padding: 12px max(24px, calc((100vw - 1120px) / 2)); display: flex; justify-content: space-between; align-items: center; gap: 20px; border-bottom: 1px solid color-mix(in srgb, var(--text) 13%, transparent); }
    .site-brand { display: flex; align-items: center; gap: 9px; text-decoration: none; font-weight: 700; letter-spacing: -.04em; }
    .site-brand img { width: 32px; height: 32px; object-fit: contain; border-radius: 7px; }
    .site-links { display: flex; gap: 22px; align-items: center; }
    .site-links a { text-decoration: none; font-size: 12px; color: var(--muted); }
    .site-links a[aria-current="page"] { color: var(--text); font-weight: 700; }
    .site-links a:last-child, .site-button { padding: 11px 15px; border-radius: var(--radius); color: #fff; background: var(--text); text-decoration: none; font-size: 11px; font-weight: 600; }
    .page-main { max-width: 1120px; min-height: 66vh; margin: auto; padding: 68px 28px 80px; }
    .eyebrow { color: var(--muted); font: 9px 'DM Mono', monospace; letter-spacing: .14em; text-transform: uppercase; }
    h1, h2, h3 { font-family: var(--heading-font); }
    h1 { max-width: 800px; margin: 16px 0; font-size: clamp(42px, 7vw, 76px); line-height: .99; letter-spacing: -.065em; font-weight: 500; }
    h2 { margin: 12px 0; font-size: clamp(28px, 4vw, 43px); line-height: 1.08; letter-spacing: -.045em; font-weight: 500; }
    p { line-height: 1.8; }
    .lead { max-width: 650px; color: var(--muted); font-size: 15px; }
    .hero-layout { display: grid; grid-template-columns: 1.05fr .95fr; gap: 56px; align-items: center; }
    .hero-media { min-height: 360px; overflow: hidden; display: grid; place-items: center; border-radius: var(--radius); background: linear-gradient(145deg, var(--surface), color-mix(in srgb, var(--accent) 24%, var(--surface))); }
    .hero-media img { width: 100%; height: 360px; display: block; object-fit: cover; }
    .hero-placeholder { color: var(--muted); font: italic 25px var(--heading-font); }
    .site-button { display: inline-flex; margin-top: 15px; }
    .content-panel { margin-top: 34px; padding: 28px; border-radius: var(--radius); background: var(--surface); }
    .card-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 28px; }
    .content-card { min-height: 130px; padding: 21px; border-radius: var(--radius); background: var(--page); }
    .content-card h3 { margin: 0 0 9px; font-size: 16px; }
    .content-card p { margin: 0; color: var(--muted); font-size: 12px; }
    .gallery { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 24px; }
    .gallery img { width: 100%; height: 230px; object-fit: cover; border-radius: var(--radius); }
    .detail-copy { white-space: pre-line; color: var(--muted); }
    .contact-list { display: flex; flex-wrap: wrap; gap: 12px 24px; margin-top: 24px; }
    .contact-list a { color: var(--text); text-decoration-thickness: 1px; text-underline-offset: 3px; }
    .site-footer { min-height: 76px; padding: 18px max(24px, calc((100vw - 1120px) / 2)); display: flex; align-items: center; justify-content: space-between; gap: 16px; border-top: 1px solid color-mix(in srgb, var(--text) 13%, transparent); color: var(--muted); font-size: 10px; }
    .site-footer nav { display: flex; gap: 18px; }
    .site-footer a { text-decoration: none; }
    .design-bold h1 { text-transform: uppercase; font-weight: 700; letter-spacing: -.08em; }
    .design-playful h1 { letter-spacing: -.04em; }
    .design-luxe .eyebrow { letter-spacing: .25em; }
    .design-nature .content-panel { border: 1px solid color-mix(in srgb, var(--text) 12%, transparent); }
    @media (max-width: 680px) {
      .site-nav { padding: 12px 16px; min-height: 64px; }
      .site-links { gap: 10px; }
      .site-links a { font-size: 10px; }
      .site-links a:last-child { padding: 9px; }
      .page-main { padding: 46px 19px 60px; }
      .hero-layout { grid-template-columns: 1fr; gap: 25px; }
      .hero-media, .hero-media img { min-height: 270px; height: 270px; }
      .card-grid, .gallery { grid-template-columns: 1fr; }
      .gallery img { height: 250px; }
      .content-panel { padding: 20px; }
      .site-footer { padding: 18px; flex-wrap: wrap; }
    }
  `;
}

function getPhotoSources(previewMode) {
  return selectedPhotos.map((photo, index) => ({
    name: photo.name,
    preview: photo.dataUrl,
    exported: `assets/photo-${index + 1}.${photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg'}`,
    type: photo.type
  })).map((photo) => ({ ...photo, src: previewMode ? photo.preview : photo.exported }));
}

function makePageShell({ pageName, title, body, nav, settings, brief, previewMode, logoSrc }) {
  const styleText = getPageStyles(settings, brief.accent);
  const stylesheet = previewMode ? `<style>${styleText}</style>` : '<link rel="stylesheet" href="site.css">';
  const designClass = `design-${settings.hero}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(brief.description.slice(0, 155))}">
  <title>${escapeHtml(title)} · ${escapeHtml(brief.name)}</title>
  ${stylesheet}
</head>
<body class="${designClass}">
  <header class="site-nav">
    <a class="site-brand" href="index.html"><img src="${logoSrc}" alt="">${escapeHtml(brief.name)}</a>
    <nav class="site-links" aria-label="Main navigation">${nav}</nav>
  </header>
  <main class="page-main">${body}</main>
  <footer class="site-footer">
    <a href="index.html">${escapeHtml(brief.name)}</a>
    <span>${escapeHtml(brief.location || brief.tagline || 'Made with care.')}</span>
    <nav aria-label="Footer navigation">
      <a href="index.html">Home</a><a href="about.html">About</a><a href="services.html">Services</a><a href="contact.html">Contact</a>
    </nav>
  </footer>
</body>
</html>`;
}

function makeWebsitePages(brief, previewMode) {
  const settings = templateSettings[brief.template] || templateSettings.editorial;
  const logoSrc = previewMode
    ? (selectedLogo?.dataUrl || defaultLogoDataUrl)
    : (selectedLogo ? `assets/${safeAssetName(selectedLogo.name, 'logo')}` : 'assets/tree-logo.svg');
  const photos = getPhotoSources(previewMode);
  const heroImage = photos[0]?.src;
  const cta = getCallToAction(brief.goal);
  const serviceItems = getServiceList(brief.services);
  const audienceLine = brief.audience
    ? `<p class="lead"><strong>Made for:</strong> ${escapeHtml(brief.audience)}</p>`
    : '';
  const locationLine = brief.location ? `<p class="lead">Based in ${escapeHtml(brief.location)}.</p>` : '';
  const detailsBlock = brief.details
    ? `<section class="content-panel"><p class="eyebrow">MORE TO KNOW</p><h2>Good to know.</h2><p class="detail-copy">${escapeHtml(brief.details)}</p></section>`
    : '';
  const serviceCards = serviceItems.map((service, index) => `
    <article class="content-card">
      <span class="eyebrow">0${index + 1} / OFFERING</span>
      <h3>${escapeHtml(service)}</h3>
      <p>${escapeHtml(brief.description)}</p>
    </article>
  `).join('');
  const gallery = photos.length > 1 ? `
    <div class="gallery" aria-label="Photo gallery">
      ${photos.slice(1).map((photo) => `<img src="${photo.src}" alt="${escapeHtml(photo.name)}">`).join('')}
    </div>
  ` : '';
  const contactItems = [
    brief.email ? `<a href="mailto:${escapeHtml(brief.email)}">${escapeHtml(brief.email)}</a>` : '',
    brief.phone ? `<a href="tel:${escapeHtml(brief.phone.replace(/[^+\d]/g, ''))}">${escapeHtml(brief.phone)}</a>` : '',
    brief.location ? `<span>${escapeHtml(brief.location)}</span>` : '',
    safeSocialUrl(brief.social) ? `<a href="${escapeHtml(safeSocialUrl(brief.social))}" target="_blank" rel="noopener noreferrer">Social profile ↗</a>` : ''
  ].filter(Boolean).join('');

  const bodies = {
    'index.html': `
      <section class="hero-layout">
        <div>
          <p class="eyebrow">${escapeHtml(settings.name)} · ${escapeHtml(brief.location || 'Welcome')}</p>
          <h1>${escapeHtml(makeHeadline(brief.description))}</h1>
          <p class="lead">${escapeHtml(brief.description)}</p>
          ${audienceLine}
          <a class="site-button" href="contact.html">${cta} ↗</a>
        </div>
        <div class="hero-media">
          ${heroImage ? `<img src="${heroImage}" alt="Photo for ${escapeHtml(brief.name)}">` : `<span class="hero-placeholder">${escapeHtml(brief.tagline || brief.name)}</span>`}
        </div>
      </section>
      <section class="content-panel">
        <p class="eyebrow">WHAT WE DO</p><h2>A thoughtful place to begin.</h2>
        <div class="card-grid">${serviceCards}</div>
      </section>
      ${detailsBlock}
    `,
    'about.html': `
      <section>
        <p class="eyebrow">ABOUT ${escapeHtml(brief.name).toUpperCase()}</p>
        <h1>${escapeHtml(brief.tagline || 'A little more about us.')}</h1>
        <p class="lead">${escapeHtml(brief.description)}</p>
        ${audienceLine}${locationLine}
        ${detailsBlock}
      </section>
    `,
    'services.html': `
      <section>
        <p class="eyebrow">OUR OFFERINGS</p><h1>What we can do <em>for you.</em></h1>
        <p class="lead">Explore the products, services, or experiences from ${escapeHtml(brief.name)}.</p>
        <div class="card-grid">${serviceCards}</div>
        ${gallery}
        ${detailsBlock}
      </section>
    `,
    'contact.html': `
      <section class="hero-layout">
        <div>
          <p class="eyebrow">LET'S CONNECT</p><h1>Start a conversation.</h1>
          <p class="lead">${escapeHtml(brief.description)}</p>
          <div class="contact-list">${contactItems || `<a href="mailto:hello@example.com">Email ${escapeHtml(brief.name)}</a>`}</div>
          <a class="site-button" href="mailto:${escapeHtml(brief.email || 'hello@example.com')}">${cta} ↗</a>
        </div>
        <div class="hero-media"><span class="hero-placeholder">${escapeHtml(brief.location || 'We’d love to hear from you.')}</span></div>
      </section>
      ${detailsBlock}
    `
  };

  return Object.entries(bodies).map(([pageName, body]) => ({
    name: pageName,
    content: makePageShell({
      pageName,
      title: pageName.replace('.html', '').replace(/^./, (letter) => letter.toUpperCase()),
      body,
      nav: buildNavigation(pageName),
      settings,
      brief,
      previewMode,
      logoSrc
    })
  }));
}

function makeHeadline(description) {
  const firstSentence = description.split(/[.!?]/)[0].trim();
  if (firstSentence.length <= 74) return firstSentence;
  return `${firstSentence.slice(0, 70).replace(/\s+\S*$/, '')}…`;
}

function safeAssetName(filename, fallback) {
  const extension = filename.match(/\.(png|jpe?g|webp)$/i)?.[0]?.toLowerCase() || '.png';
  const baseName = filename.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${baseName || fallback}${extension}`;
}

function safeSocialUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch (error) {
    return '';
  }
}

function renderSelectedPage() {
  const requestedPage = pageSelect.value;
  const page = generatedPages.find((item) => item.name === requestedPage) || generatedPages[0];
  if (!page) return;

  const frame = document.createElement('iframe');
  frame.title = `${page.name.replace('.html', '')} page preview`;
  frame.setAttribute('sandbox', 'allow-same-origin allow-popups');
  frame.srcdoc = page.content;
  previewWrap.dataset.device = previewDevice;
  previewWrap.replaceChildren(frame);
}

function setPreviewDevice(device) {
  previewDevice = device;
  previewWrap.dataset.device = device;
  document.querySelectorAll('[data-preview-device]').forEach((button) => {
    const active = button.dataset.previewDevice === device;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const labels = { desktop: 'Desktop · 100%', tablet: 'Tablet · 760 px', phone: 'Phone · 390 px' };
  document.querySelector('#liveDeviceStatus').textContent = labels[device];
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toBytes(file) {
  if (file.bytes) return file.bytes;
  return encoder.encode(file.content);
}

function joinByteArrays(arrays) {
  const size = arrays.reduce((total, item) => total + item.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  arrays.forEach((item) => {
    result.set(item, offset);
    offset += item.length;
  });
  return result;
}

/* Create a small ZIP using the standard uncompressed (STORE) format. */
function createZip(files) {
  const localRecords = [];
  const centralRecords = [];
  let localOffset = 0;

  files.forEach((file) => {
    const filename = encoder.encode(file.name);
    const content = toBytes(file);
    const checksum = crc32(content);
    const local = new Uint8Array(30 + filename.length + content.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x0021, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, content.length, true);
    localView.setUint32(22, content.length, true);
    localView.setUint16(26, filename.length, true);
    localView.setUint16(28, 0, true);
    local.set(filename, 30);
    local.set(content, 30 + filename.length);
    localRecords.push(local);

    const central = new Uint8Array(46 + filename.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x0021, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, content.length, true);
    centralView.setUint32(24, content.length, true);
    centralView.setUint16(28, filename.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    central.set(filename, 46);
    centralRecords.push(central);
    localOffset += local.length;
  });

  const centralDirectory = joinByteArrays(centralRecords);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralDirectory.length, true);
  endView.setUint32(16, localOffset, true);
  endView.setUint16(20, 0, true);

  return joinByteArrays([...localRecords, centralDirectory, end]);
}

function dataUrlToBytes(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mimeType = header.match(/data:([^;]+)/)?.[1] || 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return { mimeType, bytes };
}

function makeDownloadFiles(brief) {
  const settings = templateSettings[brief.template] || templateSettings.editorial;
  const files = makeWebsitePages(brief, false).map((page) => ({
    name: page.name,
    content: page.content
  }));
  files.push({ name: 'site.css', content: getPageStyles(settings, brief.accent) });
  files.push({ name: 'assets/tree-logo.svg', content: null, bytes: encoder.encode(treeLogoSvg) });

  if (selectedLogo) {
    const image = dataUrlToBytes(selectedLogo.dataUrl);
    files.push({
      name: `assets/${safeAssetName(selectedLogo.name, 'logo')}`,
      bytes: image.bytes
    });
  }

  selectedPhotos.forEach((photo, index) => {
    const image = dataUrlToBytes(photo.dataUrl);
    files.push({
      name: `assets/photo-${index + 1}.${photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg'}`,
      bytes: image.bytes
    });
  });

  return files;
}

function downloadWebsite() {
  const brief = readBrief();
  const archive = createZip(makeDownloadFiles(brief));
  const blob = new Blob([archive], { type: 'application/zip' });
  const link = document.createElement('a');
  const siteName = brief.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-website';
  const url = URL.createObjectURL(blob);

  link.href = url;
  link.download = `${siteName}-website.zip`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  showToast('Your four-page website ZIP has downloaded.');
}

async function generateWebsite(event) {
  event.preventDefault();
  if (!form.reportValidity()) return;

  generateButton.disabled = true;
  generateButton.textContent = 'Building your four pages…';
  document.querySelector('#previewStatus').textContent = 'Generating Home, About, Services, and Contact pages…';
  await defaultLogoPromise;

  window.setTimeout(() => {
    generatedPages = makeWebsitePages(readBrief(), true);
    pageSelect.value = 'index.html';
    renderSelectedPage();
    downloadButton.disabled = false;
    generateButton.disabled = false;
    generateButton.innerHTML = 'Update my four-page site <span aria-hidden="true">↗</span>';
    document.querySelector('#previewStatus').textContent = '4 linked webpages are ready';
    showToast('Your Home, About, Services, and Contact pages are ready.');
  }, 100);
}

function selectTemplate(button) {
  document.querySelectorAll('.template-card').forEach((card) => {
    const selected = card === button;
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
  });
  templateInput.value = button.dataset.template;
  showToast(`${templateSettings[templateInput.value].name} template selected.`);
}

function bindPhotoDrop(box, input) {
  box.addEventListener('dragover', (event) => {
    event.preventDefault();
    box.classList.add('dragging');
  });
  box.addEventListener('dragleave', () => box.classList.remove('dragging'));
  box.addEventListener('drop', (event) => {
    event.preventDefault();
    box.classList.remove('dragging');
    if (event.dataTransfer.files.length) {
      input.files = event.dataTransfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

/* A text copy is kept here so the SVG can be included inside the ZIP archive. */
const treeLogoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g"><stop stop-color="#152b29"/><stop offset="1" stop-color="#203a34"/></linearGradient><linearGradient id="c" x2="1" y2="1"><stop stop-color="#a8cb70"/><stop offset=".5" stop-color="#64ad78"/><stop offset="1" stop-color="#327c69"/></linearGradient><clipPath id="r"><circle cx="64" cy="60" r="48"/></clipPath></defs><rect width="128" height="128" rx="30" fill="url(#g)"/><circle cx="64" cy="60" r="48" fill="url(#c)"/><g clip-path="url(#r)" fill="none" stroke="#18332f" stroke-linecap="round" stroke-linejoin="round"><path d="M64 111V58M64 70L43 48M64 65l21-25M64 84L35 70M64 81l32-17M64 49L54 25M64 49l14-25M64 57L31 36M64 58l36-24M64 86L24 86M64 88l43-3" stroke-width="5.5"/><path d="M64 53L42 19M64 53l24-33M45 49L20 48M43 48l5-30M85 40l24-9M85 40l-1-27M35 70L13 58M35 70l-8 24M96 64l17-19M96 64l13 24M64 85l-23 29M64 85l28 30" stroke-width="3.4"/><path d="M64 60L44 41 56 29 64 49 73 30 85 40 67 61 95 57 97 67 66 73 83 91 75 98 64 82 54 101 45 94 60 73 33 82 29 72Z" fill="#d2e79a" fill-opacity=".24" stroke-width="2.4"/><path d="M17 49l26-1-8 22-21-12ZM42 19l21 34-20-12ZM78 24l7 16-21 20ZM96 57l17-12-4 19-13 0ZM24 86l11-16 29 15-40 1ZM66 73l30-9 11 24-43-3ZM40 112l24-27-1 44ZM92 115L64 85l3 44Z" fill="#8bbb68" fill-opacity=".4" stroke-width="2"/></g><path d="M64 111v9m-20 0h40" fill="none" stroke="#18332f" stroke-width="5" stroke-linecap="round"/></svg>`;

/* Connect form, preview, color, and download controls. */
form.addEventListener('submit', generateWebsite);
pageSelect.addEventListener('change', renderSelectedPage);
document.querySelectorAll('[data-preview-device]').forEach((button) => {
  button.addEventListener('click', () => setPreviewDevice(button.dataset.previewDevice));
});
downloadButton.addEventListener('click', downloadWebsite);
colorInput.addEventListener('input', () => {
  colorValue.textContent = colorInput.value.toUpperCase();
});
document.querySelector('#logoUpload').addEventListener('change', handleLogoSelection);
document.querySelector('#photoUpload').addEventListener('change', handlePhotoSelection);
bindPhotoDrop(document.querySelector('label[for="logoUpload"]'), document.querySelector('#logoUpload'));
bindPhotoDrop(document.querySelector('label[for="photoUpload"]'), document.querySelector('#photoUpload'));
defaultLogoPromise = loadDefaultLogo();
