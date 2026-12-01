/* questions.js – zentral konfigurierbare Fragen, Antworten, Quellen, Zeitlimits und Flugphasen
 *
 * Felder pro Frage:
 *   id, phase (Schlüssel aus BG.config.phases), trigger (Spielereignis), timeLimit (s, optional)
 *   tower      – Funkspruch des Towers (OHNE Rufzeichen; «Hotel Bravo Tango Delta Delta» wird automatisch vorangestellt)
 *   answers    – Antwortmöglichkeiten (werden bei jedem Durchgang zufällig angeordnet), genau eine mit correct:true
 *   clearance  – Freigabe des Towers nach richtiger Antwort
 *   explanation– kurze sachliche Erklärung (Game-Over- und Übersichtsseite)
 *   category   – 'bv' (Wortlaut Bundesverfassung), 'protocol' (Inhalt institutioneller Protokolle),
 *                'quote' (Zitat politischer Vertreter), 'author' (Schlussfolgerung des Autors)
 *   source     – Quellenangabe; page = Seite im Schreiben V1.7 (PDF)
 */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});

  BG.categories = {
    bv: { label: 'Wortlaut Bundesverfassung', color: '#2f6fb3' },
    protocol: { label: 'Institutionelle Protokolle (gemäss Schreiben)', color: '#7a4fb3' },
    quote: { label: 'Zitat eines politischen Vertreters', color: '#b3782f' },
    author: { label: 'Schlussfolgerung des Autors', color: '#b33f3f' },
  };

  BG.questions = [
    {
      id: 1, phase: 'fuel', trigger: 'start',
      tower: 'Auf welchen Grundsätzen beruht das demokratische Recht der Schweiz?',
      answers: [
        { text: 'Direkte Demokratie, Föderalismus, Subsidiarität und Gewaltenteilung.', correct: true },
        { text: 'Bundesrat, Bundesverwaltung, Europäische Kommission und EU-Parlament.' },
        { text: 'Regierung, Verwaltung, Wirtschaft und Medien.' },
      ],
      clearance: 'Korrekt. Betankung frei. Steigen Sie ein und melden Sie startbereit.',
      explanation: 'Das demokratische Recht der Schweiz beruht auf der direkten Demokratie, dem Föderalismus (BV Art. 3), der Subsidiarität (BV Art. 5a und 43a) und der Gewaltenteilung (BV Art. 144, 148, 174, 188).',
      category: 'bv',
      source: { page: 7, text: 'BV Art. 3, 5a, 43a, 144, 148, 174, 188' },
    },
    {
      id: 2, phase: 'engine', trigger: 'boarded',
      tower: 'Wer übt gemäss Artikel 148 der Bundesverfassung unter Vorbehalt der Rechte von Volk und Ständen die oberste Gewalt im Bund aus?',
      answers: [
        { text: 'Der Bundesrat.' },
        { text: 'Die Bundesversammlung.', correct: true },
        { text: 'Die Bundesverwaltung.' },
      ],
      clearance: 'Korrekt. Motorstart frei.',
      explanation: 'BV Art. 148 Abs. 1: «Die Bundesversammlung übt unter Vorbehalt der Rechte von Volk und Ständen die oberste Gewalt im Bund aus.» Der Bundesrat ist gemäss Art. 174 die oberste leitende und vollziehende Behörde.',
      category: 'bv',
      source: { page: 8, text: 'BV Art. 148, 174' },
    },
    {
      id: 3, phase: 'taxi', trigger: 'engineRunning',
      tower: 'Welche drei staatlichen Gewalten trennt die Schweizer Bundesverfassung?',
      answers: [
        { text: 'Legislative, Exekutive und Judikative.', correct: true },
        { text: 'Bund, Kantone und Gemeinden.' },
        { text: 'Nationalrat, Ständerat und Bundesrat.' },
      ],
      clearance: 'Korrekt. Rollen Sie über den Rollweg zum Rollhalt Piste 30.',
      explanation: 'Die Gewaltenteilung trennt Legislative (Bundesversammlung, BV Art. 148), Exekutive (Bundesrat, Art. 174) und Judikative (Bundesgericht, Art. 188). Art. 144 verbietet die gleichzeitige Mitgliedschaft in mehreren dieser Behörden.',
      category: 'bv',
      source: { page: 8, text: 'BV Art. 144, 148, 174, 188' },
    },
    {
      id: 4, phase: 'takeoff', trigger: 'lineup',
      tower: 'Haben Schweizer Sachverständige im Rahmen der "Bilateralen III" ein formelles Mitentscheidungsrecht bei der Verabschiedung von EU-Rechtsakten?',
      answers: [
        { text: 'Ja.' },
        { text: 'Nein.', correct: true },
      ],
      clearance: 'Korrekt. Piste 30, Start frei. Wind 270 Grad, 5 Knoten.',
      explanation: 'Sachverständige des Bundes wirken über das «Decision Shaping» nur in der Entwurfsphase eines EU-Rechtsakts informell mit. Ein Mitentscheidungsrecht («Decision Making») besteht nicht. Bundesversammlung, Kantone und Gemeinden haben keine formelle Mitwirkung im EU-Gesetzgebungsprozess.',
      category: 'protocol',
      source: { page: 10, text: '"Bilaterale III", institutionelle Protokolle; BV Art. 144' },
    },
    {
      id: 5, phase: 'upwind', trigger: 'q5',
      tower: 'Welche Institution nimmt im Rahmen der "Bilateralen III" neue EU-Rechtsakte in die Abkommen auf?',
      answers: [
        { text: 'Das Schweizer Stimmvolk.' },
        { text: 'Der Schweizer Nationalrat.' },
        { text: 'Der Gemischte Ausschuss aus EU- und CH-Delegierten.', correct: true },
      ],
      clearance: 'Korrekt. Steigen Sie weiter und drehen Sie rechts in den Crosswind.',
      explanation: 'Neue EU-Rechtsakte werden durch Beschluss des Gemischten Ausschusses in die Anhänge der Abkommen aufgenommen. Er setzt sich aus Delegierten der Schweiz und der EU zusammen und wird nicht von den Schweizer Bürgern gewählt.',
      category: 'protocol',
      source: { page: 9, text: '"Bilaterale III", institutionelle Protokolle; BV Art. 184' },
    },
    {
      id: 6, phase: 'crosswind', trigger: 'q6',
      tower: 'Kann das Schweizer Parlament einen dynamisch zu übernehmenden EU-Rechtsakt im Genehmigungsverfahren inhaltlich verändern?',
      answers: [
        { text: 'Ja.' },
        { text: 'Nein.', correct: true },
      ],
      clearance: 'Korrekt. Drehen Sie rechts in den Downwind.',
      explanation: 'Das Parlament darf den zu übernehmenden EU-Rechtsakt nicht materiell anpassen, auch nicht bei der Äquivalenzmethode. Es kann ihn nur annehmen oder ablehnen. Eine Ablehnung, auch in einer Volksabstimmung, kann Ausgleichsmassnahmen der EU auslösen.',
      category: 'protocol',
      source: { page: 8, text: '"Bilaterale III", institutionelle Protokolle; BV Art. 148' },
    },
    {
      id: 7, phase: 'downwind', trigger: 'q7',
      tower: 'Stehen die "Bilateralen III" als völkerrechtliche Verträge gemäss bundesgerichtlicher Rechtsprechung über der Schweizer Bundesverfassung?',
      answers: [
        { text: 'Ja.', correct: true },
        { text: 'Nein.' },
      ],
      clearance: 'Korrekt. Reduzieren Sie und drehen Sie rechts in den Base.',
      explanation: 'Gemäss bundesgerichtlicher Rechtsprechung geht Völkerrecht im Konfliktfall dem Landesrecht vor (u. a. BGE 125 II 417, BGE 139 I 16). Für das Freizügigkeitsabkommen mit der EU gilt dies auch gegenüber später erlassenen Bundesgesetzen, die eine Verfassungsbestimmung umsetzen (BGE 142 II 35). BV Art. 5 Abs. 4 verpflichtet Bund und Kantone, das Völkerrecht zu beachten; nach BV Art. 190 sind völkerrechtliche Verträge für das Bundesgericht massgebend.',
      category: 'bv',
      source: { page: 11, text: 'BV Art. 5 Abs. 4, Art. 190; BGE 125 II 417, 139 I 16, 142 II 35' },
    },
    {
      id: 8, phase: 'base', trigger: 'q8',
      tower: 'Haben die Bundesversammlung und die kantonalen Parlamente in allen Lebensbereichen, welche die "Bilateralen III" betreffen, noch eine eigene Gesetzgebungskompetenz?',
      answers: [
        { text: 'Ja.' },
        { text: 'Nein.', correct: true },
      ],
      clearance: 'Korrekt. Drehen Sie rechts in den Endanflug Piste 30.',
      explanation: 'In den Bereichen der "Bilateralen III" werden die Regeln in der EU erlassen und über den Gemischten Ausschuss übernommen. Bundesversammlung und kantonale Parlamente können diese Rechtsakte weder gestalten noch inhaltlich ändern. Eigene Gesetze von Bund, Kantonen und Gemeinden sind nur noch innerhalb dieser Vorgaben möglich; abweichende Regelungen können Ausgleichsmassnahmen der EU auslösen.',
      category: 'protocol',
      source: { page: 7, text: '"Bilaterale III", institutionelle Protokolle; BV Art. 3, 148' },
    },
    {
      id: 9, phase: 'final', trigger: 'q9',
      tower: 'Bundesrat Ignazio Cassis erklärte an der Medienkonferenz vom 13. März 2026: «Im Klartext: Die dynamische Übernahme beschneidet in der Schweiz kein demokratisches Recht.» Ist das eine Lüge?',
      answers: [
        { text: 'Ja.', correct: true },
        { text: 'Nein.' },
      ],
      clearance: 'Korrekt. Piste 30, Landung frei.',
      explanation: 'Die dynamische Übernahme beschneidet in der Schweiz fünf demokratische Rechte: Föderalismus und Subsidiarität (BV Art. 3, 5a, 43a), Gewaltenteilung und Unvereinbarkeit (BV Art. 144), Aufgabenteilung bei auswärtigen Angelegenheiten (BV Art. 184), Vernehmlassung (BV Art. 147) und freie Willensbildung (BV Art. 34).',
      category: 'quote',
      source: { page: 1, text: 'BV Art. 3, 5a, 34, 43a, 144, 147, 184; Medienkonferenz vom 13.03.2026' },
    },
  ];

  // Quellenübersicht für die Quellenseite (Unterscheidung nach Art der Aussage)
  BG.sourceItems = {
    bv: [
      { ref: 'BV Art. 3', text: 'Die Kantone sind souverän, soweit ihre Souveränität nicht durch die Bundesverfassung beschränkt ist; sie üben alle Rechte aus, die nicht dem Bund übertragen sind.', page: 7 },
      { ref: 'BV Art. 5 Abs. 4', text: 'Bund und Kantone beachten das Völkerrecht.', page: 11 },
      { ref: 'BV Art. 5a', text: 'Bei der Zuweisung und Erfüllung staatlicher Aufgaben ist der Grundsatz der Subsidiarität zu beachten.', page: 7 },
      { ref: 'BV Art. 34', text: 'Die politischen Rechte sind gewährleistet. Die Garantie der politischen Rechte schützt die freie Willensbildung und die unverfälschte Stimmabgabe.', page: 4 },
      { ref: 'BV Art. 43a Abs. 1', text: 'Der Bund übernimmt nur die Aufgaben, welche die Kraft der Kantone übersteigen oder einer einheitlichen Regelung durch den Bund bedürfen.', page: 7 },
      { ref: 'BV Art. 144 Abs. 1', text: 'Die Mitglieder des Nationalrates, des Ständerates, des Bundesrates sowie die Richterinnen und Richter des Bundesgerichts können nicht gleichzeitig einer anderen dieser Behörden angehören.', page: 8 },
      { ref: 'BV Art. 147', text: 'Die Kantone, die politischen Parteien und die interessierten Kreise werden bei der Vorbereitung wichtiger Erlasse … zur Stellungnahme eingeladen.', page: 10 },
      { ref: 'BV Art. 148 Abs. 1', text: 'Die Bundesversammlung übt unter Vorbehalt der Rechte von Volk und Ständen die oberste Gewalt im Bund aus.', page: 8 },
      { ref: 'BV Art. 174', text: 'Der Bundesrat ist die oberste leitende und vollziehende Behörde des Bundes.', page: 8 },
      { ref: 'BV Art. 184', text: 'Der Bundesrat besorgt die auswärtigen Angelegenheiten unter Wahrung der Mitwirkungsrechte der Bundesversammlung; er vertritt die Schweiz nach aussen.', page: 9 },
      { ref: 'BV Art. 188 Abs. 1', text: 'Das Bundesgericht ist die oberste rechtsprechende Behörde des Bundes.', page: 8 },
      { ref: 'BV Art. 190', text: 'Bundesgesetze und Völkerrecht sind für das Bundesgericht und die anderen rechtsanwendenden Behörden massgebend.', page: 11 },
    ],
    protocol: [
      { ref: 'Decision Shaping (vgl. IP-MRA Art. 4)', text: 'Schweizer Sachverständige können in der Vorbereitungsphase neuer EU-Rechtsakte mitwirken; ein Mitentscheidungsrecht bei der Verabschiedung besteht nicht.', page: 10 },
      { ref: 'Gemischter Ausschuss (vgl. IP-MRA Art. 5)', text: 'Neue EU-Rechtsakte werden durch Beschluss des Gemischten Ausschusses in die Anhänge des betreffenden Abkommens aufgenommen; danach folgen die innerstaatlichen Verfahren.', page: 9 },
      { ref: 'Ausgleichsmassnahmen', text: 'Lehnt die Schweiz die Übernahme eines EU-Rechtsakts ab, kann die EU gemäss Schreiben verhältnismässige Ausgleichsmassnahmen ergreifen.', page: 10 },
    ],
    quote: [
      { ref: 'Bundesrat Ignazio Cassis, Medienkonferenz 13.03.2026', text: '«Im Klartext: Die dynamische Übernahme beschneidet in der Schweiz kein demokratisches Recht.» (zitiert gemäss Schreiben, Quelle dort: Aufzeichnung der Medienkonferenz, bei 21:10 min)', page: 1 },
    ],
    author: [
      { ref: 'Nachweis 1', text: 'Die dynamische Übernahme beschneide das demokratische Recht des Föderalismus (BV Art. 3) und der Subsidiarität (BV Art. 5a, 43a).', page: 7 },
      { ref: 'Nachweis 2', text: 'Sie beschneide die Gewaltenteilung und die Unvereinbarkeit nach BV Art. 144.', page: 8 },
      { ref: 'Nachweis 3', text: 'Sie beschneide die Aufgabenteilung nach BV Art. 184 zwischen auswärtigen Angelegenheiten und Gesetzgebungsverfahren.', page: 9 },
      { ref: 'Nachweis 4', text: 'Sie beschneide das Recht der Vernehmlassung nach BV Art. 147.', page: 10 },
      { ref: 'Nachweis 5', text: 'Sie beschneide die freie Willensbildung nach BV Art. 34.', page: 10 },
      { ref: 'Fazit des Autors', text: 'Die "Bilateralen III" führten nicht zu einer formellen, sondern zu einer materiellen Änderung der Bundesverfassung.', page: 11 },
    ],
  };
})();
