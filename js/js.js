// mobile menu
document.getElementById('menuBtn').addEventListener('click', () =>
  document.getElementById('navLinks').classList.toggle('open'));

// back to top
const topBtn = document.getElementById('topBtn');
window.addEventListener('scroll', () =>
  topBtn.classList.toggle('show', window.scrollY > 400));
topBtn.addEventListener('click', () => window.scrollTo({top:0,behavior:'smooth'}));

// contact form
document.getElementById('contactForm')?.addEventListener('submit', e => {
  e.preventDefault();
  alert('Thank you! We will get back to you soon. 🌿');
  e.target.reset();
});