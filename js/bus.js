// =============================================
// BUS.JS — Bus ticket booking page interactions
// =============================================

document.addEventListener('DOMContentLoaded', () => {
  setDefaultBusDate();
  initScrollReveal('.route-card, .feature, .op-card, .why-stat', 60);
  initQuickRoutes();
});

/** Swap From ↔ To cities */
function swapCities() {
  const from = document.getElementById('bus-from');
  const to   = document.getElementById('bus-to');
  if (!from || !to) return;

  const btn = document.querySelector('.swap-btn');
  btn?.classList.add('spinning');
  setTimeout(() => btn?.classList.remove('spinning'), 400);

  [from.value, to.value] = [to.value, from.value];
}

/** Set tomorrow as default travel date */
function setDefaultBusDate() {
  const dateInput = document.getElementById('travel-date');
  if (!dateInput) return;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const yyyy = tomorrow.getFullYear();
  const mm   = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const dd   = String(tomorrow.getDate()).padStart(2, '0');
  dateInput.value = `${yyyy}-${mm}-${dd}`;
  dateInput.min   = new Date().toISOString().split('T')[0];
}

/** Clicking a route card pre-fills the search form */
function initQuickRoutes() {
  document.querySelectorAll('.route-card').forEach(card => {
    card.addEventListener('click', () => {
      const cities = card.querySelectorAll('.route-city');
      if (cities.length < 2) return;
      const from = document.getElementById('bus-from');
      const to   = document.getElementById('bus-to');
      if (from) from.value = cities[0].textContent;
      if (to)   to.value   = cities[1].textContent;
      // Scroll to search form
      document.querySelector('.hero-right')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });
}

/** Search submit handler */
document.addEventListener('click', e => {
  if (e.target.matches('.search-submit') || e.target.closest('.search-submit')) {
    const from = document.getElementById('bus-from')?.value.trim();
    const to   = document.getElementById('bus-to')?.value.trim();
    if (!from || !to) {
      const el = document.getElementById(!from ? 'bus-from' : 'bus-to');
      if (el) {
        el.focus();
        el.style.borderLeftColor = 'var(--red-light)';
        setTimeout(() => el.style.borderLeftColor = '', 1800);
      }
      return;
    }
    // Extend here: navigate to results page or call API
    alert(`Searching buses: ${from} → ${to}`);
  }
});
