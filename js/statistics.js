/* statistics.js – persönliche Flugstatistik (LocalStorage) */
(function () {
  'use strict';
  const BG = (window.BG = window.BG || {});
  const KEY = 'bg3.stats.v1';

  const empty = () => ({
    runs: 0, landings: 0, bestTotal: null, bestAvg: null,
    correctTotal: 0, answeredTotal: 0, lastRuns: [], wrongByQuestion: {},
  });

  const Stats = {
    data: Object.assign(empty(), BG.U.storage.get(KEY, {})),
    current: null,
    save() { BG.U.storage.set(KEY, this.data); },
    startRun() {
      this.data.runs += 1;
      this.current = { started: Date.now(), answers: [], correct: 0 };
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
      if (success) {
        this.data.landings += 1;
        if (this.data.bestTotal == null || total < this.data.bestTotal) { this.data.bestTotal = total; result.newBest = true; }
        if (this.data.bestAvg == null || result.avg < this.data.bestAvg) this.data.bestAvg = result.avg;
      }
      this.data.lastRuns.unshift({ success, correct: result.correct, total: Math.round(total * 10) / 10, date: result.date, phase: reachedPhase });
      this.data.lastRuns = this.data.lastRuns.slice(0, 10);
      this.save();
      this.current = null;
      return result;
    },
    reset() { this.data = empty(); this.save(); },
  };
  BG.stats = Stats;
})();
