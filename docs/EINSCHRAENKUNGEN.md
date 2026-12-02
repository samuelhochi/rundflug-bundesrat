# Bekannte Einschränkungen

- **Keine Benutzerkonten und keine geräteübergreifende Synchronisation** – bewusst so entschieden (kein Login, keine Kosten). Daten lassen sich per Sicherungsdatei übertragen.
- **Getrennter Speicher:** Safari und die installierte Home-Bildschirm-App haben unter iOS getrennte Daten.
- **Datenlöschung durch iOS:** Safari kann Website-Daten löschen, wenn eine Seite längere Zeit (ca. 7 Tage) nicht genutzt wurde. Die installierte App ist davon in der Regel ausgenommen. Regelmässig eine Sicherung exportieren.
- **Übernahme aus Version 2:** Die alte Statistik speicherte nur die letzten 10 Rundflüge ohne Einzelantworten. Diese werden übernommen; Trefferquoten je Frage gibt es erst ab Version 3.
- **Sprachausgabe** hängt von den auf dem Gerät installierten deutschen Stimmen ab.
- **Ton** ist bei aktiviertem Stumm-Schalter des iPhones aus (Web-Audio-Verhalten von iOS).
- **Dunkelmodus** gilt für Menüs und Seiten; Flugszene, HUD und illustriertes Hauptmenü bleiben hell.
- **Kein automatisches Deployment** über GitHub Actions (auf Wunsch weggelassen); der Build wird lokal mit `npm run build` erstellt.
- **Startbildschirme (Splash Screens)** für iOS sind nicht eigens hinterlegt; iOS zeigt die Hintergrundfarbe.
- Die automatisierten Tests laufen in Chromium (Headless) im iPhone-Format; ein Test auf einem echten iPhone ist zusätzlich nötig.
