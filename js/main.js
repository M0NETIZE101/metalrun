// =============================================
// MAIN.JS — Home / Landing page interactions
// =============================================

document.addEventListener('DOMContentLoaded', () => {
  // Animate service cards and why items on scroll
  initScrollReveal('.service-card, .why-item, .stat', 80);

  // Animated counters in stats band
  const counters = document.querySelectorAll('.stat-num[data-target]');
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(el => counterObserver.observe(el));
});

function animateCounter(el) {
  const target = el.dataset.target;
  const isPlus = target.endsWith('+');
  const isPct  = target.endsWith('%');
  const raw = parseInt(target.replace(/[^0-9]/g, ''));
  const suffix = isPlus ? '+' : isPct ? '%' : '';
  let current = 0;
  const step = Math.ceil(raw / 50);
  const timer = setInterval(() => {
    current = Math.min(current + step, raw);
    el.textContent = current.toLocaleString() + suffix;
    if (current >= raw) clearInterval(timer);
  }, 28);
}
