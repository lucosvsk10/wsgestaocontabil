export const WS_WHATSAPP = '5582999324884';
export const WS_INSTAGRAM = '@wsgestao.contabil';

export const whatsappCom = (texto: string) => `https://wa.me/${WS_WHATSAPP}?text=${encodeURIComponent(texto)}`;

export const WHATSAPP_AJUDA_ESCALA = whatsappCom(
  'Olá! Vim pelo site da WS e quero ajuda para montar a escala 5x2 da minha empresa.',
);
