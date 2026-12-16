// Gera o PDF (A4 deitado) da escala direto no navegador, sem depender da janela de impressão.
// Funciona no celular; dentro do navegador do Instagram/Facebook o download costuma ser bloqueado,
// então também devolvemos a imagem para a pessoa salvar segurando o dedo nela.

export const emNavegadorDeApp = () =>
  typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|FB_IAB|Messenger|Line\/|TikTok|musical_ly/i.test(navigator.userAgent);

export async function capturarDocumento(el: HTMLElement): Promise<HTMLCanvasElement> {
  const { default: html2canvas } = await import('html2canvas');
  // Estilo de cada campo lido no documento real (na cópia do html2canvas o CSS calculado não é confiável).
  const estilos = [...el.querySelectorAll<HTMLInputElement>('input')].map((i) => {
    const cs = window.getComputedStyle(i);
    return {
      fontFamily: cs.fontFamily, fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: cs.color,
      textAlign: cs.textAlign, letterSpacing: cs.letterSpacing, textTransform: cs.textTransform,
    };
  });
  return html2canvas(el, {
    scale: 2,
    // offsetWidth/Height ignoram o "scale" aplicado ao papel na tela (senão a parte de baixo é cortada).
    width: el.offsetWidth,
    height: el.offsetHeight,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    windowWidth: 1400,
    onclone: (docClone) => {
      // O papel na tela fica encolhido/escondido: na cópia ele volta ao tamanho real.
      docClone.querySelectorAll<HTMLElement>('.ez-folha').forEach((n) => {
        n.style.position = 'static';
        n.style.left = '0';
        n.style.width = 'auto';
      });
      docClone.querySelectorAll<HTMLElement>('.ez-papel').forEach((n) => {
        n.style.transform = 'none';
      });
      docClone.querySelectorAll<HTMLElement>('.ez-papel-wrap').forEach((n) => {
        n.style.height = 'auto';
        n.style.overflow = 'visible';
      });
      // Campos viram texto comum (o html2canvas corta texto de <input>). Nome vazio vira "Pessoa N".
      docClone.querySelectorAll<HTMLInputElement>('.ezdoc input').forEach((i, k) => {
        const texto = i.value || (i.closest('.ezdoc-col-nome') ? i.placeholder : '');
        const st = estilos[k];
        const span = docClone.createElement('span');
        span.textContent = texto || '\u00a0';
        span.style.display = 'block';
        span.style.lineHeight = '1.35';
        if (st) Object.assign(span.style, st);
        i.replaceWith(span);
      });
    },
  });
}

export async function gerarPdf(el: HTMLElement): Promise<{ blob: Blob; imagem: string }> {
  const canvas = await capturarDocumento(el);
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const ratio = canvas.width / canvas.height;
  let w = pw;
  let h = w / ratio;
  if (h > ph) {
    h = ph;
    w = h * ratio;
  }
  const imagem = canvas.toDataURL('image/jpeg', 0.92);
  pdf.addImage(imagem, 'JPEG', (pw - w) / 2, 0, w, h, undefined, 'FAST');
  return { blob: pdf.output('blob'), imagem };
}

export function baixarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
