/* page.js — small behaviours: Tunis clock, footer year, Selected Builds filter. */
(() => {
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  const clock = document.getElementById('tunisTime');
  const tick = () => {
    if (!clock) return;
    try {
      clock.textContent = 'Tunis — ' + new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Tunis' }).format(new Date());
    } catch (e) { /* keep the placeholder */ }
  };
  tick(); setInterval(tick, 30000);

  const buttons = [...document.querySelectorAll('.filter')];
  const cards = [...document.querySelectorAll('.work-card')];
  buttons.forEach(b => {
    b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false');
    b.addEventListener('click', () => {
      const f = b.dataset.filter;
      buttons.forEach(x => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-pressed', on); });
      cards.forEach(c => { c.hidden = !(f === 'all' || c.dataset.cat === f); });
      window.dispatchEvent(new Event('resize')); // let motion.js re-measure
    });
  });
})();
