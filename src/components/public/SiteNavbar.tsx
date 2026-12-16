import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, UserRound, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import '@/styles/home-preview.css';
import '@/styles/site-promo.css';

const FAIXA_CHAVE = 'ws-faixa-escala-5x2-fechada';
const faixaFechada = () => {
  try { return window.localStorage.getItem(FAIXA_CHAVE) === '1'; } catch { return false; }
};

const LINKS = [
  { id: 'servicos', rotulo: 'SERVIÇOS' },
  { id: 'escala', rotulo: 'ESCALA 5X2' },
  { id: 'conteudos', rotulo: 'CONTEÚDOS' },
  { id: 'escritorio', rotulo: 'ESCRITÓRIO' },
  { id: 'duvidas', rotulo: 'DÚVIDAS' },
];

/** Barra de navegação do site público. Na home os links rolam a página; fora dela voltam para a home. */
export default function SiteNavbar({ naHome = false, ativo, faixa = false }: { naHome?: boolean; ativo?: string; faixa?: boolean }) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mostrarFaixa, setMostrarFaixa] = useState(() => faixa && !faixaFechada());
  const fecharFaixa = () => {
    setMostrarFaixa(false);
    try { window.localStorage.setItem(FAIXA_CHAVE, '1'); } catch { /* sem armazenamento: só fecha nesta visita */ }
  };
  const fechar = () => setMenuOpen(false);
  const destino = (id: string) => (naHome ? `#${id}` : id === 'escala' ? '/escala-5x2' : `/#${id}`);

  return (
    <>
    {mostrarFaixa && (
      <div className="ws-faixa" role="region" aria-label="Novidade: escala 5x2 grátis">
        <a className="ws-faixa-link" href="/escala-5x2?utm_source=site&utm_medium=faixa">
          <span className="ws-faixa-selo"><i aria-hidden="true" /> GRÁTIS</span>
          <span className="ws-faixa-texto">
            <strong>A 6x1 acabou.</strong> Monte a escala 5x2 da sua empresa em 2 minutos, sem cadastro.
          </span>
          <span className="ws-faixa-cta">Montar agora <ArrowRight aria-hidden="true" /></span>
        </a>
        <button className="ws-faixa-fechar" type="button" onClick={fecharFaixa} aria-label="Fechar aviso">
          <X aria-hidden="true" />
        </button>
      </div>
    )}
    <header className={`preview-navbar-wrap${mostrarFaixa ? ' com-faixa' : ''}`}>
      <nav className="preview-navbar" aria-label="Navegação principal">
        {naHome ? (
          <a className="preview-brand" href="#inicio" aria-label="WS Gestão Contábil — início">
            <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
          </a>
        ) : (
          <Link className="preview-brand" to="/" aria-label="WS Gestão Contábil — início">
            <img src="/assets/ws-logo.png" alt="WS Gestão Contábil" />
          </Link>
        )}
        <button
          className="preview-mobile-toggle"
          type="button"
          aria-label="Abrir menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
        <div className={`preview-nav-links ${menuOpen ? 'is-open' : ''}`}>
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={destino(l.id)}
              onClick={fechar}
              className={[ativo === l.id ? 'is-active' : '', l.id === 'escala' ? 'ws-nav-destaque' : ''].filter(Boolean).join(' ') || undefined}
              aria-current={ativo === l.id ? 'page' : undefined}
            >
              {l.rotulo}
              {l.id === 'escala' && <span className="ws-nav-gratis" aria-label="grátis">GRÁTIS</span>}
            </a>
          ))}
          {user ? (
            <Link className="preview-login" to="/dashboard">
              <UserRound size={19} /> MINHA CONTA
            </Link>
          ) : (
            <Link className="preview-login" to="/login">
              <UserRound size={19} /> LOGIN
            </Link>
          )}
        </div>
      </nav>
    </header>
    </>
  );
}
