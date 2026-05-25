// =============================================
// COMMON.JS — Shared utilities across all pages
// =============================================

/**
 * Animate elements into view on scroll
 * @param {string} selector - CSS selector for elements to animate
 * @param {number} stagger - delay increment in ms between elements
 */
function initScrollReveal(selector = '.reveal', stagger = 60) {
  const els = document.querySelectorAll(selector);
  if (!els.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
        }, i * stagger);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  els.forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(20px)';
    el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
    observer.observe(el);
  });
}

/**
 * Highlight active nav link based on current page
 */
function initActiveNav() {
  const currentPage = window.location.pathname.split('/').pop();
  document.querySelectorAll('.nav-links a').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPage || (currentPage === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
}

// Run on every page
document.addEventListener('DOMContentLoaded', () => {
  initActiveNav();
});
