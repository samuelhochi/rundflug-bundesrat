import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Clock, Download, Flame, Plane, PlaneLanding, Target, Trash2, Upload, XCircle } from 'lucide-react';
import { useFlightData } from '../hooks';
import { BackupError, clearAll, exportBackup, getLegacyTotals, importBackup, parseBackup } from '../db/repository';
import { FAIL_LABEL, fmtSeconds, summarize } from '../stats/compute';
import type { LegacyBG } from '../bridge/legacy';
import { Card, Kpi, RowButton, Section, Segmented } from './ui';

type Tab = 'overview' | 'questions' | 'history';

export function StatsView({ BG }: { BG: LegacyBG }) {
  const { flights, answers, loading, error } = useFlightData();
  const [tab, setTab] = useState<Tab>('overview');
  const allQ = useMemo(() => BG.questions.concat(BG.questions2 || []), [BG]);
  const qids = useMemo(() => allQ.map((q) => Number(q.id)), [allQ]);
  const s = useMemo(() => summarize(flights, answers, qids), [flights, answers, qids]);
  const [legacy, setLegacy] = useState<{ runs: number; landings: number } | null>(null);
  useEffect(() => { getLegacyTotals().then(setLegacy).catch(() => undefined); }, [flights.length]);

  if (error) return <Card><p role="alert" className="tw-m-0">{error}</p></Card>;
  if (loading) return <p className="muted" aria-busy="true">Statistik wird geladen …</p>;

  return (
    <div className="tw-flex tw-flex-col tw-gap-4">
      <Segmented<Tab> label="Ansicht" value={tab} onChange={setTab}
        options={[{ value: 'overview', label: 'Übersicht' }, { value: 'questions', label: 'Funksprüche' }, { value: 'history', label: 'Verlauf' }]} />

      {tab === 'overview' && (
        <>
          {s.flights === 0 ? (
            <Card><p className="tw-m-0">Noch keine Rundflüge gespeichert. Zeit für den ersten Start!</p></Card>
          ) : (
            <>
              <div className="tw-grid tw-grid-cols-2 tw-gap-2.5">
                <Kpi icon={<Plane size={14} />} label="Rundflüge" value={String(s.flights)} />
                <Kpi icon={<PlaneLanding size={14} />} label="Landungen" value={String(s.landings)} hint={s.successRate + ' % Erfolgsquote' + (s.landingsL2 ? ' · ' + s.landingsL2 + '× Level 2' : '')} />
                <Kpi icon={<Target size={14} />} label="Trefferquote" value={s.accuracy + ' %'} hint={s.correct + ' von ' + s.answered + ' richtig'} />
                <Kpi icon={<Clock size={14} />} label="Ø Antwortzeit" value={fmtSeconds(s.avgAnswerSeconds)} hint="richtige Antworten" />
                <Kpi icon={<Award size={14} />} label="Bestzeit" value={fmtSeconds(s.bestAnswerTime)} hint={s.bestAnswerTimeL2 != null ? 'Level 2: ' + fmtSeconds(s.bestAnswerTimeL2) : 'Antwortzeit Level 1'} />
                <Kpi icon={<Flame size={14} />} label="Landeserie" value={String(s.currentStreak)} hint={'Rekord: ' + s.bestStreak} />
              </div>
              {s.trend.length >= 2 && <Trend points={s.trend.map((t) => t.answerTime)} />}
              {s.failKinds.length > 0 && (
                <Section title="Abbruchgründe">
                  <Card className="tw-p-3">
                    <Bars rows={s.failKinds.map((k) => ({ label: FAIL_LABEL[k.kind], value: k.count }))} color="var(--red)" />
                  </Card>
                </Section>
              )}
              {s.failPhases.length > 0 && (
                <Section title="Abbruch in Phase">
                  <Card className="tw-p-3">
                    <Bars rows={s.failPhases.map((p) => ({ label: p.phase, value: p.count }))} color="var(--blue)" />
                  </Card>
                </Section>
              )}
            </>
          )}
          {legacy && legacy.runs > 0 && (
            <p className="muted small tw-m-0">Aus der Vorversion übernommen: die letzten Rundflüge (insgesamt waren es {legacy.runs} Rundflüge, {legacy.landings} Landungen).</p>
          )}
        </>
      )}

      {tab === 'questions' && (
        <Section title="Trefferquote je Funkspruch">
          <ul className="tw-m-0 tw-flex tw-list-none tw-flex-col tw-gap-2 tw-p-0">
            {s.perQuestion.map((q) => {
              const meta = allQ.find((x) => Number(x.id) === q.questionId);
              const lv2 = meta?.level === 2, n = meta?.num ?? q.questionId;
              const phase = meta ? BG.config.phases[meta.phase]?.label : '';
              return (
                <li key={q.questionId}>
                  {lv2 && n === 1 && <h4 className="sub" style={{ margin: '10px 2px 8px' }}>Level 2 – Linksplatzrunde Piste 12</h4>}
                  <details className="app-card app-q">
                    <summary className="tw-flex tw-items-center tw-gap-3 tw-p-3">
                      <span className="app-qn" aria-hidden="true" style={lv2 ? { background: 'var(--red)' } : undefined}>{n}</span>
                      <span className="tw-flex tw-min-w-0 tw-flex-1 tw-flex-col tw-gap-1">
                        <b className="tw-text-[15px]">{lv2 ? 'L2 · ' : ''}Frage {n} <span className="app-muted tw-font-bold">· {phase}</span></b>
                        <span className="app-bar" aria-hidden="true"><i style={{ width: q.rate + '%', background: q.rate >= 70 ? 'var(--green)' : q.rate >= 40 ? 'var(--yellow)' : 'var(--red)' }} /></span>
                      </span>
                      <span className="tw-text-right tw-text-[13px]">
                        <b className="tw-block tw-text-[16px]">{q.attempts ? q.rate + ' %' : '–'}</b>
                        <span className="app-muted">{q.correct}/{q.attempts}</span>
                      </span>
                    </summary>
                    <div className="tw-px-3 tw-pb-3 tw-text-[14px] tw-leading-snug">
                      <p className="tw-m-0">{meta?.tower}</p>
                      <p className="tw-mb-0 tw-mt-2 app-muted">Ø Antwortzeit (richtig): {fmtSeconds(q.avgSeconds)}</p>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {tab === 'history' && (
        <Section title={'Verlauf (' + flights.length + ')'}>
          {flights.length === 0 ? <Card><p className="tw-m-0">Noch keine Rundflüge.</p></Card> : (
            <ul className="tw-m-0 tw-flex tw-list-none tw-flex-col tw-gap-2 tw-p-0">
              {flights.slice(0, 100).map((f) => (
                <li key={f.uid} className="app-card tw-flex tw-items-center tw-gap-3 tw-p-3">
                  {f.success ? <CheckCircle2 size={22} color="var(--green)" aria-hidden="true" /> : <XCircle size={22} color="var(--red)" aria-hidden="true" />}
                  <span className="tw-flex tw-min-w-0 tw-flex-1 tw-flex-col">
                    <b className="tw-text-[15px]">{f.success ? 'Gelandet' : f.failKind ? FAIL_LABEL[f.failKind] : 'Abgebrochen'}</b>
                    <span className="tw-truncate tw-text-[13px] app-muted">{(f.level ?? 1) === 2 ? 'Level 2 · ' : ''}{f.correct}/{(f.level ?? 1) === 2 ? 6 : 9} richtig · {f.reachedPhase || '–'}{f.success ? ' · ' + fmtSeconds(f.answerTime) : ''}</span>
                  </span>
                  <time className="tw-text-right tw-text-[12px] app-muted" dateTime={f.startedAt}>
                    {new Date(f.startedAt).toLocaleDateString('de-CH')}<br />{new Date(f.startedAt).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Backup BG={BG} count={flights.length} />
    </div>
  );
}

function Trend({ points }: { points: number[] }) {
  const w = 300, h = 70, pad = 6;
  const max = Math.max(...points), min = Math.min(...points);
  const span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i * (w - 2 * pad)) / (points.length - 1), pad + ((p - min) / span) * (h - 2 * pad)]);
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const last = points[points.length - 1], first = points[0];
  return (
    <Section title="Antwortzeit gelandeter Flüge (Level 1)">
      <Card className="tw-p-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="tw-block tw-h-[70px] tw-w-full" role="img"
          aria-label={`Verlauf der Antwortzeit über ${points.length} Landungen, zuletzt ${fmtSeconds(last)}`}>
          <path d={d} fill="none" stroke="var(--blue)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === xy.length - 1 ? 4 : 2.2} fill={i === xy.length - 1 ? 'var(--red)' : 'var(--blue)'} />)}
        </svg>
        <p className="tw-mb-0 tw-mt-1 tw-text-[13px] app-muted">Weiter oben = schneller. Zuletzt {fmtSeconds(last)} ({last <= first ? 'schneller' : 'langsamer'} als bei der ersten Landung im Diagramm).</p>
      </Card>
    </Section>
  );
}

function Bars({ rows, color }: { rows: { label: string; value: number }[]; color: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="tw-m-0 tw-flex tw-list-none tw-flex-col tw-gap-2 tw-p-0">
      {rows.map((r) => (
        <li key={r.label} className="tw-grid tw-grid-cols-[1fr_auto] tw-items-center tw-gap-x-3 tw-gap-y-1 tw-text-[14px]">
          <span className="tw-truncate">{r.label}</span><b>{r.value}×</b>
          <span className="app-bar tw-col-span-2" aria-hidden="true"><i style={{ width: (r.value / max) * 100 + '%', background: color }} /></span>
        </li>
      ))}
    </ul>
  );
}

function Backup({ BG, count }: { BG: LegacyBG; count: number }) {
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const toast = (m: string) => BG.ui.toast(m);

  const doExport = async () => {
    try {
      const b = await exportBackup(BG.config.version, { ...BG.settings.values });
      const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
      const name = 'rundflug-sicherung-' + new Date().toISOString().slice(0, 10) + '.json';
      const f = new File([blob], name, { type: 'application/json' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [f] }) && nav.share) {
        await nav.share({ files: [f], title: 'Sicherung Rundflug' }).catch(() => undefined);
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      toast('Sicherung erstellt (' + b.flights.length + ' Rundflüge)');
    } catch (e) { toast('Sicherung fehlgeschlagen'); console.error(e); }
  };

  const onFile = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const b = parseBackup(await f.text());
      const r = await importBackup(b);
      if (b.settings && typeof b.settings === 'object') {
        for (const [k, v] of Object.entries(b.settings)) if (k in BG.settings.values) BG.settings.set(k, v);
        BG.ui.updateSoundBtn?.();
      }
      toast(r.flights ? r.flights + ' Rundflüge wiederhergestellt' : 'Keine neuen Rundflüge in der Sicherung');
    } catch (e) {
      toast(e instanceof BackupError ? e.message : 'Die Sicherung konnte nicht gelesen werden');
    }
  };

  const doClear = async () => {
    if (!confirm) { setConfirm(true); setTimeout(() => setConfirm(false), 4000); return; }
    await clearAll();
    BG.stats.reset();
    setConfirm(false);
    toast('Statistik gelöscht');
  };

  return (
    <Section title="Datensicherung">
      <div className="tw-flex tw-flex-col tw-gap-2">
        <RowButton icon={<Download size={20} />} title="Sicherung exportieren" desc="Alle Rundflüge und Einstellungen als Datei sichern" onClick={doExport} disabled={count === 0} />
        <RowButton icon={<Upload size={20} />} title="Sicherung importieren" desc="Fehlende Rundflüge aus einer Datei ergänzen" onClick={() => file.current?.click()} />
        <RowButton icon={<Trash2 size={20} />} danger title={confirm ? 'Nochmals tippen zum Löschen' : 'Statistik löschen'} desc="Löscht alle gespeicherten Rundflüge auf diesem Gerät" onClick={doClear} />
        <input ref={file} type="file" accept="application/json,.json" className="tw-hidden" onChange={onFile} aria-hidden="true" tabIndex={-1} />
      </div>
      <p className="muted small tw-m-0">Alle Daten bleiben auf diesem Gerät. Es gibt kein Konto und keine Übertragung an einen Server.</p>
    </Section>
  );
}
