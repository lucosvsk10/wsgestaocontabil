import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import {
  ABERTURAS,
  Abertura,
  DIAS_LETRA,
  docRapido,
  linkEscala,
  PESSOAS_MAX,
  PESSOAS_MIN,
} from '@/lib/escala/escalaSemanal';
import { WHATSAPP_AJUDA_ESCALA } from '@/lib/escala/contato';
import '@/styles/escala-promo.css';

const LINHAS_VISIVEIS = 6;

export default function EscalaPromoSection() {
  const [pessoas, setPessoas] = useState(3);
  const [abertura, setAbertura] = useState<Abertura>('seg-sab');
  const doc = useMemo(() => docRapido(pessoas, abertura), [pessoas, abertura]);

  const cobertura = doc.diasAbertos
    .map((aberto, d) => (aberto ? doc.funcionarios.filter((f) => !f.folgas[d]).length : Infinity))
    .reduce((a, b) => Math.min(a, b), Infinity);
  const visiveis = doc.funcionarios.slice(0, LINHAS_VISIVEIS);
  const resto = doc.funcionarios.length - visiveis.length;
  const mudar = (delta: number) =>
    setPessoas((n) => Math.min(PESSOAS_MAX, Math.max(PESSOAS_MIN, n + delta)));
  const link = linkEscala(pessoas, abertura);

  return (
    <section id="escala" className="escala-promo preview-section" aria-labelledby="escala-promo-title">
      <div className="preview-services-heading escala-promo-heading">
        <h2 id="escala-promo-title">
          ESCALA 5X2
          <br />
          GRÁTIS
        </h2>
        <div className="preview-other-service">
          <p>Prefere que a WS monte?</p>
          <a href={WHATSAPP_AJUDA_ESCALA} target="_blank" rel="noreferrer">
            CLIQUE AQUI
          </a>
        </div>
      </div>

      <div className="escala-promo-body">
        <div className="escala-promo-copy">
          <p className="escala-promo-statement">
            A 6x1 acabou. <strong>A escala nova da sua empresa sai pronta em 2 minutos.</strong>
          </p>
          <p className="escala-promo-text">
            Diga quantas pessoas trabalham e em que dias a empresa abre. As folgas saem distribuídas e o
            documento fica pronto para imprimir, assinar e pendurar no mural.
          </p>
          <dl className="escala-promo-facts">
            <div>
              <dt>2</dt>
              <dd>folgas por semana para cada pessoa</dd>
            </div>
            <div>
              <dt>42h</dt>
              <dd>no máximo por semana, já conferido</dd>
            </div>
            <div>
              <dt>PDF</dt>
              <dd>pronto para imprimir e assinar</dd>
            </div>
          </dl>
          <Link className="escala-promo-open" to="/escala-5x2">
            ABRIR O GERADOR DE ESCALA <ArrowRight />
          </Link>
        </div>

        <div className="escala-promo-card">
          <div className="escala-promo-card-head">
            <h3>
              Teste agora <strong>gratuitamente</strong>
            </h3>
            <p>Sua escala em 2 cliques</p>
          </div>
          <div className="escala-promo-controls">
            <div className="escala-promo-field">
              <span>Quantas pessoas?</span>
              <div className="escala-promo-stepper">
                <button type="button" aria-label="Menos uma pessoa" onClick={() => mudar(-1)} disabled={pessoas <= PESSOAS_MIN}>
                  <Minus />
                </button>
                <output aria-live="polite">{pessoas}</output>
                <button type="button" aria-label="Mais uma pessoa" onClick={() => mudar(1)} disabled={pessoas >= PESSOAS_MAX}>
                  <Plus />
                </button>
              </div>
            </div>
            <div className="escala-promo-field">
              <span>A empresa abre</span>
              <div className="escala-promo-segments" role="radiogroup" aria-label="Dias de funcionamento">
                {ABERTURAS.map((a) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={abertura === a.valor}
                    className={abertura === a.valor ? 'is-on' : undefined}
                    key={a.valor}
                    onClick={() => setAbertura(a.valor)}
                  >
                    {a.rotulo}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="escala-promo-paper" aria-label="Prévia da escala">
            <div className="escala-promo-paper-head">
              <strong>ESCALA DE TRABALHO SEMANAL</strong>
              <small>prévia</small>
            </div>
            <table>
              <thead>
                <tr>
                  <th scope="col">Funcionário</th>
                  {DIAS_LETRA.map((l, d) => (
                    <th scope="col" key={d} className={doc.diasAbertos[d] ? undefined : 'is-closed'}>
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visiveis.map((f, i) => (
                  <tr key={f.id}>
                    <th scope="row">Pessoa {i + 1}</th>
                    {f.folgas.map((folga, d) => (
                      <td key={d}>
                        <span className={!doc.diasAbertos[d] ? 'is-closed' : folga ? 'is-off' : 'is-work'}>
                          {!doc.diasAbertos[d] ? '' : folga ? 'Folga' : 'Trab.'}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {resto > 0 && <p className="escala-promo-more">+ {resto} pessoas na escala completa</p>}
            <p className="escala-promo-summary">
              5 dias de 8h24 · 42h por semana · 2 folgas cada
              {Number.isFinite(cobertura) && cobertura > 0 && (
                <> · mínimo de {cobertura} {cobertura === 1 ? 'pessoa' : 'pessoas'} por dia</>
              )}
            </p>
          </div>

          <Link className="escala-promo-cta" to={link}>
            COLOCAR OS NOMES E BAIXAR <ArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}
