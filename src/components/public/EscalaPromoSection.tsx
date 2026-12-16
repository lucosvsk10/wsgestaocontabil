import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import {
  ABERTURAS,
  Abertura,
  DIAS_LETRA,
  docRapido,
  linkEscala,
  PESSOAS_MAX,
  PESSOAS_MIN,
} from '@/lib/escala/escalaSemanal';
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

  return (
    <section id="escala" className="escala-promo preview-section" aria-labelledby="escala-promo-title">
      <div className="escala-promo-copy">
        <span className="escala-promo-eyebrow">FERRAMENTA GRÁTIS · ESCALA 5X2</span>
        <h2 id="escala-promo-title">
          A 6X1 ACABOU.
          <br />
          <strong>MONTE A ESCALA NOVA EM 2 MINUTOS.</strong>
        </h2>
        <p>
          Diga quantas pessoas trabalham e em que dias a empresa abre. O gerador distribui as duas
          folgas de cada um e entrega o documento pronto para imprimir e assinar.
        </p>
        <ul>
          <li>
            <Check aria-hidden="true" /> 2 folgas por semana e até 42 horas
          </li>
          <li>
            <Check aria-hidden="true" /> Nenhum dia aberto fica sem gente
          </li>
          <li>
            <Check aria-hidden="true" /> PDF no modelo que a WS entrega aos clientes
          </li>
        </ul>
      </div>

      <div className="escala-promo-card">
        <div className="escala-promo-controls">
          <div className="escala-promo-field">
            <span>Quantas pessoas?</span>
            <div className="escala-promo-stepper">
              <button
                type="button"
                aria-label="Menos uma pessoa"
                onClick={() => mudar(-1)}
                disabled={pessoas <= PESSOAS_MIN}
              >
                <Minus />
              </button>
              <output aria-live="polite">{pessoas}</output>
              <button
                type="button"
                aria-label="Mais uma pessoa"
                onClick={() => mudar(1)}
                disabled={pessoas >= PESSOAS_MAX}
              >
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
            <small>Prévia · você coloca os nomes no próximo passo</small>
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
                      <span
                        className={
                          !doc.diasAbertos[d] ? 'is-closed' : folga ? 'is-off' : 'is-work'
                        }
                      >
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
            Cada pessoa: 5 dias de 8h24 · 42h por semana · 2 folgas
            {Number.isFinite(cobertura) && cobertura > 0 && (
              <>
                {' '}
                · mínimo de {cobertura} {cobertura === 1 ? 'pessoa' : 'pessoas'} por dia
              </>
            )}
          </p>
        </div>

        <Link className="escala-promo-cta" to={linkEscala(pessoas, abertura)}>
          COLOCAR OS NOMES E BAIXAR <ArrowRight />
        </Link>
        <a className="escala-promo-help" href="https://wa.me/5582999324884" target="_blank" rel="noreferrer">
          Prefere que a WS monte para você? Fale no WhatsApp
        </a>
      </div>
    </section>
  );
}
