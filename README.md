# avrio-popups.js

Attribut-gesteuerte Popups für Webflow — Finsweet-Style. Ein Skript, beliebig viele Popups pro Seite, keine Webflow-Interactions nötig. Styling von Overlay und Popup-Divs bleibt komplett in Webflow.

## Einbindung

```html
<script src="https://cdn.avrio-hosting.de/libs/avrio-popups/avrio-popups.js?v=1"></script>
```

Im Webflow-Projekt unter **Site Settings → Custom Code → Footer Code** (oder pro Seite im Page-Footer). Beim Deployen einer neuen Version den `?v=`-Parameter hochzählen, um den CDN-Cache zu umgehen.

## Webflow-Struktur

```
Popups Wrapper                          av-popup-element="wrapper"   (display: none!)
├── Popup Overlay                       av-popup-element="overlay"
├── Div "Popup 1"                       av-popup="newsletter"
└── Div "Popup 2"                       av-popup="beratung"
```

Regeln:

- **Wrapper**: `position: fixed`, volle Fläche, zentriert die Popups (z. B. Flex mit `align/justify: center`) und steht auf `display: none`. Das Skript blendet ihn ein/aus.
- **Overlay**: absolut positioniert, volle Fläche, halbtransparent — Styling frei. Liegt als erstes Kind im Wrapper.
- **Popup-Divs**: Geschwister des Overlays (nicht darin verschachtelt). Styling komplett frei. Ein neues Popup = bestehendes Div duplizieren und **nur das `av-popup`-Attribut ändern**.
- Der Schließen-Button in jedem Popup bekommt `av-popup-close` (ohne Wert).
- Keine Webflow-Interactions und keine BRIX-Klassen nötig — Öffnen, Schließen, Overlay-Klick, ESC-Taste und Animationen übernimmt das Skript.

## Popup öffnen

Beliebiges Element (Link, Button, Bild …):

```
av-popup-open="newsletter"
```

Zusätzlich funktioniert `#popup=newsletter` als URL-Fragment — praktisch für Links aus E-Mails oder von anderen Seiten.

## Attribut-Referenz

### Elemente

| Attribut | Element | Bedeutung |
|---|---|---|
| `av-popup-element="wrapper"` | Sammel-Div | Container aller Popups einer Seite |
| `av-popup-element="overlay"` | Overlay-Div | Abdunkelung; Klick darauf schließt |
| `av-popup="<name>"` | Popup-Div | Eindeutiger Name des Popups |
| `av-popup-open="<name>"` | Link/Button | Öffnet das Popup |
| `av-popup-close` | Element im Popup | Schließt das offene Popup |

### Optionen am Popup-Div

| Attribut | Default | Bedeutung |
|---|---|---|
| `av-popup-animation` | `fade` | `fade`, `slide-up`, `slide-down`, `scale`, `none` |
| `av-popup-duration` | `300` | Animationsdauer in ms |
| `av-popup-display` | `block` | display-Wert des Popups im offenen Zustand |
| `av-popup-remember` | — | Tage, die das Popup nach dem Schließen nicht mehr **automatisch** erscheint (manuelles Öffnen geht immer) |

### Auto-Trigger am Popup-Div

Pro Seitenaufruf öffnet sich maximal **ein** Popup automatisch. Sind mehrere gleichzeitig fällig, gewinnt die höhere `av-popup-priority` (Default `0`).

| Trigger | Zusatz-Attribute | Bedeutung |
|---|---|---|
| `av-popup-trigger="load"` | `av-popup-delay="5"` | Öffnet X Sekunden nach Seitenaufruf |
| `av-popup-trigger="time-on-site"` | `av-popup-time="60"` | Öffnet, sobald der Besucher X Sekunden kumuliert auf der Domain war (seitenübergreifend, pro Browser-Session, nur sichtbarer Tab) — **Consent nötig** |
| `av-popup-trigger="visits"` | `av-popup-visits="3"`, optional `av-popup-delay` | Öffnet ab dem X-ten Besuch (1 Besuch = 1 Browser-Session) — **Consent nötig** |

Empfehlung: Auto-Trigger immer mit `av-popup-remember` kombinieren, sonst erscheint das Popup bei jedem Seitenaufruf erneut.

## DSGVO / Consent

Das Skript trennt zwei Ebenen:

- **Funktional (immer aktiv, keine Einwilligung nötig):** Das Merken von „Popup wurde geschlossen" (`av-popup-remember`) setzt den ausdrücklichen Wunsch des Besuchers um und ist technisch erforderlich (§ 25 Abs. 2 TTDSG).
- **Marketing (nur mit Consent):** Besucherzählung (`visits`) und Zeit-auf-Domain (`time-on-site`) sind Verhaltenstracking. Ohne Consent werden diese Daten weder geschrieben noch gelesen — die Trigger bleiben stumm.

Consent erteilen — aus dem Cookie-Banner/Consent-Tool heraus:

```js
avPopup.setConsent(true);   // aktiviert Marketing-Tracking, gespeicherter Zustand
avPopup.setConsent(false);  // Widerruf: löscht Besucherzähler & Zeitmessung
```

Beispiel Usercentrics/Cookiebot: im Event-Listener der Kategorie „Marketing" `avPopup.setConsent(...)` aufrufen.

Alternativ für Seiten ohne Banner-Pflicht (z. B. interne Tools) direkt am Script-Tag:

```html
<script src=".../avrio-popups.js?v=1" av-popup-consent="granted"></script>
```

Alle Daten liegen im `localStorage`/`sessionStorage` unter dem Präfix `av-popup:` — keine Cookies, keine Übertragung an Server.

## JS-API & Events

```js
avPopup.open('newsletter');   // Popup öffnen (ignoriert remember-Sperre)
avPopup.close();              // offenes Popup schließen
avPopup.setConsent(true);     // Marketing-Consent setzen/widerrufen
avPopup.hasConsent();         // aktueller Consent-Status
avPopup.reset();              // alle av-popup-Daten löschen (zum Testen)
avPopup.version;              // Versionsstring
```

Events (auf `document`, z. B. fürs GTM-Tracking):

```js
document.addEventListener('av-popup:open',  e => console.log(e.detail)); // {name, popup, trigger: 'manual'|'load'|'visits'|'time-on-site'|'hash'|'api'}
document.addEventListener('av-popup:close', e => console.log(e.detail));
document.addEventListener('av-popup:consent', e => console.log(e.detail));
```

## Barrierefreiheit

Automatisch vom Skript: `role="dialog"` + `aria-modal`, Fokus springt ins Popup und zurück, Tab-Fokus bleibt im Popup gefangen, ESC schließt, Scroll-Lock am Body, Animationen respektieren `prefers-reduced-motion`.

## Demo

[demo/index.html](demo/index.html) lokal im Browser öffnen — enthält alle drei Trigger-Typen und Consent-Testbuttons.

## Changelog

- **1.0.0** — Initiale Version: Öffnen/Schließen per Attribut, Overlay/ESC-Close, Animationen, Auto-Trigger (load, time-on-site, visits), remember-Sperre, Consent-Gate, Hash-Trigger, JS-API, Events, A11y.
