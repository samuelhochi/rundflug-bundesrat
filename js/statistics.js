/* statistics.js – persönliche Flugstatistik (LocalStorage) */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const KEY = 'bg3.stats.v1';

  const empty = () => ({
    runs: 0, landings: 0, bestTotal: null, bestAvg: null,
    correctTotal: 0, answeredTotal: 0, lastRuns: [], wrongByQuestion: {},
    bestTotal2: null, bestAvg2: null, landings2: 0,
  });

  const Stats = {
    data: Object.assign(empty(), BG.U.storage.get(KEY, {})),
    current: null,
    save() { BG.U.storage.set(KEY, this.data); },
    startRun(level) {
      this.data.runs += 1;
      this.current = { started: Date.now(), answers: [], correct: 0, level: level || 1 };
      this.save();
    },
    recordAnswer(qid, correct, seconds) {
      if (!this.current) return;
      this.current.answers.push({ qid, correct, seconds });
      this.data.answeredTotal += 1;
      if (correct) { this.current.correct += 1; this.data.correctTotal += 1; }
      else { this.data.wrongByQuestion[qid] = (this.data.wrongByQuestion[qid] || 0) + 1; }
      this.save();
    },
    totalAnswerTime() {
      if (!this.current) return 0;
      return this.current.answers.reduce((s, a) => s + a.seconds, 0);
    },
    finishRun(success, reachedPhase) {
      if (!this.current) return null;
      const total = this.totalAnswerTime();
      const n = this.current.answers.length || 1;
      const result = {
        success, reachedPhase, correct: this.current.correct, total, avg: total / n,
        date: new Date().toISOString(), newBest: false,
      };
      const lv = this.current.level || 1;
      result.level = lv;
      result.slowest = this.current.answers.reduce((m, a) => (!m || a.seconds > m.seconds ? a : m), null);
      if (success) {
        this.data.landings += 1;
        const kT = lv === 2 ? 'bestTotal2' : 'bestTotal', kA = lv === 2 ? 'bestAvg2' : 'bestAvg';
        if (lv === 2) this.data.landings2 = (this.data.landings2 || 0) + 1;
        if (this.data[kT] == null || total < this.data[kT]) { this.data[kT] = total; result.newBest = true; }
        if (this.data[kA] == null || result.avg < this.data[kA]) this.data[kA] = result.avg;
        result.best = this.data[kT];
      }
      this.data.lastRuns.unshift({ success, correct: result.correct, total: Math.round(total * 10) / 10, date: result.date, phase: reachedPhase, level: lv });
      this.data.lastRuns = this.data.lastRuns.slice(0, 10);
      this.save();
      this.current = null;
      return result;
    },
    reset() { this.data = empty(); this.save(); },
  };
  BG.stats = Stats;

  /* ---------- Fortschritt: Level 2 freischalten (je Schwierigkeitsstufe) ---------- */
  const PKEY = 'bg3.progress.v1';
  const Progress = {
    data: Object.assign({ unlocked: {} }, BG.U.storage.get(PKEY, {})),
    save() { BG.U.storage.set(PKEY, this.data); },
    difficulty() { const d = BG.settings.get('difficulty'); return BG.config.difficulties[d] ? d : 'leicht'; },
    limit(d) { return BG.config.difficulties[d || this.difficulty()].limit; },
    isUnlocked(d) { return !!this.data.unlocked[d || this.difficulty()]; },
    /** Prüft eine Landung in Level 1: jede Antwort schneller als die Grenze? Schaltet die Stufe und alle leichteren frei. */
    evaluate(answers) {
      const d = this.difficulty(), lim = this.limit(d);
      const slowest = answers.reduce((m, a) => (!m || a.seconds > m.seconds ? a : m), null);
      const ok = answers.length > 0 && answers.every((a) => a.correct && a.seconds < lim);
      const was = this.isUnlocked(d);
      if (ok) {
        const order = BG.config.difficultyOrder;
        for (let i = 0; i <= order.indexOf(d); i++) this.data.unlocked[order[i]] = true;
        this.save();
      }
      return { difficulty: d, limit: lim, qualified: ok, unlocked: ok || was, newlyUnlocked: ok && !was, slowest };
    },
    reset() { this.data = { unlocked: {} }; this.save(); },
  };
  BG.progress = Progress;
})();
