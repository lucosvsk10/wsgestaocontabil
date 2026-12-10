// Gerador de escala 5x2 (regra válida desde 16/12/2026):
// - 2 folgas remuneradas por semana (não precisam ser seguidas), uma de preferência no domingo;
// - jornada máxima de 42h semanais (5 × 8h24 liberado por liminar do STF até dez/2027);
// - intervalo mínimo de 1h quando a jornada passa de 6h (CLT, art. 71);
// - comércio que abre aos domingos: folga em pelo menos 1 domingo a cada 3 semanas (Lei 10.101/2000).
// Tudo aqui é puro (sem React) para poder ser testado e reaproveitado no painel.

export const DAY_SHORT = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'] as const;
export const DAY_LETTER = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] as const;
export const DAY_LONG = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const SUNDAY = 6;
export const WEEKLY_LIMIT_MIN = 42 * 60;
export const DAILY_LIMIT_MIN = 8 * 60 + 24;

export type ShiftKind = 'abertura' | 'fechamento';

export interface EscalaEmployee {
  id: string;
  name: string;
}

export interface EscalaConfig {
  companyName: string;
  employees: EscalaEmployee[];
  /** índice 0 = segunda ... 6 = domingo */
  openDays: boolean[];
  openTime: string; // "08:00"
  closeTime: string; // "18:00"
  dailyMinutes: number; // jornada líquida por dia
  breakMinutes: number; // intervalo de almoço
  minStaff: number; // mínimo de pessoas por dia aberto
  weeks: number;
  startDate: string; // ISO yyyy-mm-dd (segunda-feira)
}

export interface EmployeePlan {
  employee: EscalaEmployee;
  shift: ShiftKind;
  start: number; // minutos desde 00:00
  end: number;
  /** weeks[w][d] = true quando trabalha */
  weeks: boolean[][];
  /** turno em cada dia trabalhado (pode trocar para cobrir abertura/fechamento) */
  dayShift: (ShiftKind | null)[][];
}

export const shiftTimes = (plan: EmployeePlan, shift: ShiftKind | null, r: Pick<EscalaResult, 'openMin' | 'closeMin' | 'shiftLength'>) => {
  const start = shift === 'fechamento' ? r.closeMin - r.shiftLength : r.openMin;
  return { start, end: start + r.shiftLength };
};

export type AlertLevel = 'erro' | 'atencao' | 'ok';

export interface EscalaAlert {
  level: AlertLevel;
  title: string;
  detail?: string;
}

export interface EscalaResult {
  config: EscalaConfig;
  plans: EmployeePlan[];
  /** coverage[w][d] = pessoas trabalhando */
  coverage: number[][];
  weekDates: Date[][];
  weeklyMinutes: number;
  twoShifts: boolean;
  openMin: number;
  closeMin: number;
  shiftLength: number;
  alerts: EscalaAlert[];
}

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map((v) => parseInt(v, 10));
  if (Number.isNaN(h)) return 0;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
};

export const formatMinutes = (total: number): string => {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const formatDuration = (total: number): string => {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

/** Próxima segunda-feira (ou hoje, se hoje for segunda), em ISO local. */
export const nextMonday = (from = new Date()): string => {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const dow = (d.getDay() + 6) % 7; // 0 = segunda
  if (dow !== 0) d.setDate(d.getDate() + (7 - dow));
  return toISODate(d);
};

export const toISODate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const parseISODate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map((v) => parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1);
};

const mondayOf = (iso: string): Date => {
  const d = parseISODate(iso);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d;
};

export const defaultConfig = (): EscalaConfig => ({
  companyName: '',
  employees: [
    { id: 'e1', name: 'Funcionário 1' },
    { id: 'e2', name: 'Funcionário 2' },
    { id: 'e3', name: 'Funcionário 3' },
  ],
  openDays: [true, true, true, true, true, true, false],
  openTime: '08:00',
  closeTime: '18:00',
  dailyMinutes: DAILY_LIMIT_MIN,
  breakMinutes: 60,
  minStaff: 1,
  weeks: 4,
  startDate: nextMonday(),
});

/**
 * Escolhe as folgas de cada funcionário em cada semana.
 * Dias fechados já contam como folga; as que faltam vão para os dias abertos
 * mais cheios, com rodízio semanal para ninguém ficar sempre com o mesmo dia.
 */
function assignWeek(config: EscalaConfig, week: number): boolean[][] {
  const n = config.employees.length;
  const open = config.openDays;
  const openCount = open.filter(Boolean).length;
  const closedCount = 7 - openCount;
  const extraPerEmployee = Math.max(0, 2 - closedCount);
  const work: boolean[][] = config.employees.map(() => open.map((o) => o));
  if (extraPerEmployee === 0 || n === 0) return work;

  const coverage = open.map((o) => (o ? n : 0));
  const sundayOpen = open[SUNDAY];

  // Ordem dos funcionários gira toda semana.
  const order = Array.from({ length: n }, (_, i) => (i + week) % n);

  // Domingo aberto: um terço da equipe folga no domingo a cada semana (rodízio de 3 semanas).
  if (sundayOpen) {
    for (const i of order) {
      if ((i + week) % 3 !== 0) continue;
      if (coverage[SUNDAY] - 1 < Math.min(config.minStaff, n)) continue;
      work[i][SUNDAY] = false;
      coverage[SUNDAY] -= 1;
    }
  }

  for (const i of order) {
    let need = 2 - work[i].filter((w) => !w).length;
    while (need > 0) {
      let best = -1;
      let bestScore = -Infinity;
      for (let k = 0; k < 7; k++) {
        // Ordem de desempate gira por funcionário e semana.
        const d = (k + i * 2 + week * 3) % 7;
        if (!open[d] || !work[i][d]) continue;
        let score = coverage[d] * 100;
        // Folgas emendadas (ex.: sábado + domingo) são mais fáceis para a equipe.
        const prev = (d + 6) % 7;
        const next = (d + 1) % 7;
        if (!work[i][prev] || !work[i][next]) score += 10;
        // Evita tirar a única pessoa de um dia que já está no mínimo.
        if (coverage[d] - 1 < Math.min(config.minStaff, n)) score -= 1000;
        if (score > bestScore) {
          bestScore = score;
          best = d;
        }
      }
      if (best < 0) break;
      work[i][best] = false;
      coverage[best] -= 1;
      need -= 1;
    }
  }
  return work;
}

export function buildEscala(config: EscalaConfig): EscalaResult {
  const weeks = Math.max(1, Math.min(8, config.weeks || 4));
  const openMin = toMinutes(config.openTime);
  let closeMin = toMinutes(config.closeTime);
  if (closeMin <= openMin) closeMin += 1440;
  const span = closeMin - openMin;
  const shiftLength = config.dailyMinutes + (config.dailyMinutes > 360 ? config.breakMinutes : 0);
  const twoShifts = span > shiftLength + 15 && config.employees.length > 1;

  const weekly = Array.from({ length: weeks }, (_, w) => assignWeek(config, w));

  const plans: EmployeePlan[] = config.employees.map((employee, i) => {
    const shift: ShiftKind = twoShifts && i % 2 === 1 ? 'fechamento' : 'abertura';
    const start = shift === 'abertura' ? openMin : closeMin - shiftLength;
    const weeksOf = weekly.map((wk) => wk[i]);
    return {
      employee,
      shift,
      start,
      end: start + shiftLength,
      weeks: weeksOf,
      dayShift: weeksOf.map((wk) => wk.map((works) => (works ? shift : null))),
    };
  });

  // Num dia sem ninguém de um turno, quem está sobrando no outro turno cobre.
  if (twoShifts) {
    for (let w = 0; w < weeks; w++) {
      for (let d = 0; d < 7; d++) {
        const working = plans.filter((p) => p.dayShift[w][d]);
        const openers = working.filter((p) => p.dayShift[w][d] === 'abertura');
        const closers = working.filter((p) => p.dayShift[w][d] === 'fechamento');
        if (!closers.length && openers.length >= 2) openers[openers.length - 1].dayShift[w][d] = 'fechamento';
        else if (!openers.length && closers.length >= 2) closers[closers.length - 1].dayShift[w][d] = 'abertura';
      }
    }
  }

  const coverage = weekly.map((wk) =>
    Array.from({ length: 7 }, (_, d) => wk.reduce((acc, emp) => acc + (emp[d] ? 1 : 0), 0)),
  );

  const monday = mondayOf(config.startDate);
  const weekDates = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + w * 7 + d);
      return dt;
    }),
  );

  const workDaysPerWeek = Math.min(5, config.openDays.filter(Boolean).length);
  const weeklyMinutes = workDaysPerWeek * config.dailyMinutes;

  const result: EscalaResult = {
    config: { ...config, weeks },
    plans,
    coverage,
    weekDates,
    weeklyMinutes,
    twoShifts,
    openMin,
    closeMin,
    shiftLength,
    alerts: [],
  };
  result.alerts = diagnose(result, span, shiftLength);
  return result;
}

function diagnose(r: EscalaResult, span: number, shiftLength: number): EscalaAlert[] {
  const { config, plans, coverage, weekDates } = r;
  const alerts: EscalaAlert[] = [];
  const n = plans.length;
  const openIdx = config.openDays.map((o, d) => (o ? d : -1)).filter((d) => d >= 0);

  if (n === 0) {
    alerts.push({ level: 'erro', title: 'Adicione pelo menos um funcionário.' });
    return alerts;
  }
  if (openIdx.length === 0) {
    alerts.push({ level: 'erro', title: 'Marque os dias em que a empresa abre.' });
    return alerts;
  }

  // Jornada diária
  if (config.dailyMinutes > DAILY_LIMIT_MIN) {
    alerts.push({
      level: 'erro',
      title: `Jornada de ${formatDuration(config.dailyMinutes)} por dia passa do limite`,
      detail: 'Com 5 dias de trabalho, o máximo é 8h24 por dia (42h na semana). Acima disso é hora extra.',
    });
  } else if (config.dailyMinutes > 8 * 60) {
    alerts.push({
      level: 'atencao',
      title: '8h24 por dia está liberado só por liminar',
      detail: 'O STF liberou 5 × 8h24 sem hora extra até dez/2027. Se a decisão mudar, a escala precisa ser revista.',
    });
  }

  // Jornada semanal
  if (r.weeklyMinutes > WEEKLY_LIMIT_MIN) {
    alerts.push({
      level: 'erro',
      title: `Jornada semanal de ${formatDuration(r.weeklyMinutes)} passa das 42h`,
      detail: 'Reduza a carga diária ou os dias trabalhados. O excedente vira hora extra calculada com o divisor 210.',
    });
  } else {
    alerts.push({ level: 'ok', title: `Jornada de ${formatDuration(r.weeklyMinutes)} por semana`, detail: 'Dentro do limite de 42h.' });
  }

  // Intervalo
  if (config.dailyMinutes > 360 && config.breakMinutes < 60) {
    alerts.push({
      level: 'erro',
      title: 'Intervalo menor que 1 hora',
      detail: 'Jornada acima de 6h exige no mínimo 1h de intervalo (CLT, art. 71), salvo acordo ou convenção.',
    });
  }

  // Folgas
  const lowRest = plans.filter((p) => p.weeks.some((wk) => wk.filter((w) => !w).length < 2));
  if (lowRest.length) {
    alerts.push({
      level: 'erro',
      title: `${lowRest.map((p) => p.employee.name).join(', ')} sem as 2 folgas na semana`,
      detail: 'Desde 16/12, toda semana precisa ter 2 folgas remuneradas.',
    });
  } else {
    alerts.push({ level: 'ok', title: '2 folgas por semana para todos' });
  }

  // Domingo
  if (config.openDays[SUNDAY]) {
    const noSunday: string[] = [];
    for (const p of plans) {
      let streak = 0;
      let worst = 0;
      for (const wk of p.weeks) {
        streak = wk[SUNDAY] ? streak + 1 : 0;
        worst = Math.max(worst, streak);
      }
      if (worst >= 3) noSunday.push(p.employee.name);
    }
    if (noSunday.length) {
      alerts.push({
        level: 'atencao',
        title: `${noSunday.join(', ')} sem folga no domingo`,
        detail: 'No comércio, a folga precisa cair no domingo pelo menos 1 vez a cada 3 semanas (Lei 10.101/2000). Confira a convenção.',
      });
    } else {
      alerts.push({ level: 'ok', title: 'Rodízio de domingo em dia', detail: 'Cada pessoa folga pelo menos 1 domingo a cada 3 semanas.' });
    }
    alerts.push({
      level: 'atencao',
      title: 'Abrir aos domingos depende da convenção',
      detail: 'Confira a convenção coletiva da sua categoria e a lei do município antes de usar esta escala.',
    });
  }

  // Cobertura mínima
  const minStaff = Math.max(1, config.minStaff);
  const gaps: string[] = [];
  coverage.forEach((wk, w) =>
    openIdx.forEach((d) => {
      if (wk[d] < minStaff) {
        const dt = weekDates[w][d];
        gaps.push(`${DAY_SHORT[d].toLowerCase()} ${dt.getDate()}/${dt.getMonth() + 1} (${wk[d]})`);
      }
    }),
  );
  if (gaps.length) {
    const needed = Math.ceil((openIdx.length * minStaff) / Math.min(5, openIdx.length));
    alerts.push({
      level: 'erro',
      title: `Faltam pessoas em ${gaps.length} dia${gaps.length > 1 ? 's' : ''}`,
      detail: `Dias abaixo do mínimo de ${minStaff}: ${gaps.slice(0, 6).join(', ')}${gaps.length > 6 ? '…' : ''}. Para cobrir todos os dias, a equipe precisa de pelo menos ${needed} pessoa${needed > 1 ? 's' : ''}.`,
    });
  } else {
    alerts.push({ level: 'ok', title: 'Todos os dias abertos têm gente' });
  }

  // Horário de funcionamento x turnos
  if (span > shiftLength + 15) {
    if (n === 1) {
      alerts.push({
        level: 'atencao',
        title: 'Uma pessoa não cobre o horário todo',
        detail: `A empresa fica aberta ${formatDuration(span)}, mas a jornada com intervalo é de ${formatDuration(shiftLength)}.`,
      });
    } else {
      const holes: string[] = [];
      coverage.forEach((_, w) =>
        openIdx.forEach((d) => {
          const working = plans.filter((p) => p.dayShift[w][d]);
          if (!working.length) return;
          const hasOpen = working.some((p) => p.dayShift[w][d] === 'abertura');
          const hasClose = working.some((p) => p.dayShift[w][d] === 'fechamento');
          if (!hasOpen || !hasClose) {
            const dt = weekDates[w][d];
            holes.push(`${DAY_SHORT[d].toLowerCase()} ${dt.getDate()}/${dt.getMonth() + 1} sem ${hasOpen ? 'fechamento' : 'abertura'}`);
          }
        }),
      );
      if (holes.length) {
        alerts.push({
          level: 'atencao',
          title: `Turno descoberto em ${holes.length} dia${holes.length > 1 ? 's' : ''}`,
          detail: `${holes.slice(0, 4).join(', ')}${holes.length > 4 ? '…' : ''}. Troque uma folga ou acrescente alguém nesse turno.`,
        });
      } else {
        alerts.push({ level: 'ok', title: 'Abertura e fechamento cobertos' });
      }
    }
  }

  // Erros primeiro, depois atenção, depois o que está ok.
  const rank: Record<AlertLevel, number> = { erro: 0, atencao: 1, ok: 2 };
  return alerts.sort((a, b) => rank[a.level] - rank[b.level]);
}

export const summarizeAlerts = (alerts: EscalaAlert[]) => ({
  erro: alerts.filter((a) => a.level === 'erro').length,
  atencao: alerts.filter((a) => a.level === 'atencao').length,
  ok: alerts.filter((a) => a.level === 'ok').length,
});

/** Texto curto para mandar no WhatsApp da WS. */
export function whatsappSummary(r: EscalaResult, contact: { name: string; company: string }): string {
  const s = summarizeAlerts(r.alerts);
  const days = r.config.openDays
    .map((o, d) => (o ? DAY_SHORT[d].toLowerCase() : null))
    .filter(Boolean)
    .join(', ');
  const problems = r.alerts.filter((a) => a.level !== 'ok').map((a) => `• ${a.title}`);
  return [
    `Olá, WS! Sou ${contact.name || 'empresário(a)'}${contact.company ? `, da ${contact.company}` : ''}.`,
    'Montei a escala 5x2 no site e quero o diagnóstico de vocês.',
    '',
    `Equipe: ${r.plans.length} funcionário${r.plans.length > 1 ? 's' : ''}`,
    `Funcionamento: ${days}, ${r.config.openTime} às ${r.config.closeTime}`,
    `Jornada: ${formatDuration(r.config.dailyMinutes)} por dia (${formatDuration(r.weeklyMinutes)}/semana)`,
    `Resultado: ${s.erro} erro(s), ${s.atencao} ponto(s) de atenção`,
    ...(problems.length ? ['', ...problems] : []),
  ].join('\n');
}
