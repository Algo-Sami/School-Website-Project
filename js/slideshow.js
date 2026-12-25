/**
 * slideshow.js — Scroll-Driven Hero Storytelling Engine
 * Ashraf Islamia Model Public Secondary School
 *
 * Pins the full-bleed hero inside #hero-scroll-stage and smoothly
 * crossfades + subtly scales/drifts all 5 campus images in direct
 * response to the user's scroll position.
 *
 * Features:
 *  - Continuous scroll-scrubbed opacity & optical parallax (60fps rAF)
 *  - Synchronized editorial copy block (tag, serif headline, subtitle, CTA)
 *  - Interactive clickable chapter progress bars (jump smoothly to any chapter)
 *  - Eagerly loads slide 0, preloads slides 1-4 smoothly on idle
 *  - Keyboard ArrowLeft / ArrowRight navigation while hero is in view
 *  - Full prefers-reduced-motion support
 */

(function () {
  'use strict';

  const slides = [
    {
      image: 'assets/images/hero_excellence.jpg',
      shortTitle: 'Heritage',
      label: 'Est. 1994 · Mirza, Attock',
      headline: 'Where excellence finds its home in every classroom',
      sub: 'A legacy of academic distinction, moral character, and transformative education — shaping confident leaders for tomorrow.',
      ctaText: 'Discover our school',
      ctaHref: '/about',
      position: 'center center',
    },
    {
      image: 'assets/images/hero_classroom.png',
      shortTitle: 'Academics',
      label: 'Academic Distinction',
      headline: 'Learning that ignites curiosity and lasting potential',
      sub: 'Dedicated educators guide every student toward deep understanding, disciplined inquiry, and confident expression.',
      ctaText: 'Meet our faculty',
      ctaHref: '/faculty',
      position: 'center center',
    },
    {
      image: 'assets/images/hero_community_values.jpg',
      shortTitle: 'Values',
      label: 'Campus Community',
      headline: 'A school community built on integrity and purpose',
      sub: 'Beyond textbooks, we nurture character, respect, responsibility, and a lifelong commitment to serving others.',
      ctaText: 'Explore school life',
      ctaHref: '/facilities',
      position: 'center 20%',
    },
    {
      image: 'assets/images/hero_achievements.png',
      shortTitle: 'Achievements',
      label: 'Pride & Recognition',
      headline: 'Celebrating every academic and personal milestone',
      sub: 'Consistent board distinctions, science competitions, and co-curricular honours reflect our enduring standards.',
      ctaText: 'View the gallery',
      ctaHref: '/gallery',
      position: 'center center',
    },
    {
      image: 'assets/images/hero_sports_original.jpg',
      shortTitle: 'Athletics',
      label: 'Body, Mind & Spirit',
      headline: 'Building discipline and teamwork in every arena',
      sub: 'From morning assemblies to inter-school athletics, students learn resilience, sportsmanship, and mutual respect.',
      ctaText: 'Apply for admissions',
      ctaHref: '/admissions',
      position: 'center center',
    },
  ];

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const total = slides.length;

  let activeIndex = -1;
  let swapTimer = null;
  let rafId = null;
  let stage = null;
  let slideEls = [];
  let imgEls = [];
  let dotEls = [];
  let fillEls = [];

  function getRefs() {
    return {
      stage: document.getElementById('hero-scroll-stage'),
      slidesContainer: document.querySelector('.hero-slideshow'),
      dotsContainer: document.querySelector('.hero-indicators'),
      copyBlock: document.getElementById('hero-copy-block'),
      labelEl: document.getElementById('hero-label'),
      headlineEl: document.getElementById('hero-headline'),
      subEl: document.getElementById('hero-sub'),
      ctaEl: document.getElementById('hero-cta-explore'),
      ctaTextEl: document.getElementById('hero-cta-text'),
      countEl: document.getElementById('hero-chapter-count'),
      chapterTitleEl: document.getElementById('hero-chapter-title'),
      scrollHintEl: document.getElementById('hero-scroll-hint'),
    };
  }

  function formatCount(idx) {
    return String(idx + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function preloadRemainingImages() {
    imgEls.forEach((img) => {
      if (img && img.dataset.src && !img.src) {
        img.src = img.dataset.src;
      }
    });
  }

  function scrollToChapter(idx) {
    if (!stage) return;
    const clampedIdx = clamp(idx, 0, total - 1);
    if (prefersReduced) {
      applyDiscreteSlide(clampedIdx);
      return;
    }
    const maxTravel = Math.max(1, stage.offsetHeight - window.innerHeight);
    const stageTop = stage.getBoundingClientRect().top + window.scrollY;
    // Target squarely inside the chosen chapter slice
    const targetProgress = total > 1 ? clampedIdx / (total - 1) : 0;
    const targetY = stageTop + targetProgress * maxTravel;
    window.scrollTo({ top: Math.round(targetY), behavior: 'smooth' });
  }

  function buildStage(refs) {
    refs.slidesContainer.innerHTML = '';
    refs.dotsContainer.innerHTML = '';
    slideEls = [];
    imgEls = [];
    dotEls = [];
    fillEls = [];

    slides.forEach((slide, i) => {
      const el = document.createElement('div');
      el.className = 'hero-slide' + (i === 0 ? ' active' : '');
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', slide.shortTitle + ': ' + slide.label);
      el.style.opacity = i === 0 ? '1' : '0';

      const img = document.createElement('img');
      img.alt = slide.label;
      img.decoding = 'async';
      img.style.objectPosition = slide.position || 'center center';

      if (i <= 1) {
        img.src = slide.image;
        img.loading = 'eager';
        if (i === 0) img.fetchPriority = 'high';
      } else {
        img.dataset.src = slide.image;
        img.loading = 'eager';
      }

      el.appendChild(img);
      refs.slidesContainer.appendChild(el);
      slideEls.push(el);
      imgEls.push(img);

      // Interactive progress bar tab
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hero-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      dot.setAttribute('aria-label', 'Chapter ' + (i + 1) + ': ' + slide.shortTitle);

      const fill = document.createElement('span');
      fill.className = 'hero-dot-fill';
      fill.setAttribute('aria-hidden', 'true');
      dot.appendChild(fill);

      dot.addEventListener('click', () => scrollToChapter(i));
      refs.dotsContainer.appendChild(dot);
      dotEls.push(dot);
      fillEls.push(fill);
    });
  }

  function updateCopy(refs, idx, instant) {
    if (idx === activeIndex && !instant) return;
    activeIndex = idx;
    const slide = slides[idx];

    dotEls.forEach((dot, i) => {
      const isCurrent = i === idx;
      dot.classList.toggle('active', isCurrent);
      dot.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    });

    if (refs.countEl) refs.countEl.textContent = formatCount(idx);
    if (refs.chapterTitleEl) refs.chapterTitleEl.textContent = slide.shortTitle;

    const applyText = () => {
      if (refs.labelEl) refs.labelEl.textContent = slide.label;
      if (refs.headlineEl) refs.headlineEl.textContent = slide.headline;
      if (refs.subEl) refs.subEl.textContent = slide.sub;
      if (refs.ctaTextEl) refs.ctaTextEl.textContent = slide.ctaText;
      if (refs.ctaEl) refs.ctaEl.setAttribute('href', slide.ctaHref);
    };

    if (instant || prefersReduced || !refs.copyBlock) {
      applyText();
      return;
    }

    clearTimeout(swapTimer);
    refs.copyBlock.classList.add('is-swapping');
    swapTimer = setTimeout(() => {
      applyText();
      refs.copyBlock.classList.remove('is-swapping');
    }, 150);
  }

  function applyDiscreteSlide(idx) {
    const refs = getRefs();
    slideEls.forEach((el, i) => {
      el.classList.toggle('active', i === idx);
      el.style.opacity = i === idx ? '1' : '0';
    });
    fillEls.forEach((fill, i) => {
      fill.style.transform = i <= idx ? 'scaleX(1)' : 'scaleX(0)';
    });
    updateCopy(refs, idx, true);
  }

  function renderScrollFrame() {
    rafId = null;
    if (!stage || prefersReduced) return;

    const refs = getRefs();
    const maxTravel = Math.max(1, stage.offsetHeight - window.innerHeight);
    const rect = stage.getBoundingClientRect();

    // Progress runs 0 → 1 while scrolling past the pinned stage
    const progress = clamp(-rect.top / maxTravel, 0, 1);

    // Map 0..1 across 0..(total - 1) for continuous crossfade
    const scaled = progress * (total - 1);
    const baseIdx = Math.min(Math.floor(scaled), total - 2);
    const blend = scaled - baseIdx; // 0 → 1 between baseIdx and baseIdx + 1

    // Crossfade with subtle scroll-scrubbed optical scale & drift
    slideEls.forEach((el, i) => {
      let opacity = 0;
      let scale = 1.02;
      let driftY = 0;

      if (i === baseIdx) {
        opacity = 1 - blend;
        scale = 1.0 + blend * 0.06;
        driftY = -blend * 18;
      } else if (i === baseIdx + 1) {
        opacity = blend;
        scale = 1.07 - blend * 0.07;
        driftY = (1 - blend) * 18;
      }

      // Ensure final slide stays crisp at 100% progress
      if (progress >= 0.999 && i === total - 1) {
        opacity = 1;
        scale = 1.0;
        driftY = 0;
      }

      el.style.opacity = opacity.toFixed(3);
      el.classList.toggle('active', opacity > 0.5);
      const img = imgEls[i];
      if (img && opacity > 0.001) {
        img.style.transform = `translate3d(0, ${driftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      }
    });

    // Update chapter progress bar fills
    fillEls.forEach((fill, i) => {
      if (i < baseIdx) {
        fill.style.transform = 'scaleX(1)';
      } else if (i === baseIdx) {
        const segmentFill = progress >= 0.999 ? 1 : clamp(blend, 0.15, 1);
        fill.style.transform = `scaleX(${segmentFill.toFixed(3)})`;
      } else if (i === total - 1 && progress >= 0.999) {
        fill.style.transform = 'scaleX(1)';
      } else {
        fill.style.transform = 'scaleX(0)';
      }
    });

    // Pick nearest chapter for the editorial headline block
    const nearestIdx = Math.round(scaled);
    updateCopy(refs, nearestIdx, false);

    // Subtle fade on the scroll hint after the user starts scrolling
    if (refs.scrollHintEl) {
      refs.scrollHintEl.classList.toggle('is-faded', progress > 0.08);
    }
  }

  function scheduleRender() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(renderScrollFrame);
  }

  function init() {
    const refs = getRefs();
    stage = refs.stage;
    if (!stage || !refs.slidesContainer || !refs.dotsContainer) return;

    buildStage(refs);
    updateCopy(refs, 0, true);

    if (prefersReduced) {
      applyDiscreteSlide(0);
    } else {
      scheduleRender();
      window.addEventListener('scroll', scheduleRender, { passive: true });
      window.addEventListener('resize', scheduleRender, { passive: true });
    }

    // Eagerly preload remaining hero slides shortly after startup so scrolling is instant
    if ('requestIdleCallback' in window) {
      requestIdleCallback(preloadRemainingImages, { timeout: 1200 });
    } else {
      setTimeout(preloadRemainingImages, 300);
    }

    // Also re-sync immediately when intro prologue finishes
    document.addEventListener('intro:complete', () => {
      preloadRemainingImages();
      scheduleRender();
    });

    // Keyboard chapter navigation when hero stage is in view
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.body.classList.contains('prologue-active')) return;
      const rect = stage.getBoundingClientRect();
      const inHero = rect.bottom > window.innerHeight * 0.4 && rect.top < window.innerHeight * 0.6;
      if (!inHero) return;

      if (e.key === 'ArrowRight') {
        scrollToChapter(activeIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        scrollToChapter(activeIndex - 1);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
