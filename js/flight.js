// =============================================
// FLIGHT.JS — Flight booking page interactions
// =============================================

document.addEventListener('DOMContentLoaded', () => {
  initTripTabs();
  setDefaultDate();
  initScrollReveal('.dest-card, .deal-card', 70);
});

/** Switch One Way / Round Trip / Multi-City tabs */
function initTripTabs() {
  document.querySelectorAll('.trip-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.trip-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });
}

/** Set today as minimum date and default to +7 days */
function setDefaultDate() {
  const dateInput = document.getElementById('depart-date');
  if (!dateInput) return;
  const today = new Date();
  today.setDate(today.getDate() + 7);
  const yyyy = today.getFullYear();
  const mm   = String(today.getMonth() + 1).padStart(2, '0');
  const dd   = String(today.getDate()).padStart(2, '0');
  dateInput.value = `${yyyy}-${mm}-${dd}`;
  dateInput.min = new Date().toISOString().split('T')[0];
}

/** Search button handler — swap From ↔ To not needed for flights,
    but we provide a simple validation nudge */
document.addEventListener('click', e => {
  if (e.target.matches('.search-btn')) {
    const from = document.getElementById('from-city')?.value.trim();
    const to   = document.getElementById('to-city')?.value.trim();
    if (!from || !to) {
      showNudge(!from ? 'from-city' : 'to-city', 'Please fill this field');
      return;
    }
    // Extend here: navigate to results page or call API
    alert(`Searching flights: ${from} → ${to}`);
  }
});

function showNudge(inputId, msg) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.focus();
  el.style.outline = '2px solid var(--yellow)';
  setTimeout(() => el.style.outline = '', 1800);
}
