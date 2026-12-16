import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, MessageCircle, Plus, Sparkles, Trash2, Wand2, X, XCircle } from 'lucide-react';
import PublicSiteFooter from '@/components/public/PublicSiteFooter';
import { supabase } from '@/integrations/supabase/client';
import {
  agruparPorSetor,
  avisos as calcularAvisos,
  Aviso,
  contarFolgas,
  dataBR,
  DIAS,
  DIAS_LETRA,
  DIAS_LONGOS,
  docDaUrl,
  docInicial,
  duracao,
  EscalaDoc,
  Funcionario,
  jornadaDiaria,
  novoFuncionario,
  resumoWhatsapp,
  sugerirFolgas,
  textoFuncionamento,
  textoHorario,
} from '@/lib/escala/escalaSemanal';
import '../styles/public-content.css';
import '../styles/escala-generator.css';

const WS_WHATSAPP = '5582999324884';
const DOC_WIDTH = 1123; // A4 deitado a 96 dpi

const hojeBR = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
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
          Elaborado por <b>WS Gestão Contábil</b> · {hojeBR()}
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
    const texto = resumoWhatsapp(doc, { nome: nome.trim(), empresa: empresa.trim() });
    window.open(`https://wa.me/${WS_WHATSAPP}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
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
            <span className="ez-kicker">DIAGNÓSTICO 5x2 GRÁTIS</span>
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
  const [leadAberto, setLeadAberto] = useState(false);
  const [escala, setEscala] = useState(1);
  const [altura, setAltura] = useState(794);
  const palcoRef = useRef<HTMLDivElement>(null);
  const papelRef = useRef<HTMLDivElement>(null);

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
        // Alarga na mesma proporção para continuar ocupando a folha toda.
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
  const setores = useMemo(() => [...new Set(doc.funcionarios.map((f) => f.setor.trim()).filter(Boolean))], [doc.funcionarios]);
  const funcoes = useMemo(() => [...new Set(doc.funcionarios.map((f) => f.funcao.trim()).filter(Boolean))], [doc.funcionarios]);

  const mudar = (patch: Partial<EscalaDoc>) => setDoc((d) => ({ ...d, ...patch }));
  const mudarFunc = (id: string, patch: Partial<Funcionario>) =>
    setDoc((d) => ({ ...d, funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, ...patch } : f)) }));
  const alternar = (id: string, dia: number) =>
    setDoc((d) => ({
      ...d,
      funcionarios: d.funcionarios.map((f) => (f.id === id ? { ...f, folgas: f.folgas.map((x, i) => (i === dia ? !x : x)) } : f)),
    }));
  // Abrir ou fechar um dia muda a folga de todo mundo: redistribui.
  const alternarDia = (dia: number) =>
    setDoc((d) => sugerirFolgas({ ...d, diasAbertos: d.diasAbertos.map((o, i) => (i === dia ? !o : o)) }));
  const adicionar = () =>
    setDoc((d) => {
      const ultimo = d.funcionarios[d.funcionarios.length - 1];
      const novo = novoFuncionario({ setor: ultimo?.setor || '' }, d.diasAbertos);
      return sugerirFolgas({ ...d, funcionarios: [...d.funcionarios, novo] });
    });
  const remover = (id: string) => setDoc((d) => ({ ...d, funcionarios: d.funcionarios.filter((f) => f.id !== id) }));

  const erros = lista.filter((a) => a.nivel === 'erro').length;
  const atencoes = lista.filter((a) => a.nivel === 'atencao').length;
  const problemas = lista.filter((a) => a.nivel !== 'ok');

  return (
    <div className="public-page ez-page">
      <header className="guide-header ez-noprint">
        <Link to="/" className="guide-brand">
          <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
        </Link>
        <nav>
          <Link to="/">Início</Link>
          <Link to="/simulacoes">Simulações</Link>
          <Link to="/login">Login</Link>
        </nav>
      </header>

      <main className="ez-main">
        <section className="ez-hero ez-noprint">
          <span className="ez-kicker">
            <Sparkles /> FERRAMENTA GRÁTIS DA WS
          </span>
          <h1>
            Monte a escala 5x2 <em>da sua empresa.</em>
          </h1>
          <p>Coloque o horário e a equipe. As folgas já vêm distribuídas: clique num dia do documento para trocar e baixe pronto para assinar.</p>
        </section>

        <div className="ez-work">
          <aside className="ez-painel ez-noprint" aria-label="Configurar escala">
            <section className="ez-bloco">
              <h2>
                <span>1</span> Horário
              </h2>
              <div className="ez-rotulo">Dias de funcionamento</div>
              <div className="ez-dias" role="group" aria-label="Dias de funcionamento">
                {DIAS_LETRA.map((l, d) => (
                  <button
                    key={d}
                    type="button"
                    className={doc.diasAbertos[d] ? 'is-on' : undefined}
                    aria-pressed={doc.diasAbertos[d]}
                    aria-label={DIAS_LONGOS[d]}
                    onClick={() => alternarDia(d)}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <div className="ez-horas">
                <label className="ez-campo">
                  <span>Entrada</span>
                  <input type="time" value={doc.entrada} onChange={(e) => mudar({ entrada: e.target.value })} />
                </label>
                <label className="ez-campo">
                  <span>Saída</span>
                  <input type="time" value={doc.saida} onChange={(e) => mudar({ saida: e.target.value })} />
                </label>
                <label className="ez-campo">
                  <span>Intervalo das</span>
                  <input type="time" value={doc.saidaIntervalo} onChange={(e) => mudar({ saidaIntervalo: e.target.value })} />
                </label>
                <label className="ez-campo">
                  <span>às</span>
                  <input type="time" value={doc.voltaIntervalo} onChange={(e) => mudar({ voltaIntervalo: e.target.value })} />
                </label>
              </div>
              <p className={`ez-jornada${trabalho * 5 > 42 * 60 ? ' is-erro' : ''}`}>
                <strong>{duracao(trabalho)}</strong> por dia · <strong>{duracao(trabalho * 5)}</strong> por semana
                {intervalo > 0 && <small> · intervalo de {duracao(intervalo)}</small>}
              </p>
              <label className="ez-campo">
                <span>Vale a partir de</span>
                <input type="date" value={doc.vigencia} onChange={(e) => mudar({ vigencia: e.target.value })} />
              </label>
            </section>

            <section className="ez-bloco">
              <h2>
                <span>2</span> Equipe <small>{doc.funcionarios.length}</small>
              </h2>
              <datalist id="ez-setores">
                {setores.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <datalist id="ez-funcoes">
                {funcoes.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <ol className="ez-equipe">
                {doc.funcionarios.map((f, i) => {
                  const n = contarFolgas(f);
                  return (
                    <li key={f.id}>
                      <div className="ez-equipe-linha">
                        <input
                          className="ez-nome"
                          value={f.nome}
                          placeholder={`Funcionário ${i + 1}`}
                          aria-label={`Nome do funcionário ${i + 1}`}
                          onChange={(e) => mudarFunc(f.id, { nome: e.target.value })}
                        />
                        <button type="button" className="ez-remover" aria-label="Remover funcionário" onClick={() => remover(f.id)}>
                          <Trash2 />
                        </button>
                      </div>
                      <div className="ez-equipe-linha">
                        <input value={f.funcao} placeholder="Função" list="ez-funcoes" aria-label="Função" onChange={(e) => mudarFunc(f.id, { funcao: e.target.value })} />
                        <input value={f.setor} placeholder="Setor (opcional)" list="ez-setores" aria-label="Setor" onChange={(e) => mudarFunc(f.id, { setor: e.target.value })} />
                      </div>
                      <div className="ez-folgas" role="group" aria-label="Folgas">
                        {DIAS_LETRA.map((l, d) => (
                          <button
                            key={d}
                            type="button"
                            className={f.folgas[d] ? 'is-folga' : undefined}
                            aria-pressed={f.folgas[d]}
                            aria-label={`${DIAS_LONGOS[d]}: ${f.folgas[d] ? 'folga' : 'trabalha'}`}
                            onClick={() => alternar(f.id, d)}
                          >
                            {l}
                          </button>
                        ))}
                        <span className={n === 2 ? 'is-ok' : n < 2 ? 'is-erro' : 'is-atencao'}>
                          {n} folga{n === 1 ? '' : 's'}
                        </span>
                      </div>
                      <details className="ez-obs" open={!!f.obs || undefined}>
                        <summary>Horário ou local diferente?</summary>
                        <input value={f.obs} placeholder="Ex.: 08h–12h e 13h–17h24 · Arapiraca" onChange={(e) => mudarFunc(f.id, { obs: e.target.value })} />
                      </details>
                    </li>
                  );
                })}
              </ol>
              <div className="ez-equipe-acoes">
                <button type="button" className="ez-btn is-gold" onClick={adicionar}>
                  <Plus /> Adicionar funcionário
                </button>
                <button type="button" className="ez-btn is-linha" onClick={() => setDoc((d) => sugerirFolgas(d))}>
                  <Wand2 /> Redistribuir folgas
                </button>
              </div>
            </section>
          </aside>

          <section className="ez-folha" aria-label="Documento">
            <div className="ez-barra ez-noprint">
              <div className={`ez-status ${erros ? 'is-erro' : atencoes ? 'is-atencao' : 'is-ok'}`}>
                {erros ? <XCircle /> : atencoes ? <AlertTriangle /> : <CheckCircle2 />}
                {erros ? `${erros} problema${erros > 1 ? 's' : ''} na escala` : atencoes ? 'Dentro das regras, com atenção' : 'Dentro das regras'}
              </div>
              <div className="ez-barra-acoes">
                <button type="button" className="ez-btn is-escuro" onClick={() => window.print()}>
                  <Download /> Baixar PDF
                </button>
                <button type="button" className="ez-btn is-gold" onClick={() => setLeadAberto(true)}>
                  <MessageCircle /> Diagnóstico grátis
                </button>
              </div>
            </div>
            {problemas.length > 0 && (
              <ul className="ez-avisos ez-noprint">
                {problemas.map((a, i) => (
                  <li key={i} className={`is-${a.nivel}`}>
                    <IconeAviso nivel={a.nivel} />
                    {a.texto}
                  </li>
                ))}
              </ul>
            )}
            <div className="ez-palco" ref={palcoRef}>
              <div className="ez-papel-wrap" style={{ height: altura * escala }}>
                <div className="ez-papel" ref={papelRef} style={{ transform: `scale(${escala})` }}>
                  <Documento doc={doc} onToggle={alternar} onField={mudar} onFuncionario={mudarFunc} />
                </div>
              </div>
            </div>
            <p className="ez-dica ez-noprint">
              Clique em <b>Trabalha</b> ou <b>Folga</b> para trocar. O nome da empresa, os nomes e as funções também dá para editar direto no documento.
            </p>
          </section>
        </div>
      </main>

      {leadAberto && <LeadModal doc={doc} onClose={() => setLeadAberto(false)} />}
      <div className="ez-noprint">
        <PublicSiteFooter />
      </div>
    </div>
  );
}
