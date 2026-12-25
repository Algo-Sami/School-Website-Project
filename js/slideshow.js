/**
 * slideshow.js — Scroll-Driven Campus Hero Showcase
 * Ashraf Islamia Model Public School
 *
 * Uses 5 authentic campus photographs (zero AI placeholders / wrong names)
 * synchronized smoothly with scrolling:
 *  - Continuous crossfade + optical scale/drift via requestAnimationFrame
 *  - Live synchronized chapter copy (eyebrow, headline, subtitle, CTA link)
 *  - Crisp visible chapter progress track with clickable chapter labels
 *  - Keyboard ArrowLeft / ArrowRight navigation while hero is active
 *  - Full prefers-reduced-motion accessibility support
 */

(function () {
  'use strict';

  const slides = [
    {
      image: 'assets/images/hero_excellence.jpg',
      shortTitle: 'Heritage',
      label: 'Established 1992 · Mirza, Attock',
      headline: 'Knowledge grounded in character and purpose',
      sub: 'Three decades of academic distinction, moral discipline, and dedicated mentorship in the heart of Mirza, Attock.',
      ctaText: 'Discover our school',
      ctaHref: '/about',
      position: 'center 22%',
    },
    {
      image: 'assets/images/hero_classroom.png',
      shortTitle: 'Academics',
      label: 'Academic Distinction',
      headline: 'Classrooms built for curiosity and deep learning',
      sub: 'Small-group guidance and structured instruction help every student master fundamentals with clarity and confidence.',
      ctaText: 'Meet our faculty',
      ctaHref: '/faculty',
      position: 'center 35%',
    },
    {
      image: 'assets/images/hero_community_values.jpg',
      shortTitle: 'Community',
      label: 'Campus Life & Values',
      headline: 'A disciplined community shaped by shared values',
      sub: 'Morning assemblies, teamwork, and mutual respect cultivate responsible citizens ready to lead with integrity.',
      ctaText: 'Explore facilities',
      ctaHref: '/facilities',
      position: 'center 32%',
    },
    {
      image: 'assets/images/about_hero_students.jpeg',
      shortTitle: 'Early Years',
      label: 'Primary to Matric',
      headline: 'Nurturing young learners from their very first step',
      sub: 'Warm, encouraging spaces where creativity, confidence, and a genuine love of learning flourish every single day.',
      ctaText: 'View school gallery',
      ctaHref: '/gallery',
      position: 'center 38%',
    },
    {
      image: 'assets/images/hero_sports_original.jpg',
      shortTitle: 'Athletics',
      label: 'Co-Curricular Excellence',
      headline: 'Champions in character, sport, and teamwork',
      sub: 'Inter-school cricket and campus athletics build resilience, focus, and lifelong friendships beyond the classroom.',
      ctaText: 'Apply for admissions',
      ctaHref: '/admissions',
      position: 'center 30%',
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

      // Clickable chapter tab with visible label + crisp 2px progress track
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hero-dot' + (i === 0 ? ' active' : '');
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
      dot.setAttribute('aria-label', 'Chapter ' + (i + 1) + ': ' + slide.shortTitle);

      const labelSpan = document.createElement('span');
      labelSpan.className = 'hero-dot-label';
      labelSpan.textContent = String(i + 1).padStart(2, '0') + ' ' + slide.shortTitle;

      const track = document.createElement('span');
      track.className = 'hero-dot-track';
      track.setAttribute('aria-hidden', 'true');

      const fill = document.createElement('span');
      fill.className = 'hero-dot-fill';
      track.appendChild(fill);

      dot.appendChild(labelSpan);
      dot.appendChild(track);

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
    }, 140);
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
    const progress = clamp(-rect.top / maxTravel, 0, 1);

    const scaled = progress * (total - 1);
    const baseIdx = Math.min(Math.floor(scaled), total - 2);
    const blend = scaled - baseIdx;

    // Crossfade with subtle scroll-scrubbed optical scale & drift
    slideEls.forEach((el, i) => {
      let opacity = 0;
      let scale = 1.02;
      let driftY = 0;

      if (i === baseIdx) {
        opacity = 1 - blend;
        scale = 1.0 + blend * 0.05;
        driftY = -blend * 16;
      } else if (i === baseIdx + 1) {
        opacity = blend;
        scale = 1.06 - blend * 0.06;
        driftY = (1 - blend) * 16;
      }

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

    // Continuous fill across all 5 visible chapter tracks
    fillEls.forEach((fill, i) => {
      if (i < baseIdx) {
        fill.style.transform = 'scaleX(1)';
      } else if (i === baseIdx) {
        const segmentFill = progress >= 0.999 ? 1 : clamp(blend, i === 0 ? 0.22 : 0.12, 1);
        fill.style.transform = `scaleX(${segmentFill.toFixed(3)})`;
      } else if (i === total - 1 && progress >= 0.999) {
        fill.style.transform = 'scaleX(1)';
      } else {
        fill.style.transform = 'scaleX(0)';
      }
    });

    // Switch editorial headline block cleanly at chapter midpoints
    const nearestIdx = Math.round(scaled);
    updateCopy(refs, nearestIdx, false);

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

    if ('requestIdleCallback' in window) {
      requestIdleCallback(preloadRemainingImages, { timeout: 1000 });
    } else {
      setTimeout(preloadRemainingImages, 250);
    }

    document.addEventListener('intro:complete', () => {
      preloadRemainingImages();
      scheduleRender();
    });

    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.body.classList.contains('prologue-active')) return;
      const rect = stage.getBoundingClientRect();
      const inHero = rect.bottom > window.innerHeight * 0.4 && rect.top < window.innerHeight * 0.6;
      if (!inHero) return;

      if (e.key === 'ArrowRight') scrollToChapter(activeIndex + 1);
      else if (e.key === 'ArrowLeft') scrollToChapter(activeIndex - 1);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
