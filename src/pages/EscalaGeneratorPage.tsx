import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  MessageCircle,
  Minus,
  Plus,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import PublicSiteFooter from '@/components/public/PublicSiteFooter';
import { supabase } from '@/integrations/supabase/client';
import {
  buildEscala,
  DAY_LETTER,
  DAY_LONG,
  DAY_SHORT,
  defaultConfig,
  EscalaAlert,
  EscalaConfig,
  EscalaResult,
  formatDuration,
  formatMinutes,
  shiftTimes,
  summarizeAlerts,
  whatsappSummary,
} from '@/lib/escala/escala5x2';
import '../styles/public-content.css';
import '../styles/escala-generator.css';

const WS_WHATSAPP = '5582999324884';

const JORNADAS = [
  { label: '8h24 por dia', hint: '42h na semana', minutes: 504 },
  { label: '8h por dia', hint: '40h na semana', minutes: 480 },
  { label: '7h20 por dia', hint: '36h40 na semana', minutes: 440 },
  { label: '6h por dia', hint: '30h na semana', minutes: 360 },
];

const INTERVALOS = [
  { label: '1h', minutes: 60 },
  { label: '1h30', minutes: 90 },
  { label: '2h', minutes: 120 },
];

const shortDate = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

let idSeq = 10;
const newId = () => `e${idSeq++}`;

function AlertIcon({ level }: { level: EscalaAlert['level'] }) {
  if (level === 'erro') return <XCircle className="escala-alert-icon is-erro" aria-hidden />;
  if (level === 'atencao') return <AlertTriangle className="escala-alert-icon is-atencao" aria-hidden />;
  return <CheckCircle2 className="escala-alert-icon is-ok" aria-hidden />;
}

function WeekTable({ result, week, compact = false }: { result: EscalaResult; week: number; compact?: boolean }) {
  const { config, plans, coverage, weekDates } = result;
  const minStaff = Math.max(1, config.minStaff);
  return (
    <table className={`escala-table${compact ? ' is-compact' : ''}`}>
      <thead>
        <tr>
          <th className="escala-th-name">{compact ? `Semana ${week + 1}` : 'Funcionário'}</th>
          {weekDates[week].map((dt, d) => (
            <th key={d} className={!config.openDays[d] ? 'is-closed' : undefined}>
              <span>{DAY_SHORT[d]}</span>
              <small>{shortDate(dt)}</small>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {plans.map((p) => (
          <tr key={p.employee.id}>
            <th scope="row" className="escala-td-name">
              <strong>{p.employee.name || 'Sem nome'}</strong>
              <small>
                {result.twoShifts ? (p.shift === 'abertura' ? 'Abertura · ' : 'Fechamento · ') : ''}
                {formatMinutes(p.start)}–{formatMinutes(p.end)}
              </small>
            </th>
            {p.weeks[week].map((works, d) => {
              if (!config.openDays[d]) {
                return (
                  <td key={d} className="escala-cell is-closed">
                    <span>Fechado</span>
                  </td>
                );
              }
              if (works) {
                const sh = p.dayShift[week][d];
                const t = shiftTimes(p, sh, result);
                const swapped = sh !== p.shift;
                return (
                  <td key={d} className={`escala-cell is-work${swapped ? ' is-swap' : ''}`} title={swapped ? `Cobre o ${sh} neste dia` : undefined}>
                    <span>{formatMinutes(t.start)}</span>
                    <small>{formatMinutes(t.end)}</small>
                  </td>
                );
              }
              return (
                <td key={d} className="escala-cell is-off">
                  <span>Folga</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="escala-td-name">
            <strong>Na empresa</strong>
          </th>
          {coverage[week].map((c, d) => (
            <td key={d} className={`escala-cover${config.openDays[d] && c < minStaff ? ' is-low' : ''}`}>
              {config.openDays[d] ? c : '–'}
            </td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

function WeekDayList({ result, week }: { result: EscalaResult; week: number }) {
  const { config, plans, coverage, weekDates } = result;
  const minStaff = Math.max(1, config.minStaff);
  return (
    <ol className="escala-daylist">
      {weekDates[week].map((dt, d) => {
        const open = config.openDays[d];
        const working = plans.filter((p) => p.dayShift[week][d]);
        const off = plans.filter((p) => !p.dayShift[week][d]);
        return (
          <li key={d} className={open ? undefined : 'is-closed'}>
            <div className="escala-daylist-head">
              <strong>{DAY_LONG[d]}</strong>
              <small>{shortDate(dt)}</small>
              {open ? (
                <span className={coverage[week][d] < minStaff ? 'is-low' : undefined}>
                  {coverage[week][d]} na empresa
                </span>
              ) : (
                <span>Fechado</span>
              )}
            </div>
            {open && (
              <div className="escala-daylist-people">
                {working.map((p) => {
                  const t = shiftTimes(p, p.dayShift[week][d], result);
                  return (
                    <span key={p.employee.id} className="is-work">
                      {p.employee.name || 'Sem nome'} <em>{formatMinutes(t.start)}–{formatMinutes(t.end)}</em>
                    </span>
                  );
                })}
                {off.map((p) => (
                  <span key={p.employee.id} className="is-off">
                    {p.employee.name || 'Sem nome'} <em>folga</em>
                  </span>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function LeadModal({
  result,
  onClose,
}: {
  result: EscalaResult;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState(result.config.companyName);
  const [consent, setConsent] = useState(true);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const digits = phone.replace(/\D/g, '');
  const valid = name.trim().length >= 2 && digits.length >= 10 && consent;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || sending) return;
    setSending(true);
    const s = summarizeAlerts(result.alerts);
    // Salva o contato para a equipe da WS. Se falhar, o WhatsApp abaixo ainda leva tudo.
    try {
      const db = supabase as unknown as {
        from: (table: string) => { insert: (row: Record<string, unknown>) => Promise<{ error: unknown }> };
      };
      await db.from('escala_leads').insert({
        nome: name.trim().slice(0, 120),
        whatsapp: digits.slice(0, 20),
        empresa: company.trim().slice(0, 160) || null,
        funcionarios: result.plans.length,
        dias_abertos: result.config.openDays,
        horario: `${result.config.openTime}-${result.config.closeTime}`,
        jornada_minutos: result.config.dailyMinutes,
        erros: s.erro,
        atencoes: s.atencao,
        alertas: result.alerts.filter((a) => a.level !== 'ok').map((a) => a.title),
        consentimento: consent,
      });
    } catch {
      /* segue para o WhatsApp */
    }
    const text = whatsappSummary(result, { name: name.trim(), company: company.trim() });
    window.open(`https://wa.me/${WS_WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    setSending(false);
    setDone(true);
  };

  return (
    <div className="escala-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="escala-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="escala-lead-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="escala-modal-close" onClick={onClose} aria-label="Fechar">
          <X />
        </button>
        {done ? (
          <div className="escala-modal-done">
            <CheckCircle2 />
            <h2 id="escala-lead-title">Pronto! Agora é só enviar.</h2>
            <p>
              Abrimos o WhatsApp da WS com o resumo da sua escala. Envie a mensagem e um especialista responde em horário
              comercial (seg a sex, 8h às 17h).
            </p>
            <button type="button" className="escala-btn is-primary" onClick={onClose}>
              Voltar para a escala
            </button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <span className="escala-eyebrow">DIAGNÓSTICO 5x2 GRÁTIS</span>
            <h2 id="escala-lead-title">A WS revisa a sua escala</h2>
            <p>Mandamos o resumo para o nosso WhatsApp e um especialista confere com a convenção da sua categoria.</p>
            <label className="escala-field">
              <span>Seu nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </label>
            <label className="escala-field">
              <span>WhatsApp com DDD</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                autoComplete="tel"
                placeholder="(82) 99999-9999"
                required
              />
            </label>
            <label className="escala-field">
              <span>Empresa</span>
              <input value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" />
            </label>
            <label className="escala-check">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                Autorizo a WS a falar comigo pelo WhatsApp sobre esta escala.{' '}
                <Link to="/politica-de-privacidade" target="_blank">
                  Privacidade
                </Link>
              </span>
            </label>
            <button type="submit" className="escala-btn is-primary is-block" disabled={!valid || sending}>
              <MessageCircle /> {sending ? 'Abrindo…' : 'Enviar para a WS'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function EscalaGeneratorPage() {
  const [config, setConfig] = useState<EscalaConfig>(defaultConfig);
  const [result, setResult] = useState<EscalaResult | null>(null);
  const [week, setWeek] = useState(0);
  const [leadOpen, setLeadOpen] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.title = 'Gerador de escala 5x2 grátis | WS Gestão Contábil';
  }, []);

  const update = (patch: Partial<EscalaConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const count = config.employees.length;
  const setCount = (n: number) => {
    const target = Math.max(1, Math.min(30, n));
    setConfig((c) => {
      const list = [...c.employees];
      while (list.length < target) list.push({ id: newId(), name: `Funcionário ${list.length + 1}` });
      while (list.length > target) list.pop();
      return { ...c, employees: list };
    });
  };
  const toggleDay = (d: number) =>
    setConfig((c) => ({ ...c, openDays: c.openDays.map((o, i) => (i === d ? !o : o)) }));

  const jornadaPreset = JORNADAS.find((j) => j.minutes === config.dailyMinutes);
  const openCount = config.openDays.filter(Boolean).length;

  const generate = () => {
    const r = buildEscala(config);
    setResult(r);
    setWeek(0);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  // Depois da primeira geração, a escala acompanha as mudanças no formulário.
  useEffect(() => {
    if (result) setResult(buildEscala(config));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const summary = useMemo(() => (result ? summarizeAlerts(result.alerts) : null), [result]);
  const period = result
    ? `${shortDate(result.weekDates[0][0])} a ${shortDate(result.weekDates[result.weekDates.length - 1][6])}`
    : '';
  const companyTitle = config.companyName.trim() ? `Escala · ${config.companyName.trim()}` : 'Escala da sua empresa';

  return (
    <div className="public-page escala-page">
      <header className="guide-header escala-noprint">
        <Link to="/" className="guide-brand">
          <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
        </Link>
        <nav>
          <Link to="/">Início</Link>
          <Link to="/simulacoes">Simulações</Link>
          <Link to="/login">Login</Link>
        </nav>
      </header>

      <main className="escala-main escala-noprint">
        <section className="escala-hero">
          <span className="escala-eyebrow">
            <Sparkles /> FERRAMENTA GRÁTIS DA WS
          </span>
          <h1>
            Escala 5x2 pronta <em>em 1 minuto.</em>
          </h1>
          <p>Diga quantas pessoas trabalham e quando a empresa abre. A gente distribui as folgas e aponta os riscos.</p>
          <ul className="escala-rules" aria-label="Regras usadas">
            <li>
              <strong>2</strong> folgas por semana
            </li>
            <li>
              <strong>42h</strong> no máximo
            </li>
            <li>
              <strong>Domingo</strong> em rodízio
            </li>
          </ul>
        </section>

        <section className="escala-builder" aria-label="Montar escala">
          <div className="escala-card">
            <div className="escala-card-head">
              <span className="escala-step">1</span>
              <h2>Sua equipe</h2>
            </div>
            <div className="escala-stepper" role="group" aria-label="Quantidade de funcionários">
              <button type="button" onClick={() => setCount(count - 1)} aria-label="Menos um funcionário" disabled={count <= 1}>
                <Minus />
              </button>
              <div>
                <strong>{count}</strong>
                <span>{count === 1 ? 'funcionário' : 'funcionários'}</span>
              </div>
              <button type="button" onClick={() => setCount(count + 1)} aria-label="Mais um funcionário" disabled={count >= 30}>
                <Plus />
              </button>
            </div>
            <ol className="escala-names">
              {config.employees.map((emp, i) => (
                <li key={emp.id}>
                  <span className="escala-avatar" data-tone={i % 4}>
                    {/^Funcionário \d+$/.test(emp.name) || !emp.name.trim() ? i + 1 : emp.name.trim()[0].toUpperCase()}
                  </span>
                  <input
                    value={emp.name}
                    aria-label={`Nome do funcionário ${i + 1}`}
                    onChange={(e) =>
                      update({
                        employees: config.employees.map((x) => (x.id === emp.id ? { ...x, name: e.target.value } : x)),
                      })
                    }
                    onFocus={(e) => /^Funcionário \d+$/.test(emp.name) && e.target.select()}
                  />
                  {count > 1 && (
                    <button
                      type="button"
                      aria-label={`Remover ${emp.name}`}
                      onClick={() => update({ employees: config.employees.filter((x) => x.id !== emp.id) })}
                    >
                      <X />
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className="escala-card">
            <div className="escala-card-head">
              <span className="escala-step">2</span>
              <h2>Funcionamento</h2>
            </div>
            <div className="escala-times">
              <label className="escala-field">
                <span>Abre às</span>
                <input type="time" value={config.openTime} onChange={(e) => update({ openTime: e.target.value })} />
              </label>
              <label className="escala-field">
                <span>Fecha às</span>
                <input type="time" value={config.closeTime} onChange={(e) => update({ closeTime: e.target.value })} />
              </label>
            </div>
            <div className="escala-days-label">
              <span>Dias abertos</span>
              <small>{openCount} por semana</small>
            </div>
            <div className="escala-days" role="group" aria-label="Dias em que a empresa abre">
              {DAY_LETTER.map((l, d) => (
                <button
                  key={d}
                  type="button"
                  className={config.openDays[d] ? 'is-on' : undefined}
                  aria-pressed={config.openDays[d]}
                  aria-label={DAY_LONG[d]}
                  onClick={() => toggleDay(d)}
                >
                  {l}
                </button>
              ))}
            </div>

            <details className="escala-advanced">
              <summary>
                Opções avançadas <ChevronDown />
              </summary>
              <label className="escala-field">
                <span>Nome da empresa (sai no PDF)</span>
                <input
                  value={config.companyName}
                  onChange={(e) => update({ companyName: e.target.value })}
                  placeholder="Ex.: Mercadinho São José"
                />
              </label>
              <div className="escala-field">
                <span>Jornada por dia</span>
                <div className="escala-segment">
                  {JORNADAS.map((j) => (
                    <button
                      key={j.minutes}
                      type="button"
                      className={config.dailyMinutes === j.minutes ? 'is-on' : undefined}
                      onClick={() => update({ dailyMinutes: j.minutes })}
                    >
                      {j.label}
                      <small>{j.hint}</small>
                    </button>
                  ))}
                </div>
                {!jornadaPreset && <small className="escala-hint">Personalizada: {formatDuration(config.dailyMinutes)}</small>}
              </div>
              <div className="escala-advanced-grid">
                <div className="escala-field">
                  <span>Intervalo</span>
                  <div className="escala-segment is-small">
                    {INTERVALOS.map((it) => (
                      <button
                        key={it.minutes}
                        type="button"
                        className={config.breakMinutes === it.minutes ? 'is-on' : undefined}
                        onClick={() => update({ breakMinutes: it.minutes })}
                      >
                        {it.label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="escala-field">
                  <span>Mínimo de pessoas por dia</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={config.minStaff}
                    onChange={(e) => update({ minStaff: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })}
                  />
                </label>
                <label className="escala-field">
                  <span>Começa na semana de</span>
                  <input type="date" value={config.startDate} onChange={(e) => e.target.value && update({ startDate: e.target.value })} />
                </label>
                <div className="escala-field">
                  <span>Período</span>
                  <div className="escala-segment is-small">
                    {[2, 4, 6].map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={config.weeks === w ? 'is-on' : undefined}
                        onClick={() => update({ weeks: w })}
                      >
                        {w} semanas
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </details>
          </div>

          <button type="button" className="escala-btn is-primary is-generate" onClick={generate}>
            {result ? 'Atualizar escala' : 'Gerar escala'} <ArrowRight />
          </button>
        </section>

        {result && summary && (
          <section className="escala-result" ref={resultRef} aria-label="Escala gerada">
            <div className="escala-result-head">
              <div>
                <span className="escala-eyebrow">
                  <CalendarDays /> {period}
                </span>
                <h2>{companyTitle}</h2>
              </div>
              <div className="escala-actions">
                <button type="button" className="escala-btn is-ghost" onClick={() => window.print()}>
                  <Download /> Baixar PDF
                </button>
                <button type="button" className="escala-btn is-primary" onClick={() => setLeadOpen(true)}>
                  <MessageCircle /> Diagnóstico da WS
                </button>
              </div>
            </div>

            <div className="escala-stats">
              <div>
                <strong>{result.plans.length}</strong>
                <span>{result.plans.length === 1 ? 'funcionário' : 'funcionários'}</span>
              </div>
              <div>
                <strong>{formatDuration(config.dailyMinutes)}</strong>
                <span>por dia</span>
              </div>
              <div>
                <strong>{formatDuration(result.weeklyMinutes)}</strong>
                <span>por semana</span>
              </div>
              <div>
                <strong>2</strong>
                <span>folgas por semana</span>
              </div>
            </div>

            <div className="escala-diagnosis">
              <div className="escala-diagnosis-head">
                <h3>Diagnóstico 5x2</h3>
                <div className="escala-badges">
                  {summary.erro > 0 && <span className="is-erro">{summary.erro} erro{summary.erro > 1 ? 's' : ''}</span>}
                  {summary.atencao > 0 && <span className="is-atencao">{summary.atencao} atenção</span>}
                  {summary.erro === 0 && summary.atencao === 0 && <span className="is-ok">Tudo certo</span>}
                </div>
              </div>
              <ul>
                {result.alerts.map((a, i) => (
                  <li key={i} className={`is-${a.level}`}>
                    <AlertIcon level={a.level} />
                    <div>
                      <strong>{a.title}</strong>
                      {a.detail && <p>{a.detail}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="escala-weeks" role="tablist" aria-label="Semanas">
              {result.weekDates.map((dates, w) => (
                <button
                  key={w}
                  type="button"
                  role="tab"
                  aria-selected={week === w}
                  className={week === w ? 'is-on' : undefined}
                  onClick={() => setWeek(w)}
                >
                  Semana {w + 1}
                  <small>
                    {shortDate(dates[0])}–{shortDate(dates[6])}
                  </small>
                </button>
              ))}
            </div>
            <div className="escala-table-wrap">
              <WeekTable result={result} week={week} />
            </div>
            <WeekDayList result={result} week={week} />
            <p className="escala-disclaimer">
              {result.twoShifts && 'Contorno azul: nesse dia a pessoa cobre o outro turno. '}
              Escala sugerida com base nas regras gerais da CLT. Confira a convenção coletiva da sua categoria antes de aplicar.
            </p>

            <aside className="escala-cta">
              <div>
                <span className="escala-eyebrow">NÃO QUER ARRISCAR?</span>
                <h3>A WS confere a sua escala de graça.</h3>
                <p>Mande o resumo no WhatsApp e um especialista revisa com a convenção da sua categoria.</p>
              </div>
              <button type="button" className="escala-btn is-dark" onClick={() => setLeadOpen(true)}>
                Quero o diagnóstico <ArrowRight />
              </button>
            </aside>
          </section>
        )}
      </main>

      {result && (
        <div className="escala-print" aria-hidden>
          <div className="escala-print-head">
            <img src="/assets/ws-logo.png" alt="" />
            <div>
              <strong>Escala 5x2 · {config.companyName.trim() || 'Empresa'}</strong>
              <span>
                {period} · {result.plans.length} funcionário{result.plans.length > 1 ? 's' : ''} ·{' '}
                {formatDuration(config.dailyMinutes)}/dia · {formatDuration(result.weeklyMinutes)}/semana
              </span>
            </div>
          </div>
          {result.weekDates.map((_, w) => (
            <WeekTable key={w} result={result} week={w} compact />
          ))}
          <div className="escala-print-alerts">
            <strong>Diagnóstico</strong>
            {result.alerts.map((a, i) => (
              <p key={i} className={`is-${a.level}`}>
                {a.level === 'ok' ? '✓' : a.level === 'erro' ? '✕' : '!'} {a.title}
                {a.detail ? ` — ${a.detail}` : ''}
              </p>
            ))}
          </div>
          <p className="escala-print-foot">
            Gerado em wsgestaocontabil.com/escala-5x2 · Escala sugerida; confira a convenção coletiva da categoria. WS Gestão
            Contábil · (82) 99932-4884
          </p>
        </div>
      )}

      {leadOpen && result && <LeadModal result={result} onClose={() => setLeadOpen(false)} />}
      <div className="escala-noprint">
        <PublicSiteFooter />
      </div>
    </div>
  );
}
