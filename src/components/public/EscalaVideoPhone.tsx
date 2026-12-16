import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const VIDEO = '/assets/videos/tutorial-escala-5x2.mp4';
const POSTER = '/assets/videos/tutorial-escala-5x2.jpg';

/** Celular deitado tocando o tutorial do gerador (16:9). Começa mudo, toca só quando aparece na tela. */
export default function EscalaVideoPhone() {
  const ref = useRef<HTMLVideoElement>(null);
  const [mudo, setMudo] = useState(true);

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const alternarSom = () => {
    const v = ref.current;
    if (!v) return;
    const novo = !mudo;
    v.muted = novo;
    if (!novo) {
      v.currentTime = 0;
      v.play().catch(() => undefined);
    }
    setMudo(novo);
  };

  return (
    <figure className="escala-video">
      <div className="escala-video-phone">
        <div className="escala-video-screen">
          <video
            ref={ref}
            src={VIDEO}
            poster={POSTER}
            muted
            loop
            playsInline
            preload="none"
            aria-label="Tutorial: como fazer a escala 5x2 no gerador grátis da WS"
          />
          <button type="button" className="escala-video-som" onClick={alternarSom} aria-pressed={!mudo}>
            {mudo ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
            {mudo ? 'Ouvir com som' : 'Som ligado'}
          </button>
        </div>
      </div>
      <figcaption>Veja como funciona em 30 segundos</figcaption>
    </figure>
  );
}
