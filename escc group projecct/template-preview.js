/* Resize the sample website to demonstrate its desktop, tablet, and phone layouts. */
const stage = document.querySelector('.device-stage');
const status = document.querySelector('#deviceStatus');
const deviceWidths = { desktop: '1024 px', tablet: '760 px', phone: '390 px' };

document.querySelectorAll('.device-button').forEach((button) => {
  button.addEventListener('click', () => {
    const device = button.dataset.device;
    stage.dataset.device = device;
    document.querySelectorAll('.device-button').forEach((option) => {
      const active = option === button;
      option.classList.toggle('is-active', active);
      option.setAttribute('aria-pressed', String(active));
    });
    status.textContent = `${button.querySelector('span').textContent} preview · ${deviceWidths[device]}`;
  });
});
