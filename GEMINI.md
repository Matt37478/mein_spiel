# Projekt-Regeln für mein HTML5-Spiel

## Dateistruktur & Sauberkeit
- Teile den Code immer sauber in drei Dateien im Hauptverzeichnis (oder dem im Issue genannten Unterverzeichnis) auf:
  1. `index.html` (nur Grundgerüst, Verknüpfungen und UI-Container)
  2. `style.css` (komplettes Layout und Design)
  3. `game.js` (gesamte Spiellogik, Steuerung und Rendering)
- Ändere bei kleinen Anpassungen möglichst nur die betroffene Datei (z. B. nur `style.css` für Farben oder nur `game.js` für Geschwindigkeit), um Tokens zu sparen.
Führe keine unnötigen Such- oder List-Befehle aus. Lies nur direkt die im Prompt genannte Datei und schreibe die Änderung in einem einzigen Schritt.

## Externe Bibliotheken & Medien
- Externe JavaScript-Bibliotheken (z. B. Phaser 3, Three.js, Matter.js, Tone.js) dürfen über bekannte CDNs wie jsDelivr oder cdnjs per `<script>`-Tag eingebunden werden, wenn danach gefragt wird.
- Nutze keine externen Bilder oder MP3-Dateien von fremden URLs. Zeichne Grafiken per HTML5 Canvas/SVG und erzeuge Sounds bei Bedarf per Web Audio API oder Tone.js.

## Smartphone-Optimierung & Steuerung
- Das Spiel muss auf Smartphones im Hochformat (Portrait) vollflächig ohne Scrollbalken und ohne versehentliches Zoomen laufen (`overflow: hidden`, `touch-action: none`).
- Unterstütze immer Touch-Steuerung (Tippen/Wischen/Buttons auf dem Bildschirm) für das Handy UND Tastatursteuerung (Pfeiltasten/Leertaste) zum Testen.

## Grafikstil & Spielfluss
- Standard-Stil (sofern nicht anders gewünscht): Minimalistischer Neon-Arcade-Look auf dunklem Hintergrund (`#0d0d1a`).
- Zeige oben gut lesbar den aktuellen Punktestand und den Highscore (dauerhaft gespeichert über `localStorage`).
- Baue immer einen klaren Start-Bildschirm, eine Pause-Möglichkeit und einen „Game Over“-Bildschirm mit Neustart-Button ein.
