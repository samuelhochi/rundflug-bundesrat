# Veröffentlichung über GitHub Pages

Repository: `samuelhochi/rundflug-bundesrat` · Adresse: https://samuelhochi.github.io/rundflug-bundesrat/

## Einmalig einrichten
1. Repository (öffentlich) anlegen.
2. *Settings → Pages → Source: Deploy from a branch*, Branch `main`, Ordner `/ (root)`.

## Neue Version veröffentlichen
1. Änderungen vornehmen (Spiel: `js/`, `css/`, `assets/`, `index.html`; App-Hülle: `source/src/`).
2. Im Ordner `source/`:
   ```bash
   npm install      # nur beim ersten Mal
   npm test         # automatisierte Tests
   npm run build    # erzeugt app/shell.js, app/shell.css und sw.js
   ```
   `npm run build` ist **bei jeder Änderung** nötig – auch bei reinen Spieländerungen –, weil `sw.js` daraus einen neuen Versionsschlüssel berechnet. Ohne neuen Build sehen installierte Apps die Änderung nicht.
3. Auf GitHub: *Add file → Upload files* auf der **Hauptseite** des Repositorys (nicht in einem Unterordner) und den Inhalt des Projektordners hineinziehen – **ohne** `source/node_modules/`.
   GitHub nimmt pro Upload höchstens 100 Dateien an; bei Bedarf in zwei Schritten hochladen (z. B. zuerst alles ausser `source/`, dann `source/`).
4. Commit-Nachricht eintragen, *Commit changes*.
5. Nach ca. 1 Minute ist die neue Version online. Installierte Apps zeigen beim nächsten Öffnen «Neue Version verfügbar».

## Automatisches Deployment (optional, derzeit nicht aktiv)
Auf Wunsch kann ein GitHub-Actions-Workflow den Build und die Veröffentlichung übernehmen. Dafür *Settings → Pages → Source* auf «GitHub Actions» umstellen und einen Workflow `.github/workflows/deploy.yml` hinzufügen (Schritte: `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact`, `actions/deploy-pages`). Bewusst nicht eingerichtet, damit der bisherige Upload-Ablauf unverändert bleibt.
