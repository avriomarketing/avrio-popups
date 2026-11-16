/*!
 * avrio-popups.js
 * Attribut-gesteuerte Popups für Webflow (Finsweet-Style)
 * avrio marketing GmbH — https://github.com/avriomarketing/avrio-popups
 *
 * Doku: README.md im Repo
 */
(function () {
  'use strict';

  // Doppelt eingebunden (z. B. Site Settings + Embed)? Zweite Instanz nicht starten,
  // sonst laufen zwei unabhängige Zustände und Klick-Listener gegeneinander.
  if (window.avPopup) return;

  var VERSION = '1.0.2';
  var A = 'av-popup';            // Attribut-Präfix
  var STORE = 'av-popup:';       // Storage-Key-Präfix
  var DEFAULT_DURATION = 300;    // ms
  var DEFAULT_ANIMATION = 'fade';

  // ---------------------------------------------------------------- Helpers

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function attr(el, name, fallback) {
    var v = el.getAttribute(A + (name ? '-' + name : ''));
    return v === null || v === '' ? fallback : v;
  }

  // Storage-Wrapper — Safari im Private Mode u. ä. dürfen nicht crashen
  function lsGet(k) { try { return localStorage.getItem(STORE + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(STORE + k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(STORE + k); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(STORE + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(STORE + k, v); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(STORE + k); } catch (e) {} }

  function emit(type, detail) {
    document.dispatchEvent(new CustomEvent('av-popup:' + type, { detail: detail }));
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // ------------------------------------------------------------- Animationen

  var ANIMATIONS = {
    'fade':       { from: { opacity: '0' },                                   to: { opacity: '1' } },
    'slide-up':   { from: { opacity: '0', transform: 'translateY(40px)' },    to: { opacity: '1', transform: 'translateY(0px)' } },
    'slide-down': { from: { opacity: '0', transform: 'translateY(-40px)' },   to: { opacity: '1', transform: 'translateY(0px)' } },
    'scale':      { from: { opacity: '0', transform: 'scale(0.92)' },         to: { opacity: '1', transform: 'scale(1)' } },
    'none': null
  };

  function applyStyles(el, styles) {
    for (var key in styles) el.style[key] = styles[key];
  }

  // dirIn = true: einblenden, false: ausblenden. done() nach Abschluss.
  function animate(el, name, duration, dirIn, done) {
    var anim = ANIMATIONS[name] === undefined ? ANIMATIONS[DEFAULT_ANIMATION] : ANIMATIONS[name];
    if (reducedMotion()) duration = 0;
    if (!anim || duration <= 0) {
      if (anim) applyStyles(el, dirIn ? anim.to : anim.from);
      if (done) done();
      return;
    }
    el.style.transition = 'none';
    applyStyles(el, dirIn ? anim.from : anim.to);
    void el.offsetWidth; // Reflow erzwingen, damit die Transition greift
    el.style.transition = 'opacity ' + duration + 'ms ease, transform ' + duration + 'ms ease';
    applyStyles(el, dirIn ? anim.to : anim.from);
    window.setTimeout(function () {
      el.style.transition = '';
      if (done) done();
    }, duration);
  }

  // ----------------------------------------------------------------- Consent
  //
  // Funktional (immer erlaubt):   closed:<name>  — "Popup wurde geschlossen"
  // Marketing (nur mit Consent):  visits, visited (Session), tos (Zeit auf Domain)

  var config = { consent: false };

  (function readScriptConfig() {
    var script = document.currentScript;
    if (script && script.getAttribute(A + '-consent') === 'granted') config.consent = true;
  })();

  function hasConsent() {
    return config.consent || lsGet('consent') === 'true';
  }

  function setConsent(granted) {
    if (granted) {
      lsSet('consent', 'true');
      startMarketingTracking();
      initAutoTriggers();
    } else {
      lsDel('consent');
      lsDel('visits');
      ssDel('visited');
      ssDel('tos');
      config.consent = false;
    }
    emit('consent', { granted: !!granted });
  }

  // -------------------------------------------------- Marketing-Tracking

  var marketingStarted = false;

  function startMarketingTracking() {
    if (marketingStarted || !hasConsent()) return;
    marketingStarted = true;

    // Besuch zählen — einmal pro Browser-Session
    if (!ssGet('visited')) {
      ssSet('visited', '1');
      lsSet('visits', String(getVisits() + 1));
    }

    // Zeit auf der Domain — seitenübergreifend in der Session, nur bei sichtbarem Tab
    window.setInterval(function () {
      if (document.visibilityState === 'visible') {
        ssSet('tos', String(getTimeOnSite() + 1));
      }
    }, 1000);
  }

  function getVisits() { return parseInt(lsGet('visits') || '0', 10) || 0; }
  function getTimeOnSite() { return parseInt(ssGet('tos') || '0', 10) || 0; }

  // ---------------------------------------------------------- Remember/Sperre

  function isSuppressed(name) {
    var until = parseInt(lsGet('closed:' + name) || '0', 10);
    if (!until) return false;
    if (Date.now() > until) { lsDel('closed:' + name); return false; }
    return true;
  }

  function remember(popup, name) {
    var days = parseFloat(attr(popup, 'remember', '0'));
    if (days > 0) lsSet('closed:' + name, String(Date.now() + days * 864e5));
  }

  // ------------------------------------------------------------ DOM-Zugriffe

  function getPopup(name) { return $('[' + A + '="' + name + '"]'); }
  function getWrapper(popup) {
    return (popup && popup.closest('[' + A + '-element="wrapper"]')) || $('[' + A + '-element="wrapper"]');
  }
  function getOverlay(wrapper) {
    return (wrapper && $('[' + A + '-element="overlay"]', wrapper)) || $('[' + A + '-element="overlay"]');
  }

  // ----------------------------------------------------------------- Zustand

  var state = {
    openName: null,
    lastFocus: null,
    bodyOverflow: '',
    scrollLocked: false, // Original-overflow nur beim ersten Sperren merken, nie 'hidden' als Original übernehmen
    autoShown: false,
    closing: false,
    seq: 0 // zählt Öffnen/Schließen hoch; veraltete Schließ-Timer erkennen sich daran
  };

  // ------------------------------------------------------------- Öffnen

  // Prüft den tatsächlichen DOM-Zustand statt sich blind auf state.openName zu verlassen.
  // Wichtig, falls ein Popup von außerhalb (z. B. eine nicht entfernte alte Webflow-
  // Interaction) geschlossen wurde, ohne dass unser close() dabei aufgerufen wurde —
  // sonst bliebe state.openName hängen und ein erneutes Öffnen würde nie mehr greifen.
  function isVisuallyOpen(popup) {
    return !!popup && getComputedStyle(popup).display !== 'none';
  }

  function open(name, meta) {
    var popup = getPopup(name);
    if (!popup) {
      window.console && console.warn('[av-popup] Kein Popup mit ' + A + '="' + name + '" gefunden.');
      return;
    }
    if (state.openName === name && isVisuallyOpen(popup)) return;
    if (state.openName && state.openName !== name) closeNow(); // nur ein Popup gleichzeitig

    // Läuft noch eine Schließ-Animation, deren Timer gleich alles ausblenden würde: entwerten.
    state.seq++;
    state.closing = false;

    var wrapper = getWrapper(popup);
    var overlay = getOverlay(wrapper);
    var duration = parseInt(attr(popup, 'duration', DEFAULT_DURATION), 10);
    var animation = attr(popup, 'animation', DEFAULT_ANIMATION);

    // Geschwister-Popups im Wrapper verstecken, Ziel-Popup anzeigen
    if (wrapper) {
      $$('[' + A + ']', wrapper).forEach(function (p) { p.style.display = 'none'; });
      wrapper.style.display = attr(wrapper, 'display', 'flex');
      wrapper.removeAttribute('aria-hidden');
    }
    popup.style.display = attr(popup, 'display', 'block');
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-modal', 'true');
    popup.setAttribute('tabindex', '-1');

    if (overlay) {
      overlay.style.display = 'block';
      animate(overlay, 'fade', duration, true);
    }
    animate(popup, animation, duration, true);

    // Scroll-Lock + Fokus. Beim Wechsel Popup A → Popup B ist die Sperre schon aktiv:
    // dann weder overflow noch Fokus-Ursprung überschreiben.
    if (!state.scrollLocked) {
      state.bodyOverflow = document.body.style.overflow;
      state.lastFocus = document.activeElement;
      state.scrollLocked = true;
    }
    document.body.style.overflow = 'hidden';
    popup.focus({ preventScroll: true });

    state.openName = name;
    emit('open', { name: name, popup: popup, trigger: (meta && meta.trigger) || 'manual' });
  }

  // ------------------------------------------------------------- Schließen

  function close() {
    if (!state.openName || state.closing) return;
    var name = state.openName;
    var popup = getPopup(name);
    var wrapper = getWrapper(popup);
    var overlay = getOverlay(wrapper);
    var duration = parseInt(attr(popup, 'duration', DEFAULT_DURATION), 10);
    var animation = attr(popup, 'animation', DEFAULT_ANIMATION);

    state.closing = true;
    var token = ++state.seq;
    remember(popup, name);

    if (overlay) animate(overlay, 'fade', duration, false);
    animate(popup, animation, duration, false, function () {
      if (token !== state.seq) return; // inzwischen wieder geöffnet → nicht ausblenden
      if (wrapper) {
        wrapper.style.display = 'none';
        wrapper.setAttribute('aria-hidden', 'true');
      }
      if (overlay) overlay.style.display = 'none';
      popup.style.display = 'none';
      state.closing = false;
    });

    document.body.style.overflow = state.bodyOverflow;
    state.scrollLocked = false;
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus({ preventScroll: true });

    state.openName = null;
    emit('close', { name: name, popup: popup });
  }

  // Sofort schließen ohne Animation (beim Wechsel zwischen Popups)
  function closeNow() {
    var popup = getPopup(state.openName);
    if (popup) popup.style.display = 'none';
    state.openName = null;
    state.closing = false;
  }

  // ------------------------------------------------------- Klick-Delegation

  document.addEventListener('click', function (e) {
    var opener = e.target.closest('[' + A + '-open]');
    if (opener) {
      e.preventDefault();
      open(opener.getAttribute(A + '-open'));
      return;
    }
    var closer = e.target.closest('[' + A + '-close]');
    if (closer) {
      e.preventDefault();
      close();
      return;
    }
    // Klick auf das Overlay (aber nicht ins Popup selbst) schließt
    if (e.target.closest('[' + A + '-element="overlay"]') && !e.target.closest('[' + A + ']')) {
      close();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.openName) close();

    // Einfache Fokus-Falle: Tab bleibt im offenen Popup
    if (e.key === 'Tab' && state.openName) {
      var popup = getPopup(state.openName);
      if (!popup) return;
      var focusables = $$('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])', popup)
        .filter(function (el) { return el.offsetParent !== null; });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!popup.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  // ------------------------------------------------------------ URL-Trigger
  // #popup=name öffnet das Popup direkt (z. B. für Links aus E-Mails)

  function checkHash() {
    var match = /^#popup=(.+)$/.exec(window.location.hash);
    if (match) open(decodeURIComponent(match[1]), { trigger: 'hash' });
  }
  window.addEventListener('hashchange', checkHash);

  // ------------------------------------------------------------ Auto-Trigger
  //
  // av-popup-trigger="load"          + av-popup-delay="5"   (Sekunden nach Seitenaufruf)
  // av-popup-trigger="time-on-site"  + av-popup-time="60"   (Sekunden auf der Domain, Consent nötig)
  // av-popup-trigger="visits"        + av-popup-visits="3"  (ab dem X-ten Besuch, Consent nötig)
  //
  // Pro Seitenaufruf wird maximal EIN Popup automatisch geöffnet.
  // Bei mehreren gleichzeitig fälligen entscheidet av-popup-priority (höher gewinnt).

  var autoTimer = null;
  var pageLoadedAt = Date.now();

  function initAutoTriggers() {
    if (state.autoShown || autoTimer) return;

    var candidates = $$('[' + A + '-trigger]').map(function (el) {
      return {
        el: el,
        name: el.getAttribute(A),
        trigger: attr(el, 'trigger'),
        delay: parseFloat(attr(el, 'delay', '0')),
        time: parseFloat(attr(el, 'time', '30')),
        visits: parseInt(attr(el, 'visits', '2'), 10),
        priority: parseInt(attr(el, 'priority', '0'), 10)
      };
    }).filter(function (c) { return c.name; });

    if (!candidates.length) return;

    function eligible(c) {
      if (isSuppressed(c.name)) return false;
      var elapsed = (Date.now() - pageLoadedAt) / 1000;
      switch (c.trigger) {
        case 'load':
          return elapsed >= c.delay;
        case 'visits':
          return hasConsent() && getVisits() >= c.visits && elapsed >= c.delay;
        case 'time-on-site':
          return hasConsent() && getTimeOnSite() >= c.time;
        default:
          return false;
      }
    }

    function tick() {
      if (state.autoShown) { window.clearInterval(autoTimer); autoTimer = null; return; }
      if (state.openName) return; // manuell geöffnetes Popup nicht unterbrechen
      var due = candidates.filter(eligible);
      if (!due.length) return;
      due.sort(function (a, b) { return b.priority - a.priority; });
      state.autoShown = true;
      window.clearInterval(autoTimer);
      autoTimer = null;
      open(due[0].name, { trigger: due[0].trigger });
    }

    autoTimer = window.setInterval(tick, 500);
    tick();
  }

  // ------------------------------------------------------------------- Init

  function init() {
    // Wrapper zur Sicherheit verstecken (falls in Webflow gerade sichtbar geschaltet)
    var wrapper = $('[' + A + '-element="wrapper"]');
    if (wrapper) {
      wrapper.style.display = 'none';
      wrapper.setAttribute('aria-hidden', 'true');
    }
    startMarketingTracking();
    checkHash();
    initAutoTriggers();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // --------------------------------------------------------------- JS-API

  window.avPopup = {
    version: VERSION,
    open: function (name) { open(name, { trigger: 'api' }); },
    close: close,
    setConsent: setConsent,
    hasConsent: hasConsent,
    // Löscht alle av-popup-Daten aus dem Storage (praktisch zum Testen)
    reset: function () {
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf(STORE) === 0) localStorage.removeItem(k); });
        Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(STORE) === 0) sessionStorage.removeItem(k); });
      } catch (e) {}
    }
  };
})();
