// Escala 5x2 semanal (folgas fixas), no formato do documento entregue pela WS.
// Regras desde 16/12/2026: 2 folgas remuneradas por semana, até 42h semanais,
// até 8h24 por dia em 5 dias (liminar do STF até dez/2027) e intervalo de 1h
// quando a jornada passa de 6h (CLT, art. 71).

export const DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'] as const;
export const DIAS_LONGOS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const DIAS_LETRA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] as const;
export const LIMITE_SEMANA = 42 * 60;
export const LIMITE_DIA = 8 * 60 + 24;

export interface Funcionario {
  id: string;
  nome: string;
  funcao: string;
  setor: string;
  /** folgas[d] = true quando folga; 0 = segunda ... 6 = domingo */
  folgas: boolean[];
  /** horário ou local diferente, aparece abaixo da função */
  obs: string;
}

export interface EscalaDoc {
  empresa: string;
  responsavel: string;
  diasAbertos: boolean[];
  entrada: string;
  saidaIntervalo: string;
  voltaIntervalo: string;
  saida: string;
  vigencia: string; // yyyy-mm-dd
  assinatura: string;
  funcionarios: Funcionario[];
}

export type Nivel = 'erro' | 'atencao' | 'ok';
export interface Aviso {
  nivel: Nivel;
  texto: string;
}

export const minutos = (hhmm: string): number => {
  const [h, m] = (hhmm || '').split(':').map((v) => parseInt(v, 10));
  if (Number.isNaN(h)) return 0;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
};

/** 360 → "06h", 924 → "15h24" */
export const horaCurta = (min: number): string => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}h${m ? String(m).padStart(2, '0') : ''}`;
};

/** 504 → "8h24", 480 → "8h" */
export const duracao = (min: number): string => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};

export const jornadaDiaria = (doc: Pick<EscalaDoc, 'entrada' | 'saidaIntervalo' | 'voltaIntervalo' | 'saida'>) => {
  const a = minutos(doc.entrada);
  const b = minutos(doc.saidaIntervalo);
  const c = minutos(doc.voltaIntervalo);
  const d = minutos(doc.saida);
  const temIntervalo = !!doc.saidaIntervalo && !!doc.voltaIntervalo && b > a && c >= b;
  if (!temIntervalo) return { trabalho: Math.max(0, d - a), intervalo: 0 };
  return { trabalho: Math.max(0, b - a) + Math.max(0, d - c), intervalo: c - b };
};

export const textoHorario = (doc: Pick<EscalaDoc, 'entrada' | 'saidaIntervalo' | 'voltaIntervalo' | 'saida'>) => {
  const a = minutos(doc.entrada);
  const d = minutos(doc.saida);
  const { intervalo } = jornadaDiaria(doc);
  if (!intervalo) return `${horaCurta(a)}–${horaCurta(d)}`;
  return `${horaCurta(a)}–${horaCurta(minutos(doc.saidaIntervalo))} e ${horaCurta(minutos(doc.voltaIntervalo))}–${horaCurta(d)}`;
};

/** "Segunda a sábado", "Segunda a sexta", "Seg, qua e sex"… */
export const textoFuncionamento = (dias: boolean[]): string => {
  const abertos = dias.map((o, i) => (o ? i : -1)).filter((i) => i >= 0);
  if (!abertos.length) return 'Fechado';
  if (abertos.length === 7) return 'Todos os dias';
  const seguido = abertos.every((d, i) => i === 0 || d === abertos[i - 1] + 1);
  if (seguido && abertos.length > 1) {
    return `${DIAS_LONGOS[abertos[0]]} a ${DIAS_LONGOS[abertos[abertos.length - 1]].toLowerCase()}`;
  }
  const nomes = abertos.map((d) => DIAS[d].charAt(0) + DIAS[d].slice(1).toLowerCase());
  return nomes.length === 1 ? DIAS_LONGOS[abertos[0]] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
};

export const dataBR = (iso: string): string => {
  const [y, m, d] = (iso || '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
};

let seq = 100;
export const novoId = () => `f${seq++}${Math.random().toString(36).slice(2, 6)}`;

export const novoFuncionario = (dados: Partial<Funcionario> = {}, diasAbertos?: boolean[]): Funcionario => ({
  id: novoId(),
  nome: '',
  funcao: '',
  setor: '',
  obs: '',
  folgas: diasAbertos ? diasAbertos.map((o) => !o) : [false, false, false, false, false, false, true],
  ...dados,
});

export const docInicial = (): EscalaDoc => {
  const dias = [true, true, true, true, true, true, false];
  const hoje = new Date();
  const vig = hoje < new Date(2026, 11, 16) ? '2026-12-16' : hoje.toISOString().slice(0, 10);
  const doc: EscalaDoc = {
    empresa: '',
    responsavel: '',
    diasAbertos: dias,
    entrada: '08:00',
    saidaIntervalo: '12:00',
    voltaIntervalo: '13:00',
    saida: '17:24',
    vigencia: vig,
    assinatura: 'DIRETORIA',
    funcionarios: [
      novoFuncionario({ funcao: 'Vendedor(a)' }, dias),
      novoFuncionario({ funcao: 'Vendedor(a)' }, dias),
      novoFuncionario({ funcao: 'Caixa' }, dias),
    ],
  };
  return sugerirFolgas(doc);
};

/**
 * Distribui as folgas que faltam: dia fechado já é folga de todos; a segunda
 * folga vai para o dia aberto em que menos gente da mesma função (e da empresa)
 * já está de folga, para nenhuma função ficar descoberta.
 */
export function sugerirFolgas(doc: EscalaDoc): EscalaDoc {
  const abertos = doc.diasAbertos;
  const fechados = abertos.filter((o) => !o).length;
  const precisa = Math.max(0, 2 - fechados);
  const folgaFuncao = new Map<string, number[]>();
  const folgaTotal = Array(7).fill(0);
  const chave = (f: Funcionario) => (f.funcao.trim() || f.setor.trim() || '—').toLowerCase();

  const funcionarios = doc.funcionarios.map((f, idx) => {
    const folgas = abertos.map((o) => !o);
    const k = chave(f);
    if (!folgaFuncao.has(k)) folgaFuncao.set(k, Array(7).fill(0));
    const porFuncao = folgaFuncao.get(k)!;
    for (let n = 0; n < precisa; n++) {
      let melhor = -1;
      let menor = Infinity;
      for (let i = 0; i < 7; i++) {
        const d = (i + idx) % 7; // desempate gira para espalhar
        if (!abertos[d] || folgas[d]) continue;
        // Evita folgas emendadas com o mesmo dia já escolhido e dá preferência ao dia mais vazio.
        const custo = porFuncao[d] * 1000 + folgaTotal[d] * 10;
        if (custo < menor) {
          menor = custo;
          melhor = d;
        }
      }
      if (melhor < 0) break;
      folgas[melhor] = true;
      porFuncao[melhor] += 1;
      folgaTotal[melhor] += 1;
    }
    return { ...f, folgas };
  });
  return { ...doc, funcionarios };
}

/** Grupos por setor, na ordem em que aparecem. Setor vazio fica num grupo sem título. */
export function agruparPorSetor(funcionarios: Funcionario[]) {
  const grupos: { setor: string; itens: Funcionario[] }[] = [];
  for (const f of funcionarios) {
    const s = f.setor.trim();
    let g = grupos.find((x) => x.setor.toLowerCase() === s.toLowerCase());
    if (!g) {
      g = { setor: s, itens: [] };
      grupos.push(g);
    }
    g.itens.push(f);
  }
  return grupos;
}

export const contarFolgas = (f: Funcionario) => f.folgas.filter(Boolean).length;

export function avisos(doc: EscalaDoc): Aviso[] {
  const lista: Aviso[] = [];
  const { trabalho, intervalo } = jornadaDiaria(doc);
  const nomeDe = (f: Funcionario, i: number) => f.nome.trim() || `Funcionário ${i + 1}`;

  if (!doc.funcionarios.length) return [{ nivel: 'erro', texto: 'Adicione pelo menos um funcionário.' }];
  if (!doc.diasAbertos.some(Boolean)) return [{ nivel: 'erro', texto: 'Marque os dias em que a empresa funciona.' }];

  if (trabalho > LIMITE_DIA) {
    lista.push({ nivel: 'erro', texto: `Jornada de ${duracao(trabalho)} por dia passa de 8h24. O excedente é hora extra.` });
  } else if (trabalho > 8 * 60) {
    lista.push({ nivel: 'atencao', texto: '8h24 por dia está liberado por liminar do STF até dez/2027.' });
  }
  if (trabalho > 6 * 60 && intervalo < 60) {
    lista.push({ nivel: 'erro', texto: 'Jornada acima de 6h precisa de pelo menos 1h de intervalo.' });
  }

  const poucas = doc.funcionarios.map((f, i) => ({ f, i })).filter(({ f }) => contarFolgas(f) < 2);
  if (poucas.length) {
    lista.push({
      nivel: 'erro',
      texto: `${poucas.map(({ f, i }) => nomeDe(f, i)).join(', ')} ${poucas.length > 1 ? 'estão' : 'está'} sem as 2 folgas.`,
    });
  }
  const acima = doc.funcionarios
    .map((f, i) => ({ f, i, semana: (7 - contarFolgas(f)) * trabalho }))
    .filter((x) => x.semana > LIMITE_SEMANA);
  if (acima.length && !poucas.length) {
    lista.push({ nivel: 'erro', texto: `Jornada semanal acima de 42h para ${acima.map(({ f, i }) => nomeDe(f, i)).join(', ')}.` });
  }

  // Função inteira de folga num dia aberto
  const porFuncao = new Map<string, Funcionario[]>();
  doc.funcionarios.forEach((f) => {
    const k = f.funcao.trim().toLowerCase();
    if (!k) return;
    porFuncao.set(k, [...(porFuncao.get(k) || []), f]);
  });
  const descobertas: string[] = [];
  porFuncao.forEach((lista2) => {
    // Função com uma pessoa só sempre fica sem ninguém na folga dela: não é erro de escala.
    if (lista2.length < 2) return;
    doc.diasAbertos.forEach((aberto, d) => {
      if (aberto && lista2.every((f) => f.folgas[d])) descobertas.push(`${lista2[0].funcao.trim()} na ${DIAS_LONGOS[d].toLowerCase()}`);
    });
  });
  if (descobertas.length) {
    lista.push({ nivel: 'atencao', texto: `Sem ninguém: ${descobertas.slice(0, 4).join(', ')}${descobertas.length > 4 ? '…' : ''}.` });
  }
  const vazios = doc.diasAbertos
    .map((aberto, d) => (aberto && doc.funcionarios.every((f) => f.folgas[d]) ? DIAS_LONGOS[d].toLowerCase() : null))
    .filter(Boolean);
  if (vazios.length) lista.push({ nivel: 'erro', texto: `A empresa abre e fica sem ninguém: ${vazios.join(', ')}.` });

  if (doc.diasAbertos[6]) {
    lista.push({ nivel: 'atencao', texto: 'Abre no domingo: confira a convenção da categoria (rodízio de domingo).' });
  }
  if (doc.vigencia && doc.vigencia < '2026-12-16') {
    lista.push({ nivel: 'atencao', texto: 'A regra 5x2 vale a partir de 16/12/2026.' });
  }

  if (!lista.some((a) => a.nivel !== 'ok')) {
    lista.push({ nivel: 'ok', texto: `Tudo certo: 2 folgas para todos e ${duracao(trabalho * 5)} por semana.` });
  }
  const ordem: Record<Nivel, number> = { erro: 0, atencao: 1, ok: 2 };
  return lista.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}

export function resumoWhatsapp(doc: EscalaDoc, contato: { nome: string; empresa: string }): string {
  const lista = avisos(doc).filter((a) => a.nivel !== 'ok');
  const { trabalho } = jornadaDiaria(doc);
  return [
    `Olá, WS! Sou ${contato.nome || 'empresário(a)'}${contato.empresa ? `, da ${contato.empresa}` : ''}.`,
    'Montei a escala 5x2 no site e quero o diagnóstico de vocês.',
    '',
    `Equipe: ${doc.funcionarios.length} funcionário${doc.funcionarios.length > 1 ? 's' : ''}`,
    `Funcionamento: ${textoFuncionamento(doc.diasAbertos).toLowerCase()}, ${textoHorario(doc)}`,
    `Jornada: ${duracao(trabalho)} por dia`,
    ...(lista.length ? ['', ...lista.map((a) => `• ${a.texto}`)] : ['', 'Sem alertas na conferência automática.']),
  ].join('\n');
}

/* ---------- Entrada rápida (seção da página inicial) ---------- */

export type Abertura = 'seg-sex' | 'seg-sab' | 'todos';

export const ABERTURAS: { valor: Abertura; rotulo: string; dias: boolean[] }[] = [
  { valor: 'seg-sex', rotulo: 'Seg a sex', dias: [true, true, true, true, true, false, false] },
  { valor: 'seg-sab', rotulo: 'Seg a sáb', dias: [true, true, true, true, true, true, false] },
  { valor: 'todos', rotulo: 'Todos os dias', dias: [true, true, true, true, true, true, true] },
];

export const PESSOAS_MIN = 1;
export const PESSOAS_MAX = 15;

/** Escala inicial a partir do que a pessoa escolheu na página inicial. */
export function docRapido(pessoas: number, abertura: Abertura): EscalaDoc {
  const base = docInicial();
  const n = Math.min(PESSOAS_MAX, Math.max(PESSOAS_MIN, Math.round(pessoas) || 3));
  const dias = (ABERTURAS.find((a) => a.valor === abertura) ?? ABERTURAS[1]).dias;
  const funcionarios = Array.from({ length: n }, () => novoFuncionario({}, dias));
  return sugerirFolgas({ ...base, diasAbertos: [...dias], funcionarios });
}

/** Lê ?pessoas=3&abre=seg-sab da URL; sem parâmetros válidos, devolve null. */
export function docDaUrl(search: string): EscalaDoc | null {
  const p = new URLSearchParams(search);
  const pessoas = parseInt(p.get('pessoas') || '', 10);
  const abre = p.get('abre') as Abertura | null;
  const temAbertura = !!abre && ABERTURAS.some((a) => a.valor === abre);
  if (Number.isNaN(pessoas) && !temAbertura) return null;
  return docRapido(Number.isNaN(pessoas) ? 3 : pessoas, temAbertura ? (abre as Abertura) : 'seg-sab');
}

export const linkEscala = (pessoas: number, abertura: Abertura) =>
  `/escala-5x2?pessoas=${pessoas}&abre=${abertura}`;
