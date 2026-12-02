(function () {
  'use strict';

  // Fill in your Yandex Metrika counter ID to enable analytics.
  // Leave empty to keep the landing completely analytics-free.
  var METRIKA_ID = '';

  var CONSENT_KEY = 'slogomir_landing_consent_v1';

  var menuButton = document.querySelector('.menu-button');
  var nav = document.getElementById('main-nav');

  if (menuButton && nav) {
    menuButton.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      menuButton.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        menuButton.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.focus();
      }
    });
  }

  var year = document.getElementById('year');
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  var revealNodes = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealNodes.length) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    revealNodes.forEach(function (node) {
      observer.observe(node);
    });
  } else {
    revealNodes.forEach(function (node) {
      node.classList.add('is-visible');
    });
  }

  var cookieBanner = document.getElementById('cookie-banner');
  var consent = null;
  try {
    consent = window.localStorage.getItem(CONSENT_KEY);
  } catch (error) {
    consent = null;
  }

  function loadMetrika() {
    if (!METRIKA_ID || window.ym) return;
    window.ym =
      window.ym ||
      function () {
        (window.ym.a = window.ym.a || []).push(arguments);
      };
    window.ym.l = Date.now();
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(script);
    window.ym(METRIKA_ID, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: false,
    });
  }

  function saveConsent(value) {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch (error) {
      // Ignore storage errors.
    }
    if (cookieBanner) cookieBanner.hidden = true;
    if (value === 'accepted') loadMetrika();
  }

  if (cookieBanner && METRIKA_ID) {
    if (!consent) {
      cookieBanner.hidden = false;
    } else if (consent === 'accepted') {
      loadMetrika();
    }

    var accept = document.getElementById('cookie-accept');
    var decline = document.getElementById('cookie-decline');
    if (accept) accept.addEventListener('click', function () { saveConsent('accepted'); });
    if (decline) decline.addEventListener('click', function () { saveConsent('declined'); });
  }

  document.addEventListener('click', function (event) {
    var target = event.target.closest('[data-goal]');
    if (!target) return;
    var goal = target.getAttribute('data-goal');
    if (!goal) return;
    if (window.ym && METRIKA_ID) {
      window.ym(METRIKA_ID, 'reachGoal', goal);
    }
  });
})();
