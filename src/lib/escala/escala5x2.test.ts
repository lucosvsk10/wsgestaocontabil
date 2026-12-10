import { describe, expect, it } from 'vitest';
import { buildEscala, defaultConfig, EscalaConfig, SUNDAY, whatsappSummary } from './escala5x2';

const cfg = (over: Partial<EscalaConfig> = {}): EscalaConfig => ({
  ...defaultConfig(),
  startDate: '2026-12-14',
  ...over,
});

const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i}`, name: `P${i + 1}` }));

describe('escala 5x2', () => {
  it('gives everyone exactly 2 days off every week when the shop opens Monday to Saturday', () => {
    const r = buildEscala(cfg({ employees: people(4) }));
    for (const p of r.plans) for (const wk of p.weeks) expect(wk.filter((w) => !w).length).toBe(2);
    for (const p of r.plans) for (const wk of p.weeks) expect(wk[SUNDAY]).toBe(false);
  });

  it('keeps every open day staffed and rotates who gets Saturday off', () => {
    const r = buildEscala(cfg({ employees: people(3) }));
    for (const wk of r.coverage) for (let d = 0; d < 6; d++) expect(wk[d]).toBeGreaterThanOrEqual(1);
    const saturdayOff = r.plans.map((p) => p.weeks.filter((wk) => !wk[5]).length);
    expect(Math.max(...saturdayOff) - Math.min(...saturdayOff)).toBeLessThanOrEqual(2);
  });

  it('rotates Sundays so nobody works 3 Sundays in a row when open 7 days', () => {
    const r = buildEscala(cfg({ employees: people(5), openDays: [true, true, true, true, true, true, true] }));
    for (const p of r.plans) {
      for (const wk of p.weeks) expect(wk.filter((w) => !w).length).toBe(2);
      let streak = 0;
      for (const wk of p.weeks) {
        streak = wk[SUNDAY] ? streak + 1 : 0;
        expect(streak).toBeLessThan(3);
      }
    }
    expect(r.alerts.some((a) => a.level === 'ok' && a.title.startsWith('Rodízio de domingo'))).toBe(true);
  });

  it('flags a schedule above 42 hours and a daily load above 8h24', () => {
    const r = buildEscala(cfg({ employees: people(3), dailyMinutes: 9 * 60 }));
    expect(r.weeklyMinutes).toBe(45 * 60);
    expect(r.alerts.filter((a) => a.level === 'erro').length).toBeGreaterThanOrEqual(2);
  });

  it('accepts 5 × 8h24 = 42h with a liminar warning', () => {
    const r = buildEscala(cfg({ employees: people(3) }));
    expect(r.weeklyMinutes).toBe(42 * 60);
    expect(r.alerts.some((a) => a.level === 'atencao' && a.title.includes('liminar'))).toBe(true);
    expect(r.alerts.some((a) => a.level === 'erro')).toBe(false);
  });

  it('reports uncovered days when the team is too small for the opening days', () => {
    const r = buildEscala(cfg({ employees: people(1), openDays: [true, true, true, true, true, true, true] }));
    expect(r.alerts.some((a) => a.level === 'erro' && a.title.startsWith('Faltam pessoas'))).toBe(true);
  });

  it('splits opening and closing shifts when the shop is open longer than one shift', () => {
    const r = buildEscala(cfg({ employees: people(4), openTime: '07:00', closeTime: '21:00' }));
    expect(r.twoShifts).toBe(true);
    expect(r.plans.filter((p) => p.shift === 'fechamento').length).toBe(2);
    const closer = r.plans.find((p) => p.shift === 'fechamento')!;
    expect(closer.end).toBe(21 * 60);
  });

  it('moves a spare opener to the closing shift on the closer\'s day off', () => {
    const r = buildEscala(cfg({ employees: people(3), openTime: '08:00', closeTime: '18:00' }));
    expect(r.twoShifts).toBe(true);
    for (let w = 0; w < r.weekDates.length; w++)
      for (let d = 0; d < 6; d++) {
        const shifts = r.plans.map((p) => p.dayShift[w][d]).filter(Boolean);
        if (shifts.length >= 2) {
          expect(shifts).toContain('abertura');
          expect(shifts).toContain('fechamento');
        }
      }
  });

  it('builds a WhatsApp summary with the team size and problems', () => {
    const r = buildEscala(cfg({ employees: people(1), openDays: [true, true, true, true, true, true, true] }));
    const text = whatsappSummary(r, { name: 'Ana', company: 'Loja X' });
    expect(text).toContain('Loja X');
    expect(text).toContain('Equipe: 1 funcionário');
    expect(text).toContain('Faltam pessoas');
  });
});
