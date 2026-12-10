import { describe, expect, it } from 'vitest';
import {
  avisos,
  contarFolgas,
  docInicial,
  EscalaDoc,
  jornadaDiaria,
  novoFuncionario,
  sugerirFolgas,
  textoFuncionamento,
  textoHorario,
} from './escalaSemanal';

const base = (over: Partial<EscalaDoc> = {}): EscalaDoc => ({ ...docInicial(), ...over });

describe('escala semanal 5x2', () => {
  it('describes hours and opening days like the printed document', () => {
    const doc = base({ entrada: '06:00', saidaIntervalo: '11:00', voltaIntervalo: '12:00', saida: '15:24' });
    expect(textoHorario(doc)).toBe('06h–11h e 12h–15h24');
    expect(jornadaDiaria(doc).trabalho).toBe(504);
    expect(textoFuncionamento([true, true, true, true, true, true, false])).toBe('Segunda a sábado');
    expect(textoFuncionamento([true, true, true, true, true, false, false])).toBe('Segunda a sexta');
  });

  it('gives Sunday plus one fixed day off and never two people of the same role on the same day', () => {
    const dias = [true, true, true, true, true, true, false];
    const queijeiros = Array.from({ length: 4 }, (_, i) => novoFuncionario({ nome: `Q${i}`, funcao: 'Queijeiro', setor: 'Produção' }, dias));
    const motoristas = Array.from({ length: 2 }, (_, i) => novoFuncionario({ nome: `M${i}`, funcao: 'Motorista', setor: 'Transporte' }, dias));
    const doc = sugerirFolgas(base({ diasAbertos: dias, funcionarios: [...queijeiros, ...motoristas] }));
    for (const f of doc.funcionarios) {
      expect(contarFolgas(f)).toBe(2);
      expect(f.folgas[6]).toBe(true);
    }
    for (let d = 0; d < 6; d++) {
      const q = doc.funcionarios.filter((f) => f.funcao === 'Queijeiro' && f.folgas[d]).length;
      expect(q).toBeLessThanOrEqual(1);
    }
  });

  it('gives two open-day folgas when the company opens every day', () => {
    const dias = Array(7).fill(true);
    const doc = sugerirFolgas(base({ diasAbertos: dias, funcionarios: [novoFuncionario({ funcao: 'Caixa' }), novoFuncionario({ funcao: 'Caixa' }), novoFuncionario({ funcao: 'Caixa' })] }));
    for (const f of doc.funcionarios) expect(contarFolgas(f)).toBe(2);
  });

  it('flags missing folgas, long days and a role left uncovered', () => {
    const dias = [true, true, true, true, true, true, false];
    const a = novoFuncionario({ nome: 'Ana', funcao: 'Caixa', folgas: [false, false, false, false, false, false, true] });
    const doc = base({ diasAbertos: dias, saida: '18:30', funcionarios: [a] });
    const lista = avisos(doc);
    expect(lista.some((x) => x.nivel === 'erro' && x.texto.includes('Ana'))).toBe(true);
    expect(lista.some((x) => x.nivel === 'erro' && x.texto.includes('passa de 8h24'))).toBe(true);
  });

  it('is all clear for the default example', () => {
    const lista = avisos(docInicial());
    expect(lista.some((x) => x.nivel === 'erro')).toBe(false);
  });
});
