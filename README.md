# avrio-popups

Popups für Webflow, gesteuert nur über Custom Attributes (wie die Finsweet-Attribute). Ein Skript pro Site, beliebig viele Popups pro Seite, keine Webflow-Interactions. Overlay und Popups werden ganz normal in Webflow gestaltet; das Skript blendet nur ein und aus.

**Aktuelle Version: `v1.0.2`** · Repo: `github.com/avriomarketing/avrio-popups` (öffentlich, damit jsDelivr ausliefern kann)

---

## Inhalt

1. [Schnellstart](#1-schnellstart)
2. [Skript einbinden](#2-skript-einbinden)
3. [Aufbau in Webflow](#3-aufbau-in-webflow)
4. [Attribut-Referenz](#4-attribut-referenz)
5. [Rezepte](#5-rezepte)
6. [Consent / DSGVO](#6-consent--dsgvo)
7. [JS-API und Events](#7-js-api-und-events)
8. [Einrichtung per Webflow-MCP (für Claude)](#8-einrichtung-per-webflow-mcp-für-claude)
9. [Fehlersuche](#9-fehlersuche)
10. [Neue Version veröffentlichen](#10-neue-version-veröffentlichen)
11. [Wo ist es im Einsatz?](#11-wo-ist-es-im-einsatz)
12. [Changelog](#12-changelog)

---

## 1. Schnellstart

1. Skript in **Site Settings → Custom Code** einfügen (Head oder Footer):
   ```html
   <script src="https://cdn.jsdelivr.net/gh/avriomarketing/avrio-popups@v1.0.2/avrio-popups.js"></script>
   ```
2. Auf der Seite einen **Wrapper** anlegen: Attribut `av-popup-element` = `wrapper`.
3. Darin ein **Overlay**: `av-popup-element` = `overlay`.
4. Daneben (nicht im Overlay!) das **Popup**: `av-popup` = `newsletter`.
5. Im Popup einen Schließen-Button: `av-popup-close` (Wert leer lassen).
6. Irgendwo auf der Seite einen Link/Button: `av-popup-open` = `newsletter`.
7. Publishen. Fertig.

---

## 2. Skript einbinden

### URL

```
https://cdn.jsdelivr.net/gh/avriomarketing/avrio-popups@v1.0.2/avrio-popups.js
```

- Die Version steht **in der URL** (`@v1.0.2`). jsDelivr cached jede Version dauerhaft (`immutable`) → kein `?v=`-Cache-Buster nötig. Für ein Update wird nur die Versionsnummer in der URL geändert.
- Immer eine **feste Version** einbinden, nie `@main` oder `@latest`: so ändert sich eine Live-Site nie unbemerkt.
- Minifizierte Variante (7 statt 15 KB, jsDelivr erzeugt sie automatisch): `…@v1.0.2/avrio-popups.min.js`. Getestet und funktionsgleich. Wird ein SRI-Hash gebraucht, die normale `.js` nehmen.

### Wo in Webflow

- **Site Settings → Custom Code → Head Code oder Footer Code.** Beides funktioniert: Das Skript wartet selbst auf `DOMContentLoaded` und findet die Popups auch, wenn es vor ihnen im HTML steht.
- Alternativ ein Embed-Element im Footer-Component.
- **Nur an einer Stelle einbinden.** Wird es doch doppelt geladen, bricht die zweite Kopie ab (Schutz seit v1.0.2). Sauberer ist trotzdem eine Stelle.

### Mit Consent-Tool (CCM19) laden

Auf den GPP-Sites wird das Skript über CCM19 erst nach Einwilligung geladen (jsDelivr ist ein Drittanbieter, der die IP-Adresse sieht):

```html
<script type="text/x-ccm-loader" data-ccm-loader-group="group-bib"
        src="https://cdn.jsdelivr.net/gh/avriomarketing/avrio-popups@v1.0.2/avrio-popups.js"></script>
```

Ob das Skript dann vor der Einwilligung lädt, entscheidet die CCM19-Konfiguration der Gruppe. Auf den GPP-Sites lädt `group-bib` laut Test vom 01.12.2026 **auch ohne Einwilligung** (Banner noch offen, Popups funktionieren). Wäre die Gruppe einwilligungspflichtig, gäbe es ohne Zustimmung gar keine Popups, auch keine per Klick. Das Skript kommt in beiden Fällen damit klar, erst nach dem Seitenaufbau nachgeladen zu werden.

### Mit SRI-Hash (optional)

Für feste Versionen kann ein Integrity-Hash mitgegeben werden. Webflow verlangt ihn, wenn das Skript per API als „Registered Script" eingebunden wird (siehe Abschnitt 8). Hash berechnen:

```bash
curl -s https://cdn.jsdelivr.net/gh/avriomarketing/avrio-popups@v1.0.2/avrio-popups.js | openssl dgst -sha384 -binary | openssl base64 -A | sed 's/^/sha384-/'
```

Hashes der veröffentlichten Versionen stehen im [Changelog](#12-changelog).

---

## 3. Aufbau in Webflow

### Struktur

```
Popups Wrapper        av-popup-element="wrapper"
├── Popup Overlay     av-popup-element="overlay"
├── Popup 1           av-popup="newsletter"
│   └── Close-Button  av-popup-close
└── Popup 2           av-popup="beratung"
    └── Close-Button  av-popup-close
```

- **Ein Wrapper pro Seite.** Alle Popups dieser Seite liegen darin. Soll ein Popup auf allen Seiten verfügbar sein, kommt der Wrapper in ein Component, das überall eingebunden ist (z. B. Footer).
- **Overlay und Popups sind Geschwister** (direkte Kinder des Wrappers). Popups nie *in* das Overlay legen, sonst schließt ein Klick ins Popup.
- **Neues Popup:** vorhandenes Popup-Div duplizieren, Inhalt ändern, **nur den Wert von `av-popup` ändern.** Mehr ist nicht nötig.
- Klassennamen sind egal. Das Skript arbeitet ausschließlich mit den Attributen.
- Keine Webflow-Interactions an diese Elemente hängen. Öffnen, Schließen, Overlay-Klick, ESC und Animationen macht das Skript. Alte Interactions (z. B. aus BRIX-Templates) entfernen, sonst kommen sich beide in die Quere.

### Empfohlene Styles

Das Skript setzt nur `display`, `opacity` und `transform` per Inline-Style. Alles andere ist Webflow-Styling:

| Element | Pflicht | Empfehlung |
|---|---|---|
| **Wrapper** | `position: fixed` · `inset: 0` (top/right/bottom/left 0) · `display: none` · hoher `z-index` (z. B. 9000) | Etwas `padding` (z. B. 1rem), damit das Popup auf Mobil nicht am Rand klebt. Beim Öffnen schaltet das Skript den Wrapper auf `display: flex`. |
| **Overlay** | `position: absolute` · `inset: 0` | Hintergrundfarbe halbtransparent, z. B. `rgba(0,0,0,.6)`. Optional `backdrop-filter: blur()`. |
| **Popup** | `position: relative` · `z-index: 1` (liegt über dem Overlay) · `margin: auto` (zentriert im Flex-Wrapper, ganz ohne Ausrichtungs-Einstellungen am Wrapper) | `max-width`, `width: 100%`, Hintergrund, Radius, Padding, `max-height: 90vh` + `overflow: auto` für lange Inhalte. |
| **Close-Button** | – | `position: absolute` oben rechts im Popup. Bei Icon-only `aria-label="Schließen"` setzen. |

**Arbeiten im Designer:** Der Wrapper steht auf `display: none`, damit er beim Laden nicht kurz aufblitzt. Zum Gestalten den Wrapper vorübergehend auf `flex` stellen (oder im Navigator einblenden) und vor dem Publishen wieder auf `none`. Das Skript blendet ihn beim Start zusätzlich aus.

---

## 4. Attribut-Referenz

In Webflow: Element auswählen → **Element Settings (Zahnrad) → Custom Attributes → „+"** → Name und Wert eintragen. Attribute ohne Wert (`av-popup-close`) einfach mit leerem Wert anlegen.

**Wichtig:** Alle Optionen eines Popups (Animation, Trigger, Merken …) kommen **auf das Popup-Div selbst**, also auf dasselbe Element, das `av-popup="name"` trägt. Nicht auf den Wrapper, nicht auf den Link.

### Grundgerüst

| Attribut | Wert | Wohin | Wirkung |
|---|---|---|---|
| `av-popup-element` | `wrapper` | Sammel-Div | Container aller Popups der Seite |
| `av-popup-element` | `overlay` | Div im Wrapper | Abdunkelung; Klick darauf schließt |
| `av-popup` | Name, z. B. `newsletter` | Popup-Div | Name des Popups, pro Seite eindeutig. Nur Kleinbuchstaben, Ziffern, `-` verwenden. |
| `av-popup-open` | Name des Popups | beliebiges Element (Link, Button, Bild …) | Klick öffnet das Popup |
| `av-popup-close` | *(leer)* | Element **im** Popup | Klick schließt das offene Popup |

### Optionen am Popup-Div

| Attribut | Standard | Werte / Bedeutung | Modus |
|---|---|---|---|
| `av-popup-animation` | `fade` | `fade` · `slide-up` · `slide-down` · `scale` · `none` | Funktional |
| `av-popup-duration` | `300` | Dauer der Animation in Millisekunden (gilt auch fürs Overlay) | Funktional |
| `av-popup-display` | `block` | `display`-Wert des Popups im offenen Zustand, z. B. `flex` | Funktional |
| `av-popup-remember` | – | Tage, die das Popup nach dem Schließen **nicht mehr automatisch** erscheint. Per Klick lässt es sich immer öffnen. Dezimalzahlen erlaubt (`0.5` = 12 h). | Funktional |

### Option am Wrapper

| Attribut | Standard | Bedeutung |
|---|---|---|
| `av-popup-display` | `flex` | `display`-Wert des Wrappers im offenen Zustand |

### Automatisch öffnen (Trigger) – am Popup-Div

| Attribut | Zusatz-Attribute | Öffnet … | Modus |
|---|---|---|---|
| `av-popup-trigger` = `load` | `av-popup-delay` = Sekunden (Standard `0`) | X Sekunden nach dem Seitenaufruf | Funktional |
| `av-popup-trigger` = `time-on-site` | `av-popup-time` = Sekunden (Standard `30`) | sobald der Besucher insgesamt X Sekunden auf der Domain war (über alle Seiten, pro Browser-Sitzung, nur bei sichtbarem Tab) | **Marketing** |
| `av-popup-trigger` = `visits` | `av-popup-visits` = Anzahl (Standard `2`), optional `av-popup-delay` | ab dem X-ten Besuch (1 Besuch = 1 Browser-Sitzung) | **Marketing** |
| `av-popup-priority` | Zahl (Standard `0`) | Sind mehrere Trigger gleichzeitig fällig, gewinnt die höhere Zahl | – |

Regeln:
- Pro Seitenaufruf öffnet sich **höchstens ein** Popup automatisch.
- Ein automatischer Trigger unterbricht nie ein Popup, das der Besucher gerade selbst geöffnet hat.
- **Auto-Trigger immer mit `av-popup-remember` kombinieren**, sonst kommt das Popup bei jedem Seitenaufruf wieder.
- **Marketing**-Trigger tun nichts, solange kein Marketing-Consent erteilt ist (siehe [Abschnitt 6](#6-consent--dsgvo)).

### Per URL öffnen

`#popup=newsletter` am Ende einer URL öffnet das Popup direkt nach dem Laden, z. B. für Links aus E-Mails:
`https://example.de/kontakt#popup=newsletter`

---

## 5. Rezepte

**Popup per Button öffnen**
- Popup-Div: `av-popup` = `kontakt`
- Button: `av-popup-open` = `kontakt`

**Mehrere Buttons, ein Popup:** Jeder Button bekommt `av-popup-open` = `kontakt`.

**Popup aus einem Popup heraus wechseln:** Button im Popup A mit `av-popup-open` = `b`. A schließt sofort, B öffnet.

**Nach 5 Sekunden automatisch, dann 7 Tage Ruhe**
```
av-popup="aktion"  av-popup-trigger="load"  av-popup-delay="5"  av-popup-remember="7"
```

**Wiederkehrende Besucher (ab 3. Besuch), danach 30 Tage Ruhe**, braucht Marketing-Consent
```
av-popup="wiederkehrer"  av-popup-trigger="visits"  av-popup-visits="3"  av-popup-remember="30"
```

**Nach 2 Minuten auf der Website**, braucht Marketing-Consent
```
av-popup="beratung"  av-popup-trigger="time-on-site"  av-popup-time="120"  av-popup-remember="14"
```

**Popup mit Flex-Layout von unten einschieben**
```
av-popup="info"  av-popup-display="flex"  av-popup-animation="slide-up"  av-popup-duration="400"
```

---

## 6. Consent / DSGVO

Das Skript hat zwei Modi. **Ohne weiteres Zutun ist nur der funktionale Modus aktiv.** Dafür ist kein Initialisierungs-Code nötig.

| Modus | Aktiv | Betrifft |
|---|---|---|
| **Funktional** | immer | Öffnen/Schließen, Overlay, ESC, Animationen, `av-popup-remember`, Trigger `load`, `#popup=` |
| **Marketing** | erst nach `avPopup.setConsent(true)` | Besuchszähler (`visits`) und Zeit auf der Domain (`time-on-site`) |

- `av-popup-remember` ist **funktional**: Es speichert nur den Wunsch des Besuchers „nicht mehr zeigen" (technisch erforderlich, § 25 Abs. 2 TDDDG).
- Ohne Marketing-Consent werden Besuche und Verweildauer **weder gespeichert noch gelesen**. Popups mit `visits`/`time-on-site` öffnen sich dann nie automatisch. Es gibt keine Fehlermeldung, sie bleiben einfach still.
- Speicherort: `localStorage`/`sessionStorage`, Schlüssel beginnen mit `av-popup:`. Keine Cookies, keine Übertragung an einen Server.

Marketing-Consent aus dem Consent-Tool heraus setzen (in dessen Callback für die Marketing-Kategorie):

```js
avPopup.setConsent(true);   // Zählung starten, Zustand wird gespeichert
avPopup.setConsent(false);  // Widerruf: löscht Besuchszähler und Zeitmessung
```

Ohne Banner-Pflicht (z. B. internes Tool) lässt sich der Marketing-Modus direkt am Script-Tag einschalten:

```html
<script src="…/avrio-popups.js" av-popup-consent="granted"></script>
```

> Davon getrennt ist die Frage, **ob das Skript selbst** erst nach Einwilligung geladen werden darf (Drittanbieter jsDelivr). Das regelt das Consent-Tool beim Einbinden, siehe [CCM19-Beispiel](#mit-consent-tool-ccm19-laden).

---

## 7. JS-API und Events

```js
avPopup.open('newsletter');  // öffnen (ignoriert die remember-Sperre)
avPopup.close();             // offenes Popup schließen
avPopup.setConsent(true);    // Marketing-Consent setzen / mit false widerrufen
avPopup.hasConsent();        // true/false
avPopup.reset();             // alle av-popup-Daten im Browser löschen (zum Testen)
avPopup.version;             // z. B. "1.0.2" – zum Prüfen, welche Version läuft
```

Events auf `document`, z. B. für Google Tag Manager:

```js
document.addEventListener('av-popup:open', e => {
  // e.detail = { name, popup, trigger }  trigger: manual | load | visits | time-on-site | hash | api
});
document.addEventListener('av-popup:close',   e => { /* e.detail = { name, popup } */ });
document.addEventListener('av-popup:consent', e => { /* e.detail = { granted } */ });
```

**Barrierefreiheit (automatisch):** `role="dialog"`, `aria-modal`, Fokus ins Popup und beim Schließen zurück, Tab bleibt im Popup, ESC schließt, Seite scrollt nicht hinter dem Popup, `prefers-reduced-motion` schaltet Animationen ab.

---

## 8. Einrichtung per Webflow-MCP (für Claude)

Checkliste, um auf einer Webflow-Site ein Popup komplett einzurichten.

### Vorab klären
- **Site-ID und Workspace.** Es gibt zwei Webflow-Connectoren: `e0615e95…` sieht nur den Workspace „Easytraktor 2026", `bf83b1a0…` nur AVRIO (dort liegen die GPP-Sites).
- **Live oder Staging?** Bei Sites mit Custom Domain nicht per API publishen, erst fragen.
- Gibt es schon einen Wrapper? Suchen: `data_element_tool → query_elements` mit `element_filter: { attribute_name: "av-popup-element" }`. Wenn ja: neues Popup nur hinzufügen (vorhandenes Popup als Vorlage, gleiche Klassen).
- **Vorhandene Klassen nutzen** (Popup-Klassen der Site), keine neuen erfinden, wenn es schon welche gibt.

### Schritt 1: Skript einbinden
1. Prüfen, ob es schon geladen wird: veröffentlichte Seite per `curl` holen und nach `avrio-popups` suchen.
2. Einbinden, je nach Connector:
   - **`data_scripts_tool`** (seit Ende November 2026 an beiden Connectoren):
     - Entweder `get_site_freeform_code` lesen, die Script-Zeile **anhängen** und mit `set_site_freeform_code` zurückschreiben. Achtung: Das ersetzt den ganzen Block, also immer zuerst lesen.
     - Oder `register_hosted_script` (URL, `integrity_hash` aus dem Changelog, `version` ohne „v", `display_name` „avriopopups") und danach `add_site_script` mit `location: "footer"`.
   - Fehlt das Werkzeug (`get_more_tools` fragen): Tobias trägt die Zeile in Site Settings → Custom Code ein. Die fertige Zeile mitliefern.
3. Bei CCM19-Sites die Attribute `type="text/x-ccm-loader" data-ccm-loader-group="…"` beibehalten.

### Schritt 2: Elemente anlegen (`data_element_builder`)
Wrapper als Kind von `body` bzw. im gewünschten Component. Ein Aufruf mit verschachtelten `children`:

```json
{
  "type": "DivBlock",
  "set_style": { "style_names": ["popups-wrapper"] },
  "set_attributes": { "attributes": [{ "name": "av-popup-element", "value": "wrapper" }] },
  "children": [
    { "type": "DivBlock",
      "set_style": { "style_names": ["popup-overlay"] },
      "set_attributes": { "attributes": [{ "name": "av-popup-element", "value": "overlay" }] } },
    { "type": "DivBlock",
      "set_style": { "style_names": ["popup"] },
      "set_attributes": { "attributes": [
        { "name": "av-popup", "value": "newsletter" },
        { "name": "av-popup-animation", "value": "slide-up" } ] },
      "children": [
        { "type": "Button", "set_text": { "text": "×" },
          "set_attributes": { "attributes": [
            { "name": "av-popup-close", "value": "" },
            { "name": "aria-label", "value": "Schließen" } ] } },
        { "type": "Heading", "set_heading_level": { "heading_level": 3 }, "set_text": { "text": "…" } },
        { "type": "Paragraph", "set_text": { "text": "…" } }
      ] }
  ]
}
```

- Klassen vorher anlegen (`data_style_tool`), Werte aus [Empfohlene Styles](#empfohlene-styles). Der Wrapper bekommt `display: none`.
- Attribute an bestehenden Elementen setzen: `data_element_tool → set_attributes`.
- Öffnen-Link: am vorhandenen Button `av-popup-open` = Name setzen.
- Elemente im Navigator benennen (`set_display_name`): „Popups Wrapper", „Popup Overlay", „Popup Newsletter".

### Schritt 3: Prüfen
1. Publishen (nur Staging ohne Rückfrage), dann die veröffentlichte Seite per `curl` holen und nach `av-popup` suchen: Wrapper, Overlay, Popup, Open-Link und Close vorhanden?
2. Im Browser die Konsole öffnen:
   - `avPopup.version` → Version korrekt?
   - `avPopup.open('newsletter')` → Popup sichtbar?
   - Dann Close, Overlay-Klick und ESC testen und den Open-Link klicken. Bei CCM19 vorher der Gruppe zustimmen.
3. Auto-Trigger testen: `avPopup.reset()` und neu laden. Für `visits`/`time-on-site` vorher `avPopup.setConsent(true)` aufrufen.

---

## 9. Fehlersuche

| Symptom | Ursache / Lösung |
|---|---|
| `avPopup` ist `undefined` | Skript nicht geladen: URL/Version prüfen, Netzwerk-Tab ansehen. Bei CCM19: Wurde der Gruppe zugestimmt? |
| Konsole: `[av-popup] Kein Popup mit av-popup="…" gefunden` | Name bei `av-popup-open` und `av-popup` unterschiedlich (Tippfehler, Groß/klein) oder Popup liegt nicht auf dieser Seite. |
| Popup blitzt beim Laden kurz auf | Wrapper in Webflow nicht auf `display: none`. |
| Popup liegt hinter Header/Navbar | `z-index` des Wrappers höher als der des Headers setzen. |
| Klick ins Popup schließt es | Popup liegt im Overlay statt daneben. |
| Öffnet nur einmal, danach nicht mehr | Alte Webflow-Interaction schließt parallel mit. Interaction entfernen; seit v1.0.1 öffnet das Skript trotzdem wieder. |
| Seite scrollt nach dem Schließen nicht mehr | Bis v1.0.1 möglich, wenn Popup A direkt Popup B öffnete. Auf v1.0.2 aktualisieren. |
| Auto-Popup kommt nie | `av-popup-remember`-Sperre aktiv (`avPopup.reset()`), Marketing-Trigger ohne Consent, oder ein anderes Popup mit höherer Priorität war schon dran. |
| Auto-Popup kommt bei jedem Aufruf | `av-popup-remember` fehlt. |

---

## 10. Neue Version veröffentlichen

```bash
cd ~/avrio-popups
python3 -m http.server 8471   # Demo: http://localhost:8471/demo/index.html
```

1. `avrio-popups.js` ändern und in der Demo testen.
2. `VERSION` im Skript hochzählen und den Changelog unten ergänzen.
3. Committen, taggen, pushen:
   ```bash
   git commit -am "…"
   git tag v1.0.3
   git push && git push --tags
   ```
4. Prüfen, ob jsDelivr die neue Version ausliefert, dann den SRI-Hash berechnen ([Befehl](#mit-sri-hash-optional)) und in den Changelog eintragen:
   ```bash
   curl -s https://cdn.jsdelivr.net/gh/avriomarketing/avrio-popups@v1.0.3/avrio-popups.js | grep "VERSION ="
   ```
5. Auf jeder Site die URL auf die neue Version umstellen (siehe [Abschnitt 11](#11-wo-ist-es-im-einsatz)) und publishen.

Regeln:
- **Einen Tag nie verschieben oder neu vergeben.** jsDelivr hat die alte Datei dauerhaft gecacht; eine Korrektur bekommt immer eine neue Nummer.
- Das Repo muss **öffentlich** bleiben, sonst liefert jsDelivr nichts aus.
- Repo oder Account nicht umbenennen. Ein frei gewordener Name könnte von Fremden belegt werden, und die Sites würden dann deren Code laden.

---

## 11. Wo ist es im Einsatz?

Stand 01.12.2026. Alle Einträge stehen im **Head Code der Site Settings**, alle auf jsDelivr `@v1.0.2`, veröffentlicht und auf jeder Sitemap-Seite getestet (Öffnen, Schließen, erneut Öffnen, ESC, Scroll-Lock).

| Site | Status | Einbindung | Popups |
|---|---|---|---|
| GPP Assekuranz (`gpp-assekuranz.webflow.io`) | Staging | über CCM19 `group-bib` | `popup-fachartikel`, `popup-karriere`, `popup-veranstaltungen` (global, alle Seiten) |
| GPP Consulting (`gpp-consulting.de`) | **Live** | über CCM19 `group-bib` | dto. |
| GPP Notare (`gpp-notare.de`) | **Live** | direkt, ohne CCM19 | dto. |

Geöffnet werden alle drei über Footer-Links mit `av-popup-open` (Karriere seit 01.12.2026; der Karriere-Link in Header und Mobile-Menü von Assekuranz/Consulting führt weiterhin direkt aufs Karriereportal).

Die alte Datei auf `cdn.avrio-hosting.de/libs/avrio-popups/` (= `v1.0.1`) wird von keiner Site mehr geladen und kann gelöscht werden.

---

## 12. Changelog

| Version | SRI-Hash (`integrity`) |
|---|---|
| `v1.0.2` | `sha384-pSR1fyJeaMfGlB5BGLogMjAMt4vOJ0Rqm66ljW2C7cBCOOB85wgQt4Nc3llHZWIG` |
| `v1.0.1` | `sha384-G4zD5VWLURTOGACfPsQpCXyIFJtYqGWuFcjpRR5zipQCQB4pjFcUaTbGvf557krF` |

Die Hashes gelten für `avrio-popups.js`, nicht für die von jsDelivr erzeugte `.min.js`.

- **1.0.2**
  - Skript bricht ab, wenn es schon einmal geladen wurde (vorher liefen zwei Instanzen gegeneinander).
  - Wird ein Popup während der Schließ-Animation wieder geöffnet, blendet der alte Schließ-Timer es nicht mehr aus.
  - Scroll-Sperre: Nach einem Wechsel von Popup A zu Popup B (oder nach Schließen durch fremden Code) blieb die Seite nach dem Schließen gesperrt. Behoben.
  - Ab dieser Version wird über jsDelivr ausgeliefert.
- **1.0.1**: Ein Popup, das von außen geschlossen wurde (z. B. durch eine alte Webflow-Interaction), ließ sich per `av-popup-open` nicht mehr öffnen. Behoben.
- **1.0.0**: Erste Version. Öffnen/Schließen per Attribut, Overlay/ESC, Animationen, Auto-Trigger (`load`, `time-on-site`, `visits`), `remember`-Sperre, Consent-Modus, `#popup=`, JS-API, Events, Barrierefreiheit.
