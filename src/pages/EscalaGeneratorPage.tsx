import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Download,
  FileUp,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  UserRound,
  X,
  GripVertical,
  Layers,
  Printer,
} from 'lucide-react';
import PublicSiteFooter from '@/components/public/PublicSiteFooter';
import SiteNavbar from '@/components/public/SiteNavbar';
import { supabase } from '@/integrations/supabase/client';
import {
  ABERTURAS,
  agruparPorSetor,
  avisos as calcularAvisos,
  contarFolgas,
  dataBR,
  DIAS,
  DIAS_LONGOS,
  docDaUrl,
  docInicial,
  duracao,
  EscalaDoc,
  Funcionario,
  jornadaDiaria,
  LIMITE_SEMANA,
  minutos,
  novoFuncionario,
  PESSOAS_MAX,
  resumoWhatsapp,
  sugerirFolgas,
  textoFuncionamento,
  textoHorario,
} from '@/lib/escala/escalaSemanal';
import { extrairDeLista, importarArquivo, PessoaImportada } from '@/lib/escala/importarNomes';
import { baixarArquivo, emNavegadorDeApp, gerarPdf } from '@/lib/escala/gerarPdf';
import { WHATSAPP_AJUDA_ESCALA, WS_INSTAGRAM, whatsappCom } from '@/lib/escala/contato';
import '../styles/public-content.css';
import '../styles/escala-generator.css';

const EXEMPLOS_FUNCAO = ['Vendedor(a)', 'Caixa', 'Repositor(a)', 'Atendente', 'Estoquista'];

const PERGUNTAS = [
  {
    q: 'A escala 6x1 acabou mesmo?',
    r: 'Sim. A Emenda Constitucional 141, publicada em 16/10/2026, garantiu 2 dias de repouso remunerado por semana. A regra vale desde 16/12/2026 para os contratos de trabalho, inclusive os que já existiam.',
  },
  {
    q: 'As duas folgas precisam ser no sábado e no domingo?',
    r: 'Não. As folgas podem cair em outros dias e não precisam ser seguidas. Uma delas deve ser, de preferência, no domingo. No comércio, a folga precisa cair no domingo pelo menos uma vez a cada 3 semanas; nas demais atividades, a cada 4.',
  },
  {
    q: 'Quantas horas por dia o funcionário pode trabalhar?',
    r: 'Até 42 horas por semana desde 16/12/2026. Em 5 dias, isso dá 8h24 por dia. Uma decisão liminar do STF, de 12/11/2026, permite esses 24 minutos sem hora extra até 15/12/2027, mesmo sem acordo coletivo. A decisão é provisória, então confirme com seu contador. A partir de 16/12/2027 o limite é de 40 horas, 8 horas por dia.',
  },
  {
    q: 'Posso diminuir o salário por causa da jornada menor?',
    r: 'Não. A emenda proíbe qualquer redução de salário, nominal ou proporcional, inclusive do piso da categoria.',
  },
  {
    q: 'Minha empresa abre de segunda a sábado. Como fecho a escala?',
    r: 'Revezando as folgas: cada pessoa folga 2 dias, em dias diferentes dos colegas, para nunca faltar gente. O gerador acima distribui as folgas sozinho e mostra quantas pessoas trabalham em cada dia.',
  },
  {
    q: 'O gerador é grátis mesmo?',
    r: 'Sim, é grátis e sem cadastro. Você coloca a equipe, os dias e o horário, ajusta as folgas e baixa o PDF pronto para imprimir e assinar.',
  },
];

const DOC_WIDTH = 1123; // A4 deitado a 96 dpi

const ETAPAS = ['Equipe', 'Dias', 'Horário', 'Nomes', 'Pronto'] as const;

const HORARIOS = [
  { rotulo: '08h às 17h24', entrada: '08:00', saidaIntervalo: '12:00', voltaIntervalo: '13:00', saida: '17:24' },
  { rotulo: '07h às 16h24', entrada: '07:00', saidaIntervalo: '11:00', voltaIntervalo: '12:00', saida: '16:24' },
  { rotulo: '06h às 15h24', entrada: '06:00', saidaIntervalo: '11:00', voltaIntervalo: '12:00', saida: '15:24' },
];

const ROTULO_ABERTURA: Record<string, string> = {
  'seg-sex': 'Segunda a sexta',
  'seg-sab': 'Segunda a sábado',
  todos: 'Todos os dias',
};

const iniciais = (nome: string, i: number) => {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return String(i + 1);
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

const primeiroNome = (nome: string, i: number) => nome.trim().split(/\s+/)[0] || `Pessoa ${i + 1}`;

/* ---------- Barra do dia (desenho do horário) ---------- */

function LinhaDoDia({ entrada, saidaIntervalo, voltaIntervalo, saida }: { entrada: string; saidaIntervalo: string; voltaIntervalo: string; saida: string }) {
  const ini = 5 * 60;
  const fim = 20 * 60;
  const pos = (hhmm: string) => `${Math.min(100, Math.max(0, ((minutos(hhmm) - ini) / (fim - ini)) * 100))}%`;
  const largura = (a: string, b: string) => `${Math.max(0, ((minutos(b) - minutos(a)) / (fim - ini)) * 100)}%`;
  return (
    <span className="ez-linha" aria-hidden>
      <i style={{ left: pos(entrada), width: largura(entrada, saidaIntervalo) }} />
      <i style={{ left: pos(voltaIntervalo), width: largura(voltaIntervalo, saida) }} />
      <small style={{ left: '0%' }}>5h</small>
      <small style={{ left: '46.6%' }}>12h</small>
      <small style={{ left: '100%' }}>20h</small>
    </span>
  );
}

/* ---------- Documento (o que vai para o PDF) ---------- */

function Documento({
  doc,
  onToggle,
  onField,
  onFuncionario,
}: {
  doc: EscalaDoc;
  onToggle: (id: string, dia: number) => void;
  onField: (patch: Partial<EscalaDoc>) => void;
  onFuncionario: (id: string, patch: Partial<Funcionario>) => void;
}) {
  const grupos = agruparPorSetor(doc.funcionarios);
  const fechados = doc.diasAbertos.map((o, d) => (o ? -1 : d)).filter((d) => d >= 0);
  const nota =
    fechados.length === 1
      ? `${DIAS_LONGOS[fechados[0]]} é folga de todos.`
      : fechados.length >= 2
        ? `${fechados.map((d) => DIAS_LONGOS[d]).join(' e ')} são folga de todos.`
        : '';

  return (
    <article className="ezdoc" aria-label="Documento da escala">
      <div className="ezdoc-marca">
        <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
        <strong>{WS_INSTAGRAM}</strong>
      </div>

      <header className="ezdoc-head">
        <div className="ezdoc-titulo">
          <span className="ezdoc-kicker">ESCALA DE TRABALHO</span>
          <input
            className="ezdoc-empresa"
            value={doc.empresa}
            placeholder="NOME DA EMPRESA"
            aria-label="Nome da empresa"
            onChange={(e) => onField({ empresa: e.target.value })}
          />
        </div>
        <dl className="ezdoc-info">
          <div>
            <dt>Funciona</dt>
            <dd>{textoFuncionamento(doc.diasAbertos)}</dd>
          </div>
          <div>
            <dt>Horário</dt>
            <dd>{textoHorario(doc)}</dd>
          </div>
          <div>
            <dt>Vale a partir de</dt>
            <dd>{dataBR(doc.vigencia) || '—'}</dd>
          </div>
        </dl>
      </header>

      <table className="ezdoc-table">
        <thead>
          <tr>
            <th className="ezdoc-col-nome">FUNCIONÁRIO</th>
            <th className="ezdoc-col-funcao">FUNÇÃO</th>
            {DIAS.map((d) => (
              <th key={d}>{d}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grupos.map((g) => (
            <GrupoLinhas key={g.setor || '_'} setor={g.setor || (grupos.some((x) => x.setor) ? 'Outros' : '')} itens={g.itens} todos={doc.funcionarios} onToggle={onToggle} onFuncionario={onFuncionario} />
          ))}
        </tbody>
      </table>

      {nota && <p className="ezdoc-nota">* {nota}</p>}

      <footer className="ezdoc-rodape">
        <div className="ezdoc-assinaturas">
          <div>
            <i />
            <span>Data</span>
          </div>
          <div>
            <i />
            <input value={doc.assinatura} aria-label="Quem assina" onChange={(e) => onField({ assinatura: e.target.value })} placeholder="ASSINATURA" />
          </div>
        </div>
        <div className="ezdoc-qr">
          <img src="/assets/qr-escala-5x2.png" alt="QR code para criar uma escala" />
          <span>
            <strong>Crie uma escala como esta, grátis</strong>
            Aponte a câmera do celular
          </span>
        </div>
      </footer>
    </article>
  );
}

function GrupoLinhas({
  setor,
  itens,
  todos,
  onToggle,
  onFuncionario,
}: {
  setor: string;
  itens: Funcionario[];
  todos: Funcionario[];
  onToggle: (id: string, dia: number) => void;
  onFuncionario: (id: string, patch: Partial<Funcionario>) => void;
}) {
  return (
    <>
      {setor && (
        <tr className="ezdoc-setor">
          <td colSpan={9}>{setor.toUpperCase()}</td>
        </tr>
      )}
      {itens.map((f) => (
        <tr key={f.id}>
          <td className="ezdoc-col-nome">
            <input value={f.nome} placeholder={`Pessoa ${todos.indexOf(f) + 1}`} aria-label="Nome do funcionário" onChange={(e) => onFuncionario(f.id, { nome: e.target.value })} />
          </td>
          <td className="ezdoc-col-funcao">
            <input value={f.funcao} placeholder="Função" aria-label="Função" onChange={(e) => onFuncionario(f.id, { funcao: e.target.value })} />
          </td>
          {f.folgas.map((folga, d) => (
            <td key={d} className={folga ? 'ezdoc-folga' : 'ezdoc-trab'}>
              <button type="button" onClick={() => onToggle(f.id, d)} aria-label={`${f.nome || 'Funcionário'}: ${DIAS_LONGOS[d]} ${folga ? 'folga' : 'trabalha'}`}>
                {folga ? 'Folga' : 'Trabalha'}
              </button>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/* ---------- Importar equipe ---------- */

function Importador({ onAplicar }: { onAplicar: (pessoas: PessoaImportada[]) => void }) {
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [achados, setAchados] = useState<(PessoaImportada & { ok: boolean })[] | null>(null);
  const [colar, setColar] = useState(false);
  const [texto, setTexto] = useState('');
  const [arrastando, setArrastando] = useState(false);

  const receber = (lista: PessoaImportada[]) => {
    if (!lista.length) {
      setErro('Não achamos nomes aqui. Tente colar a lista de nomes, um por linha.');
      setAchados(null);
      return;
    }
    setErro('');
    setColar(false);
    setAchados(lista.map((p) => ({ ...p, ok: true })));
  };

  const lerArquivo = async (arquivo?: File | null) => {
    if (!arquivo) return;
    setLendo(true);
    setErro('');
    try {
      receber(await importarArquivo(arquivo));
    } catch {
      setErro('Não conseguimos ler esse arquivo. Tente um PDF, uma planilha ou cole os nomes.');
    } finally {
      setLendo(false);
    }
  };

  const escolhidos = (achados || []).filter((p) => p.ok);

  if (achados) {
    return (
      <div className="ez-achados">
        <p className="ez-achados-titulo">
          Encontramos <strong>{achados.length}</strong> {achados.length === 1 ? 'pessoa' : 'pessoas'}. Desmarque quem não entra na escala.
        </p>
        <ul>
          {achados.map((p, i) => (
            <li key={`${p.nome}-${i}`}>
              <label className={p.ok ? 'is-on' : undefined}>
                <input
                  type="checkbox"
                  checked={p.ok}
                  onChange={(e) => setAchados((l) => (l || []).map((x, j) => (j === i ? { ...x, ok: e.target.checked } : x)))}
                />
                <span className="ez-check-box" aria-hidden>
                  <Check />
                </span>
                <span>{p.nome}</span>
                {p.funcao && <small>{p.funcao}</small>}
              </label>
            </li>
          ))}
        </ul>
        <div className="ez-achados-acoes">
          <button type="button" className="ez-btn is-ouro" disabled={!escolhidos.length} onClick={() => { onAplicar(escolhidos); setAchados(null); }}>
            Usar {escolhidos.length} {escolhidos.length === 1 ? 'nome' : 'nomes'}
          </button>
          <button type="button" className="ez-btn is-linha" onClick={() => setAchados(null)}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ez-atalhos">
      <label
        className={`ez-atalho${arrastando ? ' is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => { e.preventDefault(); setArrastando(false); lerArquivo(e.dataTransfer.files?.[0]); }}
      >
        <input type="file" accept=".pdf,.xlsx,.xls,.csv,.txt,application/pdf" onChange={(e) => { lerArquivo(e.target.files?.[0]); e.target.value = ''; }} />
        <FileUp aria-hidden />
        <span>
          <strong>{lendo ? 'Lendo o arquivo…' : 'Puxar do relógio de ponto'}</strong>
          <small>PDF do espelho de ponto ou planilha</small>
        </span>
      </label>
      <button type="button" className={`ez-atalho${colar ? ' is-on' : ''}`} onClick={() => setColar((c) => !c)}>
        <ClipboardList aria-hidden />
        <span>
          <strong>Colar uma lista</strong>
          <small>Do WhatsApp, do Excel, de onde for</small>
        </span>
      </button>
      {colar && (
        <div className="ez-colar">
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} placeholder={'Um nome por linha. A função pode vir depois de / ou -\nMaria / Caixa\nJoão Pedro - Vendedor\nAna'} autoFocus />
          <button type="button" className="ez-btn is-ouro" onClick={() => receber(extrairDeLista(texto))} disabled={!texto.trim()}>
            Ler nomes
          </button>
        </div>
      )}
      {erro && <p className="ez-erro">{erro}</p>}
    </div>
  );
}

/* ---------- Pedido de revisão ---------- */

function LeadModal({ doc, onClose }: { doc: EscalaDoc; onClose: () => void }) {
  const [nome, setNome] = useState('');
  const [fone, setFone] = useState('');
  const [empresa, setEmpresa] = useState(doc.empresa);
  const [consent, setConsent] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);
  const digitos = fone.replace(/\D/g, '');
  const valido = nome.trim().length >= 2 && digitos.length >= 10 && consent;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valido || enviando) return;
    setEnviando(true);
    const lista = calcularAvisos(doc);
    try {
      const db = supabase as unknown as {
        from: (t: string) => { insert: (row: Record<string, unknown>) => Promise<{ error: unknown }> };
      };
      await db.from('escala_leads').insert({
        nome: nome.trim().slice(0, 120),
        whatsapp: digitos.slice(0, 20),
        empresa: empresa.trim().slice(0, 160) || null,
        funcionarios: Math.min(30, Math.max(1, doc.funcionarios.length)),
        dias_abertos: doc.diasAbertos,
        horario: `${doc.entrada}-${doc.saida}`,
        jornada_minutos: jornadaDiaria(doc).trabalho,
        erros: lista.filter((a) => a.nivel === 'erro').length,
        atencoes: lista.filter((a) => a.nivel === 'atencao').length,
        alertas: lista.filter((a) => a.nivel !== 'ok').map((a) => a.texto.slice(0, 200)),
        consentimento: consent,
      });
    } catch {
      /* o WhatsApp abaixo leva o resumo de qualquer forma */
    }
    window.open(whatsappCom(resumoWhatsapp(doc, { nome: nome.trim(), empresa: empresa.trim() })), '_blank', 'noopener');
    setEnviando(false);
    setPronto(true);
  };

  return (
    <div className="ez-modal-fundo" role="presentation" onClick={onClose}>
      <div className="ez-modal" role="dialog" aria-modal="true" aria-labelledby="ez-lead-titulo" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ez-modal-fechar" onClick={onClose} aria-label="Fechar">
          <X />
        </button>
        {pronto ? (
          <div className="ez-modal-ok">
            <Check />
            <h2 id="ez-lead-titulo">Pronto! Agora é só enviar.</h2>
            <p>Abrimos o WhatsApp da WS com o resumo da sua escala. Envie a mensagem e um especialista responde de segunda a sexta, das 8h às 17h.</p>
            <button type="button" className="ez-btn is-ouro" onClick={onClose}>
              Voltar para a escala
            </button>
          </div>
        ) : (
          <form onSubmit={enviar}>
            <span className="ez-sobre">REVISÃO GRÁTIS</span>
            <h2 id="ez-lead-titulo">Um contador da WS confere a sua escala</h2>
            <p>Mandamos o resumo para o WhatsApp da WS e um especialista revisa com a convenção da sua categoria.</p>
            <label className="ez-campo">
              <span>Seu nome</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" required />
            </label>
            <label className="ez-campo">
              <span>WhatsApp com DDD</span>
              <input value={fone} onChange={(e) => setFone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="(82) 99999-9999" required />
            </label>
            <label className="ez-campo">
              <span>Empresa</span>
              <input value={empresa} onChange={(e) => setEmpresa(e.target.value)} autoComplete="organization" />
            </label>
            <label className="ez-aceite">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                Autorizo a WS a falar comigo pelo WhatsApp sobre esta escala.{' '}
                <Link to="/politica-de-privacidade" target="_blank">
                  Privacidade
                </Link>
              </span>
            </label>
            <button type="submit" className="ez-btn is-ouro is-cheio" disabled={!valido || enviando}>
              <MessageCircle /> {enviando ? 'Abrindo…' : 'Enviar para a WS'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

/* ---------- Página ---------- */

export default function EscalaGeneratorPage() {
  const [doc, setDoc] = useState<EscalaDoc>(() => (typeof window !== 'undefined' && docDaUrl(window.location.search)) || docInicial());
  const [etapa, setEtapa] = useState(0);
  const [direcao, setDirecao] = useState<'frente' | 'tras'>('frente');
  const [horarioLivre, setHorarioLivre] = useState(false);
  const [verPapel, setVerPapel] = useState(false);
  const [porSetor, setPorSetor] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [imagemApp, setImagemApp] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const listaRef = useRef<HTMLOListElement>(null);
  const [leadAberto, setLeadAberto] = useState(false);
  const [escala, setEscala] = useState(1);
  const [altura, setAltura] = useState(794);
  const palcoRef = useRef<HTMLDivElement>(null);
  const papelRef = useRef<HTMLDivElement>(null);
  const topoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.title = 'Gerador de escala 5x2 grátis | WS Gestão Contábil';
    // Deixa os botões de navegação grudarem no rodapé da tela (overflow hidden global impede o sticky).
    document.documentElement.classList.add('ez-html');
    return () => document.documentElement.classList.remove('ez-html');
  }, []);

  // O documento tem largura fixa de A4 deitado; na tela ele encolhe para caber.
  useLayoutEffect(() => {
    const palco = palcoRef.current;
    const papel = papelRef.current;
    if (!palco || !papel) return;
    const ajustar = () => {
      setEscala(Math.min(1, palco.clientWidth / DOC_WIDTH));
      setAltura(papel.offsetHeight);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(palco);
    ro.observe(papel);
    return () => ro.disconnect();
  }, [etapa, verPapel]);

  // No PDF o documento precisa caber numa folha A4 deitada: encolhe se a equipe for grande.
  useEffect(() => {
    const antes = () => {
      const papel = papelRef.current;
      if (!papel) return;
      const folha = papel.firstElementChild as HTMLElement | null;
      papel.style.zoom = '';
      if (folha) folha.style.width = '';
      const h = papel.scrollHeight;
      if (h > 790) {
        const z = 790 / h;
        papel.style.zoom = String(z);
        if (folha) folha.style.width = `${DOC_WIDTH / z}px`;
      }
    };
    const depois = () => {
      const papel = papelRef.current;
      if (!papel) return;
      papel.style.zoom = '';
      const folha = papel.firstElementChild as HTMLElement | null;
      if (folha) folha.style.width = '';
    };
    window.addEventListener('beforeprint', antes);
    window.addEventListener('afterprint', depois);
    return () => {
      window.removeEventListener('beforeprint', antes);
      window.removeEventListener('afterprint', depois);
    };
  }, []);

  const lista = useMemo(() => calcularAvisos(doc), [doc]);
  const { trabalho } = jornadaDiaria(doc);
  const n = doc.funcionarios.length;
  const aberturaAtual = ABERTURAS.find((a) => a.dias.every((v, i) => v === doc.diasAbertos[i]))?.valor;
  const presetAtivo = HORARIOS.findIndex(
    (h) => h.entrada === doc.entrada && h.saida === doc.saida && h.saidaIntervalo === doc.saidaIntervalo && h.voltaIntervalo === doc.voltaIntervalo,
  );
  const passou42 = trabalho * 5 > LIMITE_SEMANA;
  const erros = lista.filter((a) => a.nivel === 'erro');
  const cobertura = DIAS.map((_, d) => (doc.diasAbertos[d] ? doc.funcionarios.filter((f) => !f.folgas[d]).length : null));
  const faltaFolga = doc.funcionarios.filter((f) => contarFolgas(f) < 2);
  const diaVazio = cobertura.findIndex((c) => c === 0);

  const mudar = (patch: Partial<EscalaDoc>) => setDoc((d) => ({ ...d, ...patch }));
  const mudarFunc = (id: string, patch: Partial<Funcionario>) =>
    setDoc((d) => ({ ...d, funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
  const alternar = (id: string, dia: number) =>
    setDoc((d) => ({ ...d, funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, folgas: f.folgas.map((x, i) => (i === dia ? !x : x)) } : f)) }));
  const definirPessoas = (qtd: number) =>
    setDoc((d) => {
      const alvo = Math.min(PESSOAS_MAX, Math.max(1, qtd));
      const atuais = d.funcionarios.slice(0, alvo);
      while (atuais.length < alvo) atuais.push(novoFuncionario({}, d.diasAbertos));
      return sugerirFolgas({ ...d, funcionarios: atuais });
    });
  const definirDias = (dias: boolean[]) => setDoc((d) => sugerirFolgas({ ...d, diasAbertos: [...dias] }));
  const alternarDia = (dia: number) => definirDias(doc.diasAbertos.map((o, i) => (i === dia ? !o : o)));
  const aplicarImportados = (pessoas: PessoaImportada[]) =>
    setDoc((d) => sugerirFolgas({ ...d, funcionarios: pessoas.slice(0, 30).map((p) => novoFuncionario({ nome: p.nome, funcao: p.funcao }, d.diasAbertos)) }));

  // PDF gerado no próprio navegador (funciona no celular). No navegador do Instagram o download é
  // bloqueado: mostramos a imagem da escala para salvar e explicamos como abrir no navegador.
  const baixarPdf = async () => {
    const el = papelRef.current?.querySelector<HTMLElement>('.ezdoc');
    if (!el) return;
    setGerandoPdf(true);
    try {
      const { blob, imagem } = await gerarPdf(el);
      const base = (doc.empresa || 'empresa').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (emNavegadorDeApp()) setImagemApp(imagem);
      else baixarArquivo(blob, `escala-5x2-${base || 'empresa'}.pdf`);
    } catch {
      window.print();
    } finally {
      setGerandoPdf(false);
    }
  };

  const mover = (de: number, para: number) =>
    setDoc((d) => {
      if (para < 0 || para >= d.funcionarios.length || de === para) return d;
      const lista = [...d.funcionarios];
      const [item] = lista.splice(de, 1);
      lista.splice(para, 0, item);
      return { ...d, funcionarios: lista };
    });
  // Arrastar pela alça (mouse ou dedo): troca de lugar quando passa do meio da linha vizinha.
  const comecarArrastar = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    e.preventDefault();
    setArrastando(id);
    const aoMover = (ev: PointerEvent) => {
      const itens = [...(listaRef.current?.children || [])] as HTMLElement[];
      setDoc((d) => {
        const de = d.funcionarios.findIndex((f) => f.id === id);
        let para = de;
        itens.forEach((el, k) => {
          const r = el.getBoundingClientRect();
          if (ev.clientY > r.top + r.height / 2) para = k;
        });
        if (ev.clientY < (itens[0]?.getBoundingClientRect().top ?? 0) + 4) para = 0;
        if (para === de || para < 0) return d;
        const lista = [...d.funcionarios];
        const [item] = lista.splice(de, 1);
        lista.splice(para, 0, item);
        return { ...d, funcionarios: lista };
      });
    };
    const soltar = () => {
      setArrastando(null);
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
    window.addEventListener('pointermove', aoMover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  };

  const irPara = (alvo: number) => {
    setDirecao(alvo >= etapa ? 'frente' : 'tras');
    setEtapa(alvo);
    const el = topoRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Enter avança (menos dentro de áreas de texto longas).
  const aoTeclar = (e: React.KeyboardEvent) => {
    const alvo = e.target as HTMLElement;
    if (e.key !== 'Enter' || alvo.tagName === 'TEXTAREA' || etapa >= 4) return;
    if (alvo.dataset.nome !== undefined) {
      const proximo = document.querySelector<HTMLInputElement>(`[data-nome="${Number(alvo.dataset.nome) + 1}"]`);
      e.preventDefault();
      if (proximo) proximo.focus();
      else irPara(4);
      return;
    }
    if (alvo.tagName === 'INPUT') {
      e.preventDefault();
      irPara(etapa + 1);
    }
  };

  const mensagem = erros.length
    ? faltaFolga.length
      ? `${primeiroNome(faltaFolga[0].nome, doc.funcionarios.indexOf(faltaFolga[0]))} está com menos de 2 folgas. Toque num dia para marcar a folga.`
      : diaVazio >= 0
        ? `Na ${DIAS_LONGOS[diaVazio].toLowerCase()} ninguém trabalha. Troque a folga de alguém desse dia.`
        : erros[0].texto
    : 'Tudo certo: cada pessoa tem 2 folgas e nenhum dia fica sem gente.';

  return (
    <div className="home-preview ez-page">
      <div className="ez-noprint">
        <SiteNavbar ativo="escala" autoOcultar />
      </div>

      <main className="ez-main" onKeyDown={aoTeclar}>
        <div className="ez-tela">
        <div className="ez-topo ez-noprint" ref={topoRef}>
          <h1 className="ez-sobre">Gerador de escala 5x2 grátis · sem cadastro</h1>
          <ol className="ez-trilha" aria-label="Etapas">
            {ETAPAS.map((t, i) => (
              <li key={t} className={`${i === etapa ? 'is-atual' : ''}${i < etapa ? ' is-feito' : ''}`}>
                <button type="button" onClick={() => i < etapa && irPara(i)} disabled={i > etapa} aria-current={i === etapa ? 'step' : undefined}>
                  <span>{i < etapa ? <Check aria-hidden /> : i + 1}</span>
                  {t}
                </button>
              </li>
            ))}
          </ol>
          <div className="ez-progresso" aria-hidden>
            <i style={{ width: `${(etapa / (ETAPAS.length - 1)) * 100}%` }} />
          </div>
        </div>

        <section className={`ez-palco-etapa ez-noprint is-${direcao}`} key={etapa} aria-live="polite">
          {etapa === 0 && (
            <div className="ez-pergunta">
              <h2>
                Quantas pessoas <em>trabalham</em> na sua empresa?
              </h2>
              <p className="ez-ajuda-texto">Conte todo mundo que vai entrar na escala. Dá para mudar depois.</p>
              <div className="ez-contador-grande">
                <button type="button" aria-label="Menos uma pessoa" onClick={() => definirPessoas(n - 1)} disabled={n <= 1}>
                  <Minus />
                </button>
                <output key={n} aria-live="polite">{n}</output>
                <button type="button" aria-label="Mais uma pessoa" onClick={() => definirPessoas(n + 1)} disabled={n >= PESSOAS_MAX}>
                  <Plus />
                </button>
              </div>
              <div className="ez-bonecos" aria-hidden>
                {doc.funcionarios.map((f, i) => (
                  <span key={f.id} style={{ animationDelay: `${i * 30}ms` }}>
                    <UserRound />
                  </span>
                ))}
              </div>
              <div className="ez-rapidos">
                {[2, 3, 5, 8, 10].map((q) => (
                  <button key={q} type="button" className={n === q ? 'is-on' : undefined} onClick={() => definirPessoas(q)}>
                    {q} pessoas
                  </button>
                ))}
              </div>
            </div>
          )}

          {etapa === 1 && (
            <div className="ez-pergunta">
              <h2>
                Em que dias a empresa <em>abre</em>?
              </h2>
              <p className="ez-ajuda-texto">Escolha um jeito pronto ou toque nos dias.</p>
              <div className="ez-opcoes">
                {ABERTURAS.map((a) => (
                  <button key={a.valor} type="button" className={`ez-opcao${aberturaAtual === a.valor ? ' is-on' : ''}`} onClick={() => definirDias(a.dias)}>
                    <strong>{ROTULO_ABERTURA[a.valor]}</strong>
                    <span className="ez-semaninha" aria-hidden>
                      {a.dias.map((on, i) => (
                        <i key={i} className={on ? 'is-on' : undefined}>
                          {DIAS[i][0]}
                        </i>
                      ))}
                    </span>
                    <span className="ez-opcao-marca" aria-hidden>
                      <Check />
                    </span>
                  </button>
                ))}
              </div>
              <div className="ez-dias-grandes" role="group" aria-label="Dias de funcionamento">
                {DIAS.map((l, d) => (
                  <button key={l} type="button" className={doc.diasAbertos[d] ? 'is-on' : undefined} aria-pressed={doc.diasAbertos[d]} aria-label={DIAS_LONGOS[d]} onClick={() => alternarDia(d)}>
                    <span>{l}</span>
                    <small>{doc.diasAbertos[d] ? 'aberto' : 'fechado'}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          {etapa === 2 && (
            <div className="ez-pergunta">
              <h2>
                Que horas <em>começa e termina</em> o expediente?
              </h2>
              <p className="ez-ajuda-texto">Já conta 1 hora de almoço. Com a lei nova, são até 42 horas por semana.</p>
              <div className="ez-opcoes">
                {HORARIOS.map((h, i) => (
                  <button
                    key={h.rotulo}
                    type="button"
                    className={`ez-opcao${!horarioLivre && presetAtivo === i ? ' is-on' : ''}`}
                    onClick={() => {
                      setHorarioLivre(false);
                      mudar({ entrada: h.entrada, saidaIntervalo: h.saidaIntervalo, voltaIntervalo: h.voltaIntervalo, saida: h.saida });
                    }}
                  >
                    <strong>{h.rotulo}</strong>
                    <LinhaDoDia {...h} />
                    <span className="ez-opcao-marca" aria-hidden>
                      <Check />
                    </span>
                  </button>
                ))}
                <button type="button" className={`ez-opcao${horarioLivre || presetAtivo < 0 ? ' is-on' : ''}`} onClick={() => setHorarioLivre(true)}>
                  <strong>Outro horário</strong>
                  <small className="ez-opcao-sub">Eu digito</small>
                  <span className="ez-opcao-marca" aria-hidden>
                    <Check />
                  </span>
                </button>
              </div>
              {(horarioLivre || presetAtivo < 0) && (
                <div className="ez-horas-livres">
                  <label className="ez-campo">
                    <span>Chega às</span>
                    <input type="time" value={doc.entrada} onChange={(e) => mudar({ entrada: e.target.value })} />
                  </label>
                  <label className="ez-campo">
                    <span>Sai para almoçar</span>
                    <input type="time" value={doc.saidaIntervalo} onChange={(e) => mudar({ saidaIntervalo: e.target.value })} />
                  </label>
                  <label className="ez-campo">
                    <span>Volta do almoço</span>
                    <input type="time" value={doc.voltaIntervalo} onChange={(e) => mudar({ voltaIntervalo: e.target.value })} />
                  </label>
                  <label className="ez-campo">
                    <span>Vai embora às</span>
                    <input type="time" value={doc.saida} onChange={(e) => mudar({ saida: e.target.value })} />
                  </label>
                </div>
              )}
              <p className={`ez-resultado${passou42 ? ' is-erro' : ''}`}>
                <strong>{duracao(trabalho)}</strong> por dia × 5 dias = <strong>{duracao(trabalho * 5)}</strong> por semana
                <span>{passou42 ? 'Passa de 42h. Diminua o horário.' : 'Dentro da lei'}</span>
              </p>
            </div>
          )}

          {etapa === 3 && (
            <div className="ez-pergunta">
              <h2>
                Como se <em>chamam</em>?
              </h2>
              <p className="ez-ajuda-texto">Escreva os nomes. A função é opcional. Se tiver a lista pronta, puxe de uma vez:</p>
              <Importador onAplicar={aplicarImportados} />
              <ol className={`ez-nomes${porSetor ? ' com-setor' : ''}`} ref={listaRef}>
                {doc.funcionarios.map((f, i) => (
                  <li key={f.id} className={arrastando === f.id ? 'is-arrastando' : undefined} style={{ animationDelay: `${i * 40}ms` }}>
                    <button
                      type="button"
                      className="ez-nomes-arrastar"
                      aria-label={`Arrastar ${f.nome || `pessoa ${i + 1}`} para mudar a ordem`}
                      onPointerDown={(e) => comecarArrastar(e, f.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowUp') { e.preventDefault(); mover(i, i - 1); }
                        if (e.key === 'ArrowDown') { e.preventDefault(); mover(i, i + 1); }
                      }}
                    >
                      <GripVertical aria-hidden />
                    </button>
                    <span className="ez-nomes-num" aria-hidden>
                      {iniciais(f.nome, i)}
                    </span>
                    <input data-nome={i} value={f.nome} placeholder={`Nome da pessoa ${i + 1}`} aria-label={`Nome da pessoa ${i + 1}`} onChange={(e) => mudarFunc(f.id, { nome: e.target.value })} autoFocus={i === 0 && !f.nome} />
                    <input className="ez-nomes-funcao" value={f.funcao} placeholder={`Ex.: ${EXEMPLOS_FUNCAO[i % EXEMPLOS_FUNCAO.length]} (opcional)`} aria-label={`Função da pessoa ${i + 1}`} onChange={(e) => mudarFunc(f.id, { funcao: e.target.value })} />
                    {porSetor && (
                      <input className="ez-nomes-setor" value={f.setor} list="ez-setores" placeholder="Setor · ex.: Loja" aria-label={`Setor da pessoa ${i + 1}`} onChange={(e) => mudarFunc(f.id, { setor: e.target.value })} />
                    )}
                    <button type="button" aria-label={`Tirar ${f.nome || `pessoa ${i + 1}`}`} onClick={() => setDoc((d) => sugerirFolgas({ ...d, funcionarios: d.funcionarios.filter((x) => x.id !== f.id) }))} disabled={n <= 1}>
                      <X />
                    </button>
                  </li>
                ))}
              </ol>
              <datalist id="ez-setores">
                {[...new Set(doc.funcionarios.map((f) => f.setor.trim()).filter(Boolean))].map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <div className="ez-mais-linha">
                <button type="button" className="ez-mais" onClick={() => definirPessoas(n + 1)} disabled={n >= PESSOAS_MAX}>
                  <Plus aria-hidden /> Mais uma pessoa
                </button>
                <button type="button" className={`ez-mais is-setor${porSetor ? ' is-on' : ''}`} onClick={() => { if (porSetor) setDoc((d) => ({ ...d, funcionarios: d.funcionarios.map((f) => ({ ...f, setor: '' })) })); setPorSetor((v) => !v); }} aria-pressed={porSetor}>
                  <Layers aria-hidden /> {porSetor ? 'Tirar divisão por setor' : 'Dividir por setor'}
                </button>
              </div>
              {porSetor && <p className="ez-dica-setor">Escreva o setor de cada pessoa (Loja, Caixa, Estoque…). No papel, a escala sai separada por setor. Arraste pelo <GripVertical aria-hidden /> para mudar a ordem.</p>}
            </div>
          )}

          {etapa === 4 && (
            <div className="ez-pronto">
              <div className="ez-pronto-topo">
                <svg className="ez-selo" viewBox="0 0 52 52" aria-hidden>
                  <circle cx="26" cy="26" r="24" />
                  <path d="M15 27 l7 7 l15 -16" />
                </svg>
                <div>
                  <h2>
                    Sua escala está <em>pronta</em>.
                  </h2>
                  <p className="ez-ajuda-texto">Toque num dia para trocar a folga. Em amarelo, quem está de folga.</p>
                </div>
              </div>

              <div className="ez-quadro" style={{ ['--linhas' as string]: n }}>
                <div className="ez-quadro-cab">
                  <span />
                  {DIAS.map((l, d) => (
                    <span key={l} className={doc.diasAbertos[d] ? undefined : 'is-fechado'}>
                      {l}
                    </span>
                  ))}
                </div>
                {doc.funcionarios.map((f, i) => (
                  <div className="ez-quadro-linha" key={f.id}>
                    <span className="ez-quadro-nome">
                      <b>{iniciais(f.nome, i)}</b>
                      {primeiroNome(f.nome, i)}
                    </span>
                    {f.folgas.map((folga, d) => (
                      <button
                        key={`${d}-${folga}`}
                        type="button"
                        className={`ez-celula${!doc.diasAbertos[d] ? ' is-fechado' : folga ? ' is-folga' : ''}`}
                        style={{ animationDelay: `${(i * 7 + d) * 18}ms` }}
                        onClick={() => alternar(f.id, d)}
                        aria-label={`${primeiroNome(f.nome, i)}, ${DIAS_LONGOS[d]}: ${folga ? 'folga' : 'trabalha'}. Tocar para trocar.`}
                      >
                        {folga ? 'Folga' : ''}
                      </button>
                    ))}
                  </div>
                ))}
                <div className="ez-quadro-cobertura">
                  <span>Trabalhando</span>
                  {cobertura.map((c, d) => (
                    <span key={d} className={c === null ? 'is-fechado' : c === 0 ? 'is-zero' : undefined}>
                      {c === null ? '—' : c}
                    </span>
                  ))}
                </div>
              </div>

              <p className={`ez-veredito${erros.length ? ' is-erro' : ''}`}>{mensagem}</p>

              <div className="ez-final">
                <label className="ez-campo">
                  <span>Nome da empresa (vai no papel)</span>
                  <input value={doc.empresa} placeholder="Ex.: Mercadinho Bom Preço" onChange={(e) => mudar({ empresa: e.target.value })} />
                </label>
                <label className="ez-campo">
                  <span>Vale a partir de</span>
                  <input type="date" value={doc.vigencia} onChange={(e) => mudar({ vigencia: e.target.value })} />
                </label>
              </div>

              <div className="ez-acoes-finais">
                <button type="button" className="ez-btn is-ouro is-grande" onClick={baixarPdf} disabled={gerandoPdf}>
                  <Download /> {gerandoPdf ? 'Gerando o PDF…' : 'Baixar PDF'}
                </button>
                <button type="button" className="ez-btn is-linha is-grande" onClick={() => setLeadAberto(true)}>
                  <MessageCircle /> Pedir revisão grátis
                </button>
              </div>
              <div className="ez-acoes-menores">
                <button type="button" className="ez-texto-btn" onClick={() => setVerPapel((v) => !v)}>
                  {verPapel ? 'Esconder o papel' : 'Ver como fica o papel'}
                </button>
                <button type="button" className="ez-texto-btn" onClick={() => setDoc((d) => sugerirFolgas(d))}>
                  <RefreshCw aria-hidden /> Sortear folgas de novo
                </button>
                <button type="button" className="ez-texto-btn" onClick={() => window.print()}>
                  <Printer aria-hidden /> Imprimir
                </button>
              </div>
            </div>
          )}

          {etapa < 4 && (
            <div className="ez-navegar">
              {etapa > 0 ? (
                <button type="button" className="ez-btn is-linha" onClick={() => irPara(etapa - 1)}>
                  <ArrowLeft /> Voltar
                </button>
              ) : (
                <span />
              )}
              <button type="button" className="ez-btn is-ouro is-grande" onClick={() => irPara(etapa + 1)} disabled={etapa === 2 && passou42}>
                {etapa === 3 ? 'Ver minha escala' : 'Continuar'} <ArrowRight />
              </button>
            </div>
          )}
          {etapa === 4 && (
            <div className="ez-navegar is-solto">
              <button type="button" className="ez-btn is-linha" onClick={() => irPara(3)}>
                <ArrowLeft /> Mudar respostas
              </button>
              <span />
            </div>
          )}
        </section>

        </div>

        <section className={`ez-folha${etapa === 4 && verPapel ? '' : ' is-escondida'}`} aria-label="Documento">
          <div className="ez-palco" ref={palcoRef}>
            <div className="ez-papel-wrap" style={{ height: altura * escala }}>
              <div className="ez-papel" ref={papelRef} style={{ transform: `scale(${escala})` }}>
                <Documento doc={doc} onToggle={alternar} onField={mudar} onFuncionario={mudarFunc} />
              </div>
            </div>
          </div>
        </section>
        <section className="ez-saiba ez-noprint" aria-labelledby="ez-saiba-titulo">
          <div className="ez-saiba-cab">
            <span className="ez-sobre">ENTENDA A MUDANÇA</span>
            <h2 id="ez-saiba-titulo">Escala 5x2: o que mudou com o <em>fim da 6x1</em></h2>
            <p>
              A Emenda Constitucional 141/2026 acabou com a escala 6x1. Desde 16 de dezembro de 2026, todo funcionário tem
              2 folgas remuneradas por semana e a jornada máxima caiu para 42 horas. Em dezembro de 2027 ela cai para 40 horas.
            </p>
          </div>
          <ul className="ez-saiba-numeros">
            <li><strong>2</strong><span>folgas remuneradas por semana, uma de preferência no domingo</span></li>
            <li><strong>42h</strong><span>de jornada máxima por semana desde 16/12/2026, ou 8h24 em 5 dias</span></li>
            <li><strong>40h</strong><span>a partir de 16/12/2027, sem redução de salário</span></li>
          </ul>
          <div className="ez-faq">
            {PERGUNTAS.map((p) => (
              <details key={p.q}>
                <summary>{p.q}<Plus aria-hidden /></summary>
                <p>{p.r}</p>
              </details>
            ))}
          </div>
          <div className="ez-saiba-links">
            <a className="ez-btn is-linha" href="/guias/escala-5x2-fim-da-6x1-o-que-muda">Ler o guia completo da escala 5x2 <ArrowRight /></a>
            <a className="ez-btn is-linha" href="/guias/modelos-de-escala-5x2">Ver modelos prontos <ArrowRight /></a>
            <a className="ez-texto-btn" href={WHATSAPP_AJUDA_ESCALA} target="_blank" rel="noreferrer">Prefere que a WS faça a escala e a folha? Fale com a gente</a>
          </div>
        </section>
      </main>

      <a className="ez-ajuda ez-noprint" href={WHATSAPP_AJUDA_ESCALA} target="_blank" rel="noreferrer">
        <MessageCircle aria-hidden />
        <span>
          <strong>Precisa de ajuda?</strong>
          <small>A WS monta com você em 2 minutos</small>
        </span>
      </a>

      {leadAberto && <LeadModal doc={doc} onClose={() => setLeadAberto(false)} />}
      {imagemApp && (
        <div className="ez-modal-fundo ez-noprint" role="dialog" aria-modal="true" aria-labelledby="ez-app-titulo" onClick={() => setImagemApp(null)}>
          <div className="ez-modal ez-modal-app" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="ez-modal-fechar" aria-label="Fechar" onClick={() => setImagemApp(null)}>
              <X />
            </button>
            <span className="ez-sobre">SUA ESCALA</span>
            <h2 id="ez-app-titulo">Toque e segure na imagem para salvar</h2>
            <p>O navegador do Instagram não deixa baixar PDF. Salve a imagem ou abra no navegador do celular para baixar o PDF.</p>
            <img src={imagemApp} alt="Escala de trabalho pronta" className="ez-app-imagem" />
            {/Android/i.test(navigator.userAgent) ? (
              <a className="ez-btn is-ouro is-cheio" href={`intent://${window.location.host}${window.location.pathname}${window.location.search}#Intent;scheme=https;end`}>
                Abrir no navegador
              </a>
            ) : (
              <p className="ez-app-dica">Para o PDF: toque nos <strong>três pontinhos (⋯)</strong> lá em cima e depois em <strong>Abrir no navegador</strong>.</p>
            )}
          </div>
        </div>
      )}
      <div className="ez-noprint">
        <PublicSiteFooter />
      </div>
    </div>
  );
}
