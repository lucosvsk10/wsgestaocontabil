import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import '@/styles/home-preview.css';

const LINKS = [
  { id: 'servicos', rotulo: 'SERVIÇOS' },
  { id: 'escala', rotulo: 'ESCALA 5X2' },
  { id: 'conteudos', rotulo: 'CONTEÚDOS' },
  { id: 'escritorio', rotulo: 'ESCRITÓRIO' },
  { id: 'duvidas', rotulo: 'DÚVIDAS' },
];

/** Barra de navegação do site público. Na home os links rolam a página; fora dela voltam para a home. */
export default function SiteNavbar({ naHome = false, ativo }: { naHome?: boolean; ativo?: string }) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const fechar = () => setMenuOpen(false);
  const destino = (id: string) => (naHome ? `#${id}` : id === 'escala' ? '/escala-5x2' : `/#${id}`);

  return (
    <header className="preview-navbar-wrap">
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
              className={ativo === l.id ? 'is-active' : undefined}
              aria-current={ativo === l.id ? 'page' : undefined}
            >
              {l.rotulo}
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
  );
}
