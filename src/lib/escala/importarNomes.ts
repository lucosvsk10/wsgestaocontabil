// Importa a lista de funcionários para o gerador de escala a partir de um
// relatório do relógio de ponto (PDF), de uma planilha ou de uma lista colada.
// Tudo roda no navegador: o arquivo não sai do computador da pessoa.

export interface PessoaImportada {
  nome: string;
  funcao: string;
}

const ROTULOS_NOME = ['nome', 'funcionário', 'funcionario', 'colaborador', 'empregado', 'servidor', 'trabalhador'];
const ROTULOS_FUNCAO = ['cargo', 'função', 'funcao', 'ocupação', 'ocupacao'];

// Palavras que aparecem em cabeçalhos de relatórios de ponto e nunca são nomes.
const NAO_NOME = new Set(
  [
    'relatório', 'relatorio', 'espelho', 'ponto', 'empresa', 'cnpj', 'cpf', 'pis', 'endereço', 'endereco',
    'período', 'periodo', 'total', 'totais', 'horário', 'horario', 'jornada', 'data', 'dia', 'semana',
    'entrada', 'saída', 'saida', 'intervalo', 'assinatura', 'página', 'pagina', 'departamento', 'setor',
    'matrícula', 'matricula', 'admissão', 'admissao', 'banco', 'horas', 'extras', 'faltas', 'atrasos',
    'ltda', 'eireli', 'me', 'epp', 's/a', 'sa', 'comércio', 'comercio', 'indústria', 'industria',
    'segunda', 'terça', 'terca', 'quarta', 'quinta', 'sexta', 'sábado', 'sabado', 'domingo', 'feriado',
    'emitido', 'gerado', 'impresso', 'observações', 'observacoes', 'cargo', 'função', 'funcao', 'nome',
  ].map((p) => p.toLowerCase()),
);

const PROXIMO_ROTULO = new RegExp(
  '\\s(?:' +
    [
      'CPF', 'PIS', 'PASEP', 'RG', 'CTPS', 'CNPJ', 'Matr[íi]cula', 'Admiss[ãa]o', 'Data', 'Cargo', 'Fun[çc][ãa]o',
      'Hor[áa]rio', 'Setor', 'Departamento', 'Lota[çc][ãa]o', 'Empresa', 'CBO', 'Per[íi]odo', 'Nome', 'Jornada',
    ].join('|') +
    ')\\s*[:\\-–]',
  'i',
);

const limpar = (v: string) => String(v || '').replace(/\s+/g, ' ').trim();

/** "MARIA DA SILVA" → "Maria da Silva" */
export function nomeProprio(v: string): string {
  const minusculas = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);
  return limpar(v)
    .toLowerCase()
    .split(' ')
    .map((p, i) => (i > 0 && minusculas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/** Parece nome de pessoa: 2 a 6 palavras, só letras, sem palavra de cabeçalho. */
export function pareceNome(v: string): boolean {
  const t = limpar(v);
  if (t.length < 5 || t.length > 70) return false;
  if (/[0-9@/\\:;|_=+*#$%]/.test(t)) return false;
  const palavras = t.split(' ');
  if (palavras.length < 2 || palavras.length > 6) return false;
  if (!palavras.every((p) => /^[A-Za-zÀ-ÖØ-öø-ÿ'.-]+$/.test(p))) return false;
  if (palavras.some((p) => NAO_NOME.has(p.toLowerCase()))) return false;
  // Precisa de pelo menos duas palavras "grandes" (nome e sobrenome).
  return palavras.filter((p) => p.length >= 3).length >= 2;
}

const valorDoRotulo = (linha: string, rotulos: string[]) => {
  for (const r of rotulos) {
    const m = linha.match(new RegExp(`(?:^|\\s)${r}\\s*[:\\-–]\\s*(.+)$`, 'i'));
    if (m) {
      // Corta no próximo rótulo da mesma linha ("Nome: FULANO CPF: 000...").
      return limpar(m[1].split(PROXIMO_ROTULO)[0]);
    }
  }
  return '';
};

function semRepetidos(lista: PessoaImportada[]): PessoaImportada[] {
  const vistos = new Set<string>();
  return lista.filter((p) => {
    const k = p.nome.toLowerCase();
    if (!p.nome || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/**
 * Extrai pessoas de um texto qualquer (PDF já convertido em texto ou lista colada).
 * 1) Procura rótulos ("Nome:", "Funcionário:", "Colaborador:"…) e o cargo logo depois.
 * 2) Sem rótulos, usa as linhas que parecem nome de pessoa.
 */
/** Nome numa lista colada: aceita só o primeiro nome ("Maria"). */
export function pareceNomeDeLista(v: string): boolean {
  const t = limpar(v);
  if (t.length < 2 || t.length > 70) return false;
  if (/[0-9@\\:;|_=+*#$%]/.test(t)) return false;
  const palavras = t.split(' ');
  if (palavras.length > 6) return false;
  if (!palavras.every((p) => /^[A-Za-zÀ-ÖØ-öø-ÿ'.-]+$/.test(p))) return false;
  return !(palavras.length === 1 && NAO_NOME.has(t.toLowerCase()));
}

/**
 * Lista colada pela pessoa: um nome por linha, função opcional depois de /, -, ;, ",", :, | ou tab.
 * Ex.: "Maria/empregada", "João - Caixa", "Ana Lima; Vendedora", "Pedro (repositor)", "1. Bia".
 */
export function extrairDeLista(texto: string): PessoaImportada[] {
  const linhas = String(texto || '').split(/\r?\n/).map(limpar).filter(Boolean);
  const pessoas = linhas
    .map((linha) => {
      let l = linha.replace(/^\s*\d+\s*[.)\-–:]?\s*/, '');
      let funcao = '';
      const par = l.match(/^(.*?)\s*\((.+)\)\s*$/);
      if (par) { l = par[1]; funcao = par[2]; }
      const partes = l.split(/\s*(?:[/;,|\t:–—]|\s-\s)\s*/);
      const nome = limpar(partes[0]);
      if (!funcao && partes.length > 1) funcao = limpar(partes.slice(1).join(' '));
      return { nome, funcao };
    })
    .filter((p) => pareceNomeDeLista(p.nome))
    .map((p) => ({ nome: nomeProprio(p.nome), funcao: p.funcao && p.funcao.length <= 40 ? nomeProprio(p.funcao) : '' }));
  return semRepetidos(pessoas);
}

export function extrairDeTexto(texto: string): PessoaImportada[] {
  const linhas = String(texto || '')
    .split(/\r?\n/)
    .map(limpar)
    .filter(Boolean);

  const comRotulo: PessoaImportada[] = [];
  linhas.forEach((linha) => {
    const nome = valorDoRotulo(linha, ROTULOS_NOME);
    if (nome && pareceNome(nome)) {
      comRotulo.push({ nome: nomeProprio(nome), funcao: '' });
    }
    const funcao = valorDoRotulo(linha, ROTULOS_FUNCAO);
    if (funcao && comRotulo.length && !comRotulo[comRotulo.length - 1].funcao && funcao.length <= 40) {
      comRotulo[comRotulo.length - 1].funcao = nomeProprio(funcao.replace(/[0-9].*$/, ''));
    }
  });
  if (comRotulo.length) return semRepetidos(comRotulo);

  // Lista simples: "Maria da Silva - Caixa", "João Souza; Vendedor", "Ana Lima"
  const simples = linhas
    .map((linha) => {
      const [nome, funcao = ''] = linha.replace(/^\s*\d+[.)-]?\s*/, '').split(/\s*[;,\t–-]\s+|\t/);
      return { nome: limpar(nome), funcao: limpar(funcao) };
    })
    .filter((p) => pareceNome(p.nome))
    .map((p) => ({ nome: nomeProprio(p.nome), funcao: p.funcao && p.funcao.length <= 40 ? nomeProprio(p.funcao) : '' }));
  return semRepetidos(simples);
}

/** Linhas de uma planilha (primeira aba): acha a coluna de nome e a de cargo pelo cabeçalho. */
export function extrairDeLinhas(linhas: unknown[][]): PessoaImportada[] {
  const texto = (v: unknown) => limpar(String(v ?? ''));
  const cab = linhas.findIndex((l) => l.some((c) => ROTULOS_NOME.some((r) => texto(c).toLowerCase().startsWith(r))));
  if (cab >= 0) {
    const cabecalho = linhas[cab].map((c) => texto(c).toLowerCase());
    const colNome = cabecalho.findIndex((c) => ROTULOS_NOME.some((r) => c.startsWith(r)));
    const colFuncao = cabecalho.findIndex((c) => ROTULOS_FUNCAO.some((r) => c.startsWith(r)));
    return semRepetidos(
      linhas
        .slice(cab + 1)
        .map((l) => ({ nome: texto(l[colNome]), funcao: colFuncao >= 0 ? texto(l[colFuncao]) : '' }))
        .filter((p) => pareceNome(p.nome))
        .map((p) => ({ nome: nomeProprio(p.nome), funcao: p.funcao ? nomeProprio(p.funcao) : '' })),
    );
  }
  return extrairDeTexto(linhas.map((l) => l.map(texto).filter(Boolean).join(' - ')).join('\n'));
}

async function textoDoPdf(arquivo: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')) as { default: string };
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await arquivo.arrayBuffer() }).promise;
  const paginas: string[] = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 200); n += 1) {
    const pagina = await pdf.getPage(n);
    const conteudo = await pagina.getTextContent();
    // Junta os pedaços da mesma altura numa linha, da esquerda para a direita.
    const linhas = new Map<number, { x: number; t: string }[]>();
    (conteudo.items || []).forEach((item) => {
      const pedaco = item as { str?: string; transform?: number[] };
      const t = limpar(pedaco.str || '');
      if (!t) return;
      const y = Math.round(Number(pedaco.transform?.[5] || 0));
      linhas.set(y, [...(linhas.get(y) || []), { x: Number(pedaco.transform?.[4] || 0), t }]);
    });
    paginas.push(
      [...linhas.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([, partes]) => partes.sort((a, b) => a.x - b.x).map((p) => p.t).join('  '))
        .join('\n'),
    );
  }
  return paginas.join('\n');
}

/** Lê PDF de ponto, planilha (xlsx, xls, csv) ou texto e devolve os funcionários encontrados. */
export async function importarArquivo(arquivo: File): Promise<PessoaImportada[]> {
  const nome = arquivo.name.toLowerCase();
  if (nome.endsWith('.pdf') || arquivo.type === 'application/pdf') {
    // Modelo "Relatório Espelho Ponto": usa o leitor que o sistema da WS já tem.
    try {
      const { readPointMirrorPdf } = await import('@/lib/hr/pointMirrorImport');
      const r = await readPointMirrorPdf(arquivo);
      if (r.employees.length) {
        return semRepetidos(r.employees.map((e) => ({ nome: nomeProprio(e.name), funcao: e.role ? nomeProprio(e.role) : '' })));
      }
    } catch {
      /* segue para a leitura genérica */
    }
    return extrairDeTexto(await textoDoPdf(arquivo));
  }
  if (/\.(xlsx|xls|csv|ods)$/.test(nome)) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' });
    const aba = wb.Sheets[wb.SheetNames[0]];
    return extrairDeLinhas(XLSX.utils.sheet_to_json(aba, { header: 1, blankrows: false }) as unknown[][]);
  }
  return extrairDeTexto(await arquivo.text());
}
