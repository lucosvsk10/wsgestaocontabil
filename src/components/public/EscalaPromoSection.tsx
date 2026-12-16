import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { WHATSAPP_AJUDA_ESCALA } from '@/lib/escala/contato';
import EscalaVideoPhone from './EscalaVideoPhone';
import '@/styles/escala-promo.css';

export default function EscalaPromoSection() {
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
            TESTE AGORA GRATUITAMENTE <ArrowRight />
          </Link>
        </div>

        <EscalaVideoPhone />
      </div>
    </section>
  );
}
