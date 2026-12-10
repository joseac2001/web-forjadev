/* ForjaDev: navegación y formulario con mejoras progresivas. */
(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollBehavior = prefersReducedMotion ? 'instant' : 'smooth';

  function initReveal() {
    const elements = document.querySelectorAll('.reveal');
    if (!elements.length) return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      elements.forEach(element => element.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    elements.forEach(element => {
      if (element.closest('#hero')) element.classList.add('is-visible');
      else observer.observe(element);
    });
    document.documentElement.classList.add('js-ready');
  }

  function initNavbar() {
    const navbar = document.getElementById('navbar');
    const sentinel = document.getElementById('nav-sentinel');
    if (!navbar || !sentinel || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => navbar.classList.toggle('scrolled', !entry.isIntersecting));
    });
    observer.observe(sentinel);
  }

  function initScrollSpy() {
    const links = [...document.querySelectorAll('.nav-link[href^="#"]')];
    const sections = [...new Set(links.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean))];
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const visible = new Set();
    let frame = 0;
    function update() {
      frame = 0;
      const candidates = sections.filter(section => visible.has(section))
        .map((section, index) => ({ section, index, top: section.getBoundingClientRect().top }));
      candidates.sort((a, b) => Math.abs(a.top) - Math.abs(b.top) || a.index - b.index);
      const activeId = candidates[0]?.section.id;
      links.forEach(link => {
        if (link.hash === `#${activeId}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      scheduleUpdate();
    }, { threshold: [0, 0.01, 0.25, 0.5, 0.75, 1] });
    sections.forEach(section => observer.observe(section));
    // La proximidad puede cambiar sin cruzar un umbral del observador.
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
  }

  function initMobileNav() {
    const toggle = document.getElementById('nav-toggle');
    const overlay = document.getElementById('mobile-nav');
    const closeButton = document.getElementById('mobile-nav-close');
    if (!toggle || !overlay) return;
    let isOpen = false;
    let openFrame = 0;
    let previousFocus;
    const background = new Map();
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    function open() {
      if (isOpen) return;
      previousFocus = document.activeElement;
      isOpen = true;
      overlay.classList.add('is-open');
      overlay.hidden = false;
      overlay.inert = false;
      document.body.classList.add('nav-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Cerrar menú');
      [...document.body.children].forEach(element => {
        if (element === overlay || element.contains(overlay) || element.matches('script, style')) return;
        background.set(element, element.inert);
        element.inert = true;
      });
      openFrame = requestAnimationFrame(() => {
        if (!isOpen) return;
        (closeButton || overlay.querySelector(focusableSelector))?.focus({ preventScroll: true });
      });
    }
    function close(restoreFocus = true) {
      if (!isOpen) return;
      isOpen = false;
      cancelAnimationFrame(openFrame);
      overlay.classList.remove('is-open');
      overlay.inert = true;
      document.body.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menú');
      background.forEach((wasInert, element) => { element.inert = wasInert; });
      background.clear();
      if (restoreFocus) {
        const focusTarget = previousFocus?.isConnected ? previousFocus : toggle;
        focusTarget.focus({ preventScroll: true });
      }
      overlay.hidden = true;
    }
    toggle.addEventListener('click', () => isOpen ? close() : open());
    closeButton?.addEventListener('click', () => close());
    overlay.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (link) {
        const isLocalAnchor = link.getAttribute('href').startsWith('#');
        const target = isLocalAnchor ? document.getElementById(link.hash.slice(1)) : null;
        close(!target);
        if (target) {
          const hadTabindex = target.hasAttribute('tabindex');
          if (!hadTabindex) target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
          if (!hadTabindex) target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
        }
      } else if (!event.target.closest('.mobile-nav-panel')) close();
    });
    document.addEventListener('keydown', event => {
      if (!isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Tab') {
        const items = [...overlay.querySelectorAll(focusableSelector)].filter(element => element.getClientRects().length && !element.closest('[hidden], [inert]'));
        const first = items[0];
        const last = items[items.length - 1];
        if (!first) { event.preventDefault(); return; }
        if (!overlay.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  function initHeroVideo() {
    const video = document.getElementById('hero-video');
    if (!video) return;
    if (prefersReducedMotion) {
      video.removeAttribute('autoplay');
      video.pause();
      return;
    }
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
        } else {
          video.pause();
        }
      });
    }, { threshold: 0.05 });
    observer.observe(video);
  }

  function initScrollMotion() {
    const progress = document.getElementById('scroll-progress');
    const plate = document.querySelector('#lamina .plate-frame');
    const plateImg = plate?.querySelector('img');
    if (!progress && !plateImg) return;
    let plateVisible = true;
    if (plate && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => {
        entries.forEach(entry => { plateVisible = entry.isIntersecting; });
      }, { rootMargin: '120px 0px' });
      obs.observe(plate);
    }
    let frame = 0;
    function update() {
      frame = 0;
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        progress.style.transform = `scaleX(${ratio})`;
      }
      if (plateImg && plate && plateVisible && !prefersReducedMotion) {
        const rect = plate.getBoundingClientRect();
        const centerOffset = (rect.top + rect.height / 2 - window.innerHeight / 2) / window.innerHeight;
        const shift = Math.max(-28, Math.min(28, centerOffset * -42));
        plateImg.style.setProperty('--plate-shift', `${shift.toFixed(1)}px`);
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    update();
  }

  function initCraftStage() {
    const stage = document.querySelector('.craft-stage');
    if (!stage) return;
    const items = [...stage.querySelectorAll('.craft-item')];
    const previewImg = document.getElementById('craft-preview-img');
    const previewNum = document.getElementById('craft-preview-num');
    const specReplaces = document.getElementById('craft-spec-replaces');
    const specDelivers = document.getElementById('craft-spec-delivers');
    const ctaBtn = document.getElementById('craft-cta-btn');
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    let swapTimer = 0;
    let activeItem = items.find(item => item.classList.contains('is-active')) || items[0];

    function activate(item) {
      if (!item || item === activeItem) return;
      activeItem = item;
      const trigger = item.querySelector('.craft-trigger');
      if (!trigger) return;

      items.forEach(entry => {
        const selected = entry === item;
        entry.classList.toggle('is-active', selected);
        entry.querySelector('.craft-trigger')?.setAttribute('aria-expanded', String(selected));
      });

      const { craft, num, img, alt, pos, replaces, delivers } = trigger.dataset;
      if (previewNum && num) previewNum.textContent = num;
      if (specReplaces && replaces) specReplaces.textContent = replaces;
      if (specDelivers && delivers) specDelivers.textContent = delivers;
      if (ctaBtn && craft) ctaBtn.dataset.selectTipo = craft;

      if (previewImg && img) {
        const applyImg = () => {
          if (previewImg.getAttribute('src') !== img) previewImg.setAttribute('src', img);
          if (alt) previewImg.alt = alt;
          if (pos) previewImg.style.objectPosition = pos;
          previewImg.classList.remove('is-swapping');
        };
        if (prefersReducedMotion) {
          applyImg();
        } else {
          clearTimeout(swapTimer);
          previewImg.classList.add('is-swapping');
          swapTimer = setTimeout(applyImg, 130);
        }
      }
    }

    items.forEach(item => {
      const trigger = item.querySelector('.craft-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', () => activate(item));
      item.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch' || !isFinePointer.matches || window.innerWidth <= 960) return;
        activate(item);
      });
    });

    stage.querySelectorAll('[data-select-tipo]').forEach(link => {
      link.addEventListener('click', event => {
        const target = document.getElementById('cotizar');
        if (!target) return;
        event.preventDefault();
        const tipo = link.dataset.selectTipo;
        const select = document.getElementById('tipo');
        if (select && tipo && [...select.options].some(opt => opt.value === tipo)) {
          select.value = tipo;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        target.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
        document.getElementById('nombre')?.focus({ preventScroll: true });
      });
    });

    // Lightbox accesible para ampliar capturas en pantalla completa
    const lightbox = document.getElementById('shot-lightbox');
    const lbImg = document.getElementById('shot-lightbox-img');
    const lbCaption = document.getElementById('shot-lightbox-caption');
    const lbClose = document.getElementById('shot-lightbox-close');
    if (lightbox && lbImg && typeof lightbox.showModal === 'function') {
      const openLightbox = (src, alt) => {
        if (!src) return;
        lbImg.src = src;
        lbImg.alt = alt || '';
        if (lbCaption) lbCaption.textContent = alt || 'Muestra real';
        lightbox.showModal();
      };
      document.getElementById('craft-zoom-trigger')?.addEventListener('click', () => {
        openLightbox(previewImg?.getAttribute('src'), previewImg?.alt);
      });
      stage.querySelectorAll('.shot-zoom-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomAlt);
        });
      });
      lbClose?.addEventListener('click', () => lightbox.close());
      lightbox.addEventListener('click', event => {
        if (event.target === lightbox) lightbox.close();
      });
    }
  }

  function initQuoteForm() {
    const form = document.getElementById('quote-form');
    const button = document.getElementById('submit-btn');
    if (!form || !button) return;
    const fields = ['nombre', 'email', 'tipo', 'descripcion'].map(id => form.querySelector(`#${id}`));
    if (fields.some(field => !field)) return;
    const text = button.querySelector('.btn-text');
    const loading = button.querySelector('.btn-loading');
    const success = document.getElementById('form-success');
    const error = document.getElementById('form-error');
    let submitted = false;
    let sending = false;
    function validate(field) {
      const value = field.value.trim();
      let message = '';
      if (field.id === 'nombre' && value.length < 2) message = 'Escribe tu nombre con al menos 2 caracteres.';
      if (field.id === 'email' && (!value || field.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) message = 'Escribe un correo válido, por ejemplo nombre@empresa.cl.';
      if (field.id === 'tipo' && !value) message = 'Selecciona un tipo de proyecto.';
      if (field.id === 'descripcion' && value.length < 10) message = 'Describe tu proyecto con al menos 10 caracteres.';
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
      const hint = document.getElementById(`err-${field.id}`);
      if (hint) hint.textContent = message;
      return !message;
    }
    fields.forEach(field => {
      const revalidate = () => {
        if (submitted || field.hasAttribute('aria-invalid')) validate(field);
        if (success) success.hidden = true;
        if (error) error.hidden = true;
      };
      field.addEventListener('input', revalidate);
      field.addEventListener('change', revalidate);
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending) return;
      submitted = true;
      if (success) success.hidden = true;
      if (error) error.hidden = true;
      const invalid = fields.filter(field => !validate(field));
      if (invalid.length) { invalid[0].focus(); return; }
      sending = true;
      if (text) text.hidden = true;
      if (loading) loading.hidden = false;
      button.disabled = true;
      button.classList.add('is-loading');
      form.setAttribute('aria-busy', 'true');
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('No se pudo enviar el formulario.');
        form.reset();
        submitted = false;
        fields.forEach(field => {
          field.removeAttribute('aria-invalid');
          const hint = document.getElementById(`err-${field.id}`);
          if (hint) hint.textContent = '';
        });
        if (success) {
          success.hidden = false;
          success.scrollIntoView({ behavior: scrollBehavior, block: 'nearest' });
        }
      } catch {
        if (error) error.hidden = false;
      } finally {
        sending = false;
        if (text) text.hidden = false;
        if (loading) loading.hidden = true;
        button.disabled = false;
        button.classList.remove('is-loading');
        form.removeAttribute('aria-busy');
      }
    });
  }

  function initFooterYear() {
    const element = document.getElementById('footer-year');
    const year = String(new Date().getFullYear());
    if (element && element.textContent.trim() !== year) element.textContent = year;
  }

  function init() {
    initReveal();
    initNavbar();
    initScrollSpy();
    initMobileNav();
    initHeroVideo();
    initScrollMotion();
    initCraftStage();
    initQuoteForm();
    initFooterYear();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
