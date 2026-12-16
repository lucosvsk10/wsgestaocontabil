import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileUp,
  MessageCircle,
  Plus,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import PublicSiteFooter from '@/components/public/PublicSiteFooter';
import SiteNavbar from '@/components/public/SiteNavbar';
import { supabase } from '@/integrations/supabase/client';
import {
  agruparPorSetor,
  avisos as calcularAvisos,
  Aviso,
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
  novoFuncionario,
  resumoWhatsapp,
  sugerirFolgas,
  textoFuncionamento,
  textoHorario,
} from '@/lib/escala/escalaSemanal';
import { extrairDeTexto, importarArquivo, PessoaImportada } from '@/lib/escala/importarNomes';
import { WHATSAPP_AJUDA_ESCALA, WS_INSTAGRAM, whatsappCom } from '@/lib/escala/contato';
import '../styles/public-content.css';
import '../styles/escala-generator.css';

const DOC_WIDTH = 1123; // A4 deitado a 96 dpi

const PASSOS = [
  { titulo: 'Empresa', dica: 'Dias e horário de funcionamento' },
  { titulo: 'Equipe', dica: 'Digite os nomes ou importe do relógio de ponto' },
  { titulo: 'Baixar', dica: 'Confira o documento e baixe o PDF' },
] as const;

const HORARIOS = [
  { rotulo: '08h às 17h24', entrada: '08:00', saidaIntervalo: '12:00', voltaIntervalo: '13:00', saida: '17:24' },
  { rotulo: '07h às 16h24', entrada: '07:00', saidaIntervalo: '11:00', voltaIntervalo: '12:00', saida: '16:24' },
  { rotulo: '06h às 15h24', entrada: '06:00', saidaIntervalo: '11:00', voltaIntervalo: '12:00', saida: '15:24' },
];

const hojeBR = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const iniciais = (nome: string, i: number) => {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  if (!p.length) return String(i + 1);
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

function IconeAviso({ nivel }: { nivel: Aviso['nivel'] }) {
  if (nivel === 'erro') return <XCircle className="ez-aviso-icon is-erro" aria-hidden />;
  if (nivel === 'atencao') return <AlertTriangle className="ez-aviso-icon is-atencao" aria-hidden />;
  return <CheckCircle2 className="ez-aviso-icon is-ok" aria-hidden />;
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
  const { trabalho } = jornadaDiaria(doc);
  const grupos = agruparPorSetor(doc.funcionarios);
  const fechados = doc.diasAbertos.map((o, d) => (o ? -1 : d)).filter((d) => d >= 0);

  const porFuncao = new Map<string, Funcionario[]>();
  doc.funcionarios.forEach((f) => {
    const k = f.funcao.trim().toLowerCase();
    if (k) porFuncao.set(k, [...(porFuncao.get(k) || []), f]);
  });
  const comMesmaFuncao = [...porFuncao.values()].some((l) => l.length > 1);
  const umPorFuncao = [...porFuncao.values()].every((l) =>
    doc.diasAbertos.every((aberto, d) => !aberto || l.filter((f) => f.folgas[d]).length <= 1),
  );

  const notaFechados =
    fechados.length === 1
      ? `${DIAS_LONGOS[fechados[0]]} é a folga de todos. A segunda folga de cada funcionário é fixa no dia marcado.`
      : fechados.length >= 2
        ? `${fechados
            .map((d) => DIAS_LONGOS[d].toLowerCase())
            .join(' e ')
            .replace(/^./, (c) => c.toUpperCase())} são a folga de todos.`
        : 'As duas folgas de cada funcionário são fixas nos dias marcados.';

  return (
    <article className="ezdoc" aria-label="Documento da escala">
      <div className="ezdoc-marca">
        <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
        <div>
          <strong>{WS_INSTAGRAM}</strong>
          <span>wsgestaocontabil.com</span>
        </div>
      </div>

      <header className="ezdoc-head">
        <div className="ezdoc-titulo">
          <span className="ezdoc-kicker">ESCALA DE TRABALHO 5X2</span>
          <input
            className="ezdoc-empresa"
            value={doc.empresa}
            placeholder="NOME DA EMPRESA"
            aria-label="Nome da empresa"
            onChange={(e) => onField({ empresa: e.target.value })}
          />
          <input
            className="ezdoc-resp"
            value={doc.responsavel}
            placeholder="Responsável (opcional)"
            aria-label="Responsável"
            onChange={(e) => onField({ responsavel: e.target.value })}
          />
        </div>
        <div className="ezdoc-badge">
          <strong>5 × 2</strong>
          <span>5 dias de trabalho · 2 folgas por semana</span>
        </div>
      </header>

      <div className="ezdoc-info">
        <div>
          <span>FUNCIONAMENTO</span>
          <strong>{textoFuncionamento(doc.diasAbertos)}</strong>
        </div>
        <div>
          <span>HORÁRIO</span>
          <strong>{textoHorario(doc)}</strong>
        </div>
        <div>
          <span>JORNADA</span>
          <strong>
            {duracao(trabalho)} por dia · {duracao(trabalho * 5)} por semana
          </strong>
        </div>
        <div>
          <span>VIGÊNCIA</span>
          <strong>A partir de {dataBR(doc.vigencia) || '—'}</strong>
        </div>
      </div>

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
            <GrupoLinhas key={g.setor || '_'} setor={g.setor} itens={g.itens} onToggle={onToggle} onFuncionario={onFuncionario} />
          ))}
        </tbody>
      </table>

      <div className="ezdoc-notas">
        <p>
          <b>*</b> {notaFechados}
        </p>
        {comMesmaFuncao && umPorFuncao && (
          <p>
            <b>*</b> No máximo um funcionário de cada função folga por dia, para a empresa não parar.
          </p>
        )}
      </div>

      <footer className="ezdoc-assin">
        <div>
          <i />
          <span>Data</span>
        </div>
        <div>
          <i />
          <input value={doc.assinatura} aria-label="Quem assina" onChange={(e) => onField({ assinatura: e.target.value })} placeholder="DIRETORIA" />
        </div>
        <p>
          Gerado grátis em <b>wsgestaocontabil.com/escala-5x2</b> · {hojeBR()}
        </p>
      </footer>
    </article>
  );
}

function GrupoLinhas({
  setor,
  itens,
  onToggle,
  onFuncionario,
}: {
  setor: string;
  itens: Funcionario[];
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
        <tr key={f.id} className={contarFolgas(f) < 2 ? 'is-falta' : undefined}>
          <td className="ezdoc-col-nome">
            <input value={f.nome} placeholder="Nome do funcionário" aria-label="Nome do funcionário" onChange={(e) => onFuncionario(f.id, { nome: e.target.value })} />
          </td>
          <td className="ezdoc-col-funcao">
            <input value={f.funcao} placeholder="Função" aria-label="Função" onChange={(e) => onFuncionario(f.id, { funcao: e.target.value })} />
            {f.obs && <em>{f.obs}</em>}
          </td>
          {f.folgas.map((folga, d) => (
            <td key={d} className={folga ? 'ezdoc-folga' : 'ezdoc-trab'}>
              <button
                type="button"
                onClick={() => onToggle(f.id, d)}
                aria-label={`${f.nome || 'Funcionário'}: ${DIAS_LONGOS[d]} ${folga ? 'folga' : 'trabalha'}`}
              >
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

function Importador({ onAplicar }: { onAplicar: (pessoas: PessoaImportada[], substituir: boolean) => void }) {
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [achados, setAchados] = useState<(PessoaImportada & { ok: boolean })[] | null>(null);
  const [colar, setColar] = useState(false);
  const [texto, setTexto] = useState('');
  const [arrastando, setArrastando] = useState(false);

  const receber = (lista: PessoaImportada[]) => {
    if (!lista.length) {
      setErro('Não encontramos nomes nesse arquivo. Tente colar a lista de nomes.');
      setAchados(null);
      return;
    }
    setErro('');
    setAchados(lista.map((p) => ({ ...p, ok: true })));
  };

  const lerArquivo = async (arquivo?: File | null) => {
    if (!arquivo) return;
    setLendo(true);
    setErro('');
    try {
      receber(await importarArquivo(arquivo));
    } catch {
      setErro('Não conseguimos ler esse arquivo. Tente um PDF, uma planilha ou cole a lista de nomes.');
    } finally {
      setLendo(false);
    }
  };

  const escolhidos = (achados || []).filter((p) => p.ok);

  if (achados) {
    return (
      <div className="ez-import-result">
        <div className="ez-import-result-head">
          <strong>
            {achados.length} {achados.length === 1 ? 'pessoa encontrada' : 'pessoas encontradas'}
          </strong>
          <button type="button" className="ez-link" onClick={() => setAchados(null)}>
            Cancelar
          </button>
        </div>
        <ul>
          {achados.map((p, i) => (
            <li key={`${p.nome}-${i}`}>
              <label>
                <input
                  type="checkbox"
                  checked={p.ok}
                  onChange={(e) => setAchados((l) => (l || []).map((x, j) => (j === i ? { ...x, ok: e.target.checked } : x)))}
                />
                <span>{p.nome}</span>
                {p.funcao && <small>{p.funcao}</small>}
              </label>
            </li>
          ))}
        </ul>
        <div className="ez-import-result-acoes">
          <button
            type="button"
            className="ez-btn is-gold"
            disabled={!escolhidos.length}
            onClick={() => {
              onAplicar(escolhidos, true);
              setAchados(null);
            }}
          >
            Usar estes {escolhidos.length}
          </button>
          <button
            type="button"
            className="ez-btn is-linha"
            disabled={!escolhidos.length}
            onClick={() => {
              onAplicar(escolhidos, false);
              setAchados(null);
            }}
          >
            Somar à equipe
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ez-import">
      <label
        className={`ez-drop${arrastando ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          lerArquivo(e.dataTransfer.files?.[0]);
        }}
      >
        <input
          type="file"
          accept=".pdf,.xlsx,.xls,.csv,.txt,application/pdf"
          onChange={(e) => {
            lerArquivo(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <FileUp aria-hidden />
        <span>
          <strong>{lendo ? 'Lendo o arquivo…' : 'Importar do relógio de ponto'}</strong>
          <small>Arraste o PDF do espelho de ponto ou uma planilha. O arquivo não sai do seu computador.</small>
        </span>
      </label>
      {colar ? (
        <div className="ez-colar">
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            placeholder={'Um nome por linha. Se quiser, a função depois do traço:\nMaria da Silva - Caixa\nJoão Pedro Santos - Vendedor'}
          />
          <div>
            <button type="button" className="ez-btn is-gold" onClick={() => receber(extrairDeTexto(texto))} disabled={!texto.trim()}>
              Ler nomes
            </button>
            <button type="button" className="ez-link" onClick={() => setColar(false)}>
              Fechar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="ez-link ez-colar-abrir" onClick={() => setColar(true)}>
          <ClipboardList aria-hidden /> Ou cole uma lista de nomes
        </button>
      )}
      {erro && <p className="ez-import-erro">{erro}</p>}
    </div>
  );
}

/* ---------- Pedido de diagnóstico ---------- */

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
            <CheckCircle2 />
            <h2 id="ez-lead-titulo">Pronto! Agora é só enviar.</h2>
            <p>Abrimos o WhatsApp da WS com o resumo da sua escala. Envie a mensagem e um especialista responde de segunda a sexta, das 8h às 17h.</p>
            <button type="button" className="ez-btn is-gold" onClick={onClose}>
              Voltar para a escala
            </button>
          </div>
        ) : (
          <form onSubmit={enviar}>
            <span className="ez-kicker">REVISÃO GRÁTIS</span>
            <h2 id="ez-lead-titulo">A WS confere a sua escala</h2>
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
            <label className="ez-check">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                Autorizo a WS a falar comigo pelo WhatsApp sobre esta escala.{' '}
                <Link to="/politica-de-privacidade" target="_blank">
                  Privacidade
                </Link>
              </span>
            </label>
            <button type="submit" className="ez-btn is-gold is-cheio" disabled={!valido || enviando}>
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
  const [doc, setDoc] = useState<EscalaDoc>(
    () => (typeof window !== 'undefined' && docDaUrl(window.location.search)) || docInicial(),
  );
  const [passo, setPasso] = useState(0);
  const [leadAberto, setLeadAberto] = useState(false);
  const [horarioLivre, setHorarioLivre] = useState(false);
  const [comSetor, setComSetor] = useState(false);
  const [escala, setEscala] = useState(1);
  const [altura, setAltura] = useState(794);
  const palcoRef = useRef<HTMLDivElement>(null);
  const papelRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.title = 'Gerador de escala 5x2 grátis | WS Gestão Contábil';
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
  }, []);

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
  const { trabalho, intervalo } = jornadaDiaria(doc);
  const funcoes = useMemo(() => [...new Set(doc.funcionarios.map((f) => f.funcao.trim()).filter(Boolean))], [doc.funcionarios]);
  const setores = useMemo(() => [...new Set(doc.funcionarios.map((f) => f.setor.trim()).filter(Boolean))], [doc.funcionarios]);
  const presetAtivo = HORARIOS.findIndex(
    (h) => h.entrada === doc.entrada && h.saida === doc.saida && h.saidaIntervalo === doc.saidaIntervalo && h.voltaIntervalo === doc.voltaIntervalo,
  );

  const mudar = (patch: Partial<EscalaDoc>) => setDoc((d) => ({ ...d, ...patch }));
  const mudarFunc = (id: string, patch: Partial<Funcionario>) =>
    setDoc((d) => ({ ...d, funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
  const alternar = (id: string, dia: number) =>
    setDoc((d) => ({
      ...d,
      funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, folgas: f.folgas.map((x, i) => (i === dia ? !x : x)) } : f)),
    }));
  const alternarDia = (dia: number) =>
    setDoc((d) => sugerirFolgas({ ...d, diasAbertos: d.diasAbertos.map((o, i) => (i === dia ? !o : o)) }));
  const adicionar = () =>
    setDoc((d) => {
      const ultimo = d.funcionarios[d.funcionarios.length - 1];
      const novo = novoFuncionario({ setor: ultimo?.setor || '' }, d.diasAbertos);
      return sugerirFolgas({ ...d, funcionarios: [...d.funcionarios, novo] });
    });
  const remover = (id: string) => setDoc((d) => ({ ...d, funcionarios: d.funcionarios.filter((f) => f.id !== id) }));
  const aplicarImportados = (pessoas: PessoaImportada[], substituir: boolean) =>
    setDoc((d) => {
      const novos = pessoas.map((p) => novoFuncionario({ nome: p.nome, funcao: p.funcao }, d.diasAbertos));
      // Linhas vazias (sem nome) do exemplo inicial saem quando chega a equipe de verdade.
      const atuais = substituir ? [] : d.funcionarios.filter((f) => f.nome.trim());
      return sugerirFolgas({ ...d, funcionarios: [...atuais, ...novos] });
    });

  const irPara = (n: number) => {
    setPasso(n);
    const el = editorRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const erros = lista.filter((a) => a.nivel === 'erro').length;
  const atencoes = lista.filter((a) => a.nivel === 'atencao').length;
  const problemas = lista.filter((a) => a.nivel !== 'ok');
  const semNome = doc.funcionarios.filter((f) => !f.nome.trim()).length;
  const passou42 = trabalho * 5 > LIMITE_SEMANA;

  return (
    <div className="home-preview ez-page">
      <div className="ez-noprint">
        <SiteNavbar ativo="escala" />
      </div>

      <main className="ez-main">
        <section className="ez-hero ez-noprint">
          <div className="ez-hero-copy">
            <span className="ez-kicker">FERRAMENTA GRÁTIS DA WS</span>
            <h1>
              MONTE SUA
              <br />
              ESCALA 5X2
            </h1>
            <p>Em 3 passos e sem cadastro. Você coloca a equipe, as folgas saem distribuídas e o PDF fica pronto para assinar.</p>
          </div>
          <ol className="ez-como">
            {PASSOS.map((p, i) => (
              <li key={p.titulo}>
                <b>{String(i + 1).padStart(2, '0')}</b>
                <span>
                  <strong>{p.titulo}</strong>
                  {p.dica}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div className="ez-work">
          <section className="ez-editor ez-noprint" ref={editorRef} aria-label="Montar a escala">
            <nav className="ez-passos" aria-label="Passos">
              {PASSOS.map((p, i) => (
                <button
                  key={p.titulo}
                  type="button"
                  className={`${passo === i ? 'is-atual' : ''}${passo > i ? ' is-feito' : ''}`}
                  aria-current={passo === i ? 'step' : undefined}
                  onClick={() => irPara(i)}
                >
                  <b>{passo > i ? <Check aria-hidden /> : String(i + 1).padStart(2, '0')}</b>
                  {p.titulo}
                </button>
              ))}
            </nav>

            {passo === 0 && (
              <div className="ez-passo">
                <label className="ez-campo">
                  <span>Nome da empresa</span>
                  <input className="ez-input-grande" value={doc.empresa} placeholder="Ex.: Mercadinho Bom Preço" onChange={(e) => mudar({ empresa: e.target.value })} />
                </label>

                <div className="ez-grupo">
                  <span className="ez-rotulo">Em que dias a empresa abre?</span>
                  <div className="ez-dias" role="group" aria-label="Dias de funcionamento">
                    {DIAS.map((l, d) => (
                      <button key={l} type="button" className={doc.diasAbertos[d] ? 'is-on' : undefined} aria-pressed={doc.diasAbertos[d]} aria-label={DIAS_LONGOS[d]} onClick={() => alternarDia(d)}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ez-grupo">
                  <span className="ez-rotulo">Qual é o horário? (com 1h de intervalo)</span>
                  <div className="ez-chips">
                    {HORARIOS.map((h, i) => (
                      <button
                        key={h.rotulo}
                        type="button"
                        className={!horarioLivre && presetAtivo === i ? 'is-on' : undefined}
                        onClick={() => {
                          setHorarioLivre(false);
                          mudar({ entrada: h.entrada, saidaIntervalo: h.saidaIntervalo, voltaIntervalo: h.voltaIntervalo, saida: h.saida });
                        }}
                      >
                        {h.rotulo}
                      </button>
                    ))}
                    <button type="button" className={horarioLivre || presetAtivo < 0 ? 'is-on' : undefined} onClick={() => setHorarioLivre(true)}>
                      Outro horário
                    </button>
                  </div>
                  {(horarioLivre || presetAtivo < 0) && (
                    <div className="ez-horas">
                      <label className="ez-campo">
                        <span>Entrada</span>
                        <input type="time" value={doc.entrada} onChange={(e) => mudar({ entrada: e.target.value })} />
                      </label>
                      <label className="ez-campo">
                        <span>Saída para o almoço</span>
                        <input type="time" value={doc.saidaIntervalo} onChange={(e) => mudar({ saidaIntervalo: e.target.value })} />
                      </label>
                      <label className="ez-campo">
                        <span>Volta do almoço</span>
                        <input type="time" value={doc.voltaIntervalo} onChange={(e) => mudar({ voltaIntervalo: e.target.value })} />
                      </label>
                      <label className="ez-campo">
                        <span>Saída</span>
                        <input type="time" value={doc.saida} onChange={(e) => mudar({ saida: e.target.value })} />
                      </label>
                    </div>
                  )}
                  <p className={`ez-jornada${passou42 ? ' is-erro' : ''}`}>
                    {passou42 ? <XCircle aria-hidden /> : <CheckCircle2 aria-hidden />}
                    <span>
                      <strong>{duracao(trabalho)}</strong> por dia · <strong>{duracao(trabalho * 5)}</strong> por semana
                      {intervalo > 0 && ` · intervalo de ${duracao(intervalo)}`}
                      {passou42 && ' · passa do limite de 42h'}
                    </span>
                  </p>
                </div>

                <label className="ez-campo ez-campo-curto">
                  <span>A escala vale a partir de</span>
                  <input type="date" value={doc.vigencia} onChange={(e) => mudar({ vigencia: e.target.value })} />
                </label>

                <div className="ez-passo-fim">
                  <span />
                  <button type="button" className="ez-btn is-gold" onClick={() => irPara(1)}>
                    Próximo: equipe <ArrowRight />
                  </button>
                </div>
              </div>
            )}

            {passo === 1 && (
              <div className="ez-passo">
                <Importador onAplicar={aplicarImportados} />

                <div className="ez-equipe-topo">
                  <span className="ez-rotulo">
                    Equipe · {doc.funcionarios.length} {doc.funcionarios.length === 1 ? 'pessoa' : 'pessoas'}
                  </span>
                  <button type="button" className="ez-link" onClick={() => setDoc((d) => sugerirFolgas(d))}>
                    <RefreshCw aria-hidden /> Redistribuir folgas
                  </button>
                </div>

                <datalist id="ez-funcoes">
                  {funcoes.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                <datalist id="ez-setores">
                  {setores.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                <ol className="ez-crachas">
                  {doc.funcionarios.map((f, i) => {
                    const n = contarFolgas(f);
                    return (
                      <li key={f.id} className="ez-cracha">
                        <div className="ez-cracha-topo">
                          <span className="ez-avatar" aria-hidden>
                            {iniciais(f.nome, i)}
                          </span>
                          <div className="ez-cracha-campos">
                            <input className="ez-cracha-nome" value={f.nome} placeholder={`Nome da pessoa ${i + 1}`} aria-label={`Nome da pessoa ${i + 1}`} onChange={(e) => mudarFunc(f.id, { nome: e.target.value })} />
                            <input className="ez-cracha-funcao" value={f.funcao} placeholder="Função (ex.: Caixa)" list="ez-funcoes" aria-label="Função" onChange={(e) => mudarFunc(f.id, { funcao: e.target.value })} />
                            {comSetor && (
                              <input className="ez-cracha-funcao" value={f.setor} placeholder="Setor (ex.: Loja)" list="ez-setores" aria-label="Setor" onChange={(e) => mudarFunc(f.id, { setor: e.target.value })} />
                            )}
                          </div>
                          <button type="button" className="ez-remover" aria-label={`Remover ${f.nome || `pessoa ${i + 1}`}`} onClick={() => remover(f.id)}>
                            <X />
                          </button>
                        </div>
                        <div className="ez-semana" role="group" aria-label="Folgas da semana">
                          {DIAS.map((l, d) => {
                            const aberto = doc.diasAbertos[d];
                            return (
                              <button
                                key={l}
                                type="button"
                                className={!aberto ? 'is-fechado' : f.folgas[d] ? 'is-folga' : undefined}
                                aria-pressed={f.folgas[d]}
                                aria-label={`${DIAS_LONGOS[d]}: ${f.folgas[d] ? 'folga' : 'trabalha'}`}
                                onClick={() => alternar(f.id, d)}
                              >
                                <small>{l}</small>
                                {f.folgas[d] ? 'Folga' : 'Trab.'}
                              </button>
                            );
                          })}
                          <span className={`ez-contador ${n === 2 ? 'is-ok' : n < 2 ? 'is-erro' : 'is-atencao'}`}>
                            {n === 2 ? <Check aria-hidden /> : null}
                            {n} folga{n === 1 ? '' : 's'}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <button type="button" className="ez-adicionar" onClick={adicionar}>
                  <Plus aria-hidden /> Adicionar pessoa
                </button>
                <label className="ez-toggle">
                  <input type="checkbox" checked={comSetor} onChange={(e) => setComSetor(e.target.checked)} />
                  <span>Separar por setor no documento (ex.: Loja, Fábrica)</span>
                </label>

                <div className="ez-passo-fim">
                  <button type="button" className="ez-btn is-linha" onClick={() => irPara(0)}>
                    <ArrowLeft /> Voltar
                  </button>
                  <button type="button" className="ez-btn is-gold" onClick={() => irPara(2)}>
                    Próximo: baixar <ArrowRight />
                  </button>
                </div>
              </div>
            )}

            {passo === 2 && (
              <div className="ez-passo">
                <div className={`ez-veredito ${erros ? 'is-erro' : atencoes ? 'is-atencao' : 'is-ok'}`}>
                  {erros ? <XCircle aria-hidden /> : atencoes ? <AlertTriangle aria-hidden /> : <CheckCircle2 aria-hidden />}
                  <div>
                    <strong>
                      {erros ? `${erros} ${erros > 1 ? 'pontos' : 'ponto'} para corrigir` : atencoes ? 'Dentro das regras, com atenção' : 'Tudo dentro das regras'}
                    </strong>
                    <span>2 folgas por semana · até 42h · intervalo de 1h acima de 6h</span>
                  </div>
                </div>
                {problemas.length > 0 && (
                  <ul className="ez-avisos">
                    {problemas.map((a, i) => (
                      <li key={i} className={`is-${a.nivel}`}>
                        <IconeAviso nivel={a.nivel} />
                        {a.texto}
                      </li>
                    ))}
                  </ul>
                )}
                {semNome > 0 && (
                  <p className="ez-lembrete">
                    {semNome} {semNome === 1 ? 'pessoa está' : 'pessoas estão'} sem nome. Dá para preencher no passo 2 ou direto no documento.
                  </p>
                )}

                <label className="ez-campo">
                  <span>Quem assina o documento</span>
                  <input value={doc.assinatura} onChange={(e) => mudar({ assinatura: e.target.value })} placeholder="Ex.: Diretoria, ou o nome do dono" />
                </label>

                <button type="button" className="ez-btn is-gold is-cheio is-grande" onClick={() => window.print()}>
                  <Download /> BAIXAR PDF DA ESCALA
                </button>
                <p className="ez-nota">No celular, toque em “Salvar como PDF” na tela de impressão.</p>

                <div className="ez-revisao">
                  <div>
                    <strong>Quer que um contador confira?</strong>
                    <span>A WS revisa a sua escala com a convenção da sua categoria, sem custo.</span>
                  </div>
                  <button type="button" className="ez-btn is-linha" onClick={() => setLeadAberto(true)}>
                    <MessageCircle /> Pedir revisão grátis
                  </button>
                </div>

                <div className="ez-passo-fim">
                  <button type="button" className="ez-btn is-linha" onClick={() => irPara(1)}>
                    <ArrowLeft /> Voltar
                  </button>
                  <span />
                </div>
              </div>
            )}
          </section>

          <section className="ez-folha" aria-label="Documento">
            <div className="ez-folha-topo ez-noprint">
              <span className="ez-rotulo">PRÉVIA DO DOCUMENTO</span>
              <span className={`ez-status ${erros ? 'is-erro' : atencoes ? 'is-atencao' : 'is-ok'}`}>
                {erros ? <XCircle /> : atencoes ? <AlertTriangle /> : <CheckCircle2 />}
                {erros ? 'Corrigir antes de baixar' : atencoes ? 'Com atenção' : 'Dentro das regras'}
              </span>
            </div>
            <div className="ez-palco" ref={palcoRef}>
              <div className="ez-papel-wrap" style={{ height: altura * escala }}>
                <div className="ez-papel" ref={papelRef} style={{ transform: `scale(${escala})` }}>
                  <Documento doc={doc} onToggle={alternar} onField={mudar} onFuncionario={mudarFunc} />
                </div>
              </div>
            </div>
            <p className="ez-dica ez-noprint">
              Toque em <b>Trabalha</b> ou <b>Folga</b> no documento para trocar o dia. Nomes e funções também dá para editar aqui.
            </p>
          </section>
        </div>
      </main>

      <a className="ez-ajuda ez-noprint" href={WHATSAPP_AJUDA_ESCALA} target="_blank" rel="noreferrer">
        <MessageCircle aria-hidden />
        <span>
          <strong>Precisa de ajuda?</strong>
          <small>A WS monta com você em 2 minutos</small>
        </span>
      </a>

      {leadAberto && <LeadModal doc={doc} onClose={() => setLeadAberto(false)} />}
      <div className="ez-noprint">
        <PublicSiteFooter />
      </div>
    </div>
  );
}
