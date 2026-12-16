import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const builtTemplate = await readFile(path.join(dist, 'index.html'), 'utf8');
const template = builtTemplate
  .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
  .replace(/ 'sha256-[^']+'/g, '');
const guides = JSON.parse(await readFile(path.join(root, 'src', 'content', 'business-guides.json'), 'utf8'));
const site = 'https://wsgestaocontabil.com';
const buildDate = '2026-09-08';
const escalaDate = '2026-12-16';
const absoluto = (url) => (url.startsWith('/') ? `${site}${url}` : url);
const dataBr = (iso) => iso.split('-').reverse().join('/');
const defaultRobots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
const escapePattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const setTitle = (html, title) => html.replace(/<title>.*?<\/title>/i, () => `<title>${escapeHtml(title)}</title>`);
const setMeta = (html, attribute, key, value) => {
  const expression = new RegExp(`<meta\\s+${attribute}=["']${escapePattern(key)}["']\\s+content=["'][^"']*["']\\s*\\/?>`, 'i');
  const tag = `<meta ${attribute}="${escapeHtml(key)}" content="${escapeHtml(value)}" />`;
  return expression.test(html) ? html.replace(expression, () => tag) : html.replace('</head>', () => `    ${tag}\n  </head>`);
};
const setCanonical = (html, canonical) => {
  const tag = `<link rel="canonical" href="${escapeHtml(canonical)}" />`;
  return /<link\s+rel=["']canonical["'][^>]*>/i.test(html)
    ? html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, () => tag)
    : html.replace('</head>', () => `    ${tag}\n  </head>`);
};
const addStructuredData = (html, data) => {
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const hash = createHash('sha256').update(json).digest('base64');
  return html
    .replace("script-src 'self';", () => `script-src 'self' 'sha256-${hash}';`)
    .replace('</head>', () => `    <script type="application/ld+json">${json}</script>\n  </head>`);
};
const applyMetadata = (html, { title, description, canonical, robots = defaultRobots, type = 'website', image, imageAlt }) => {
  let output = setTitle(html, title);
  output = setMeta(output, 'name', 'description', description);
  output = setMeta(output, 'name', 'robots', robots);
  output = setCanonical(output, canonical);
  output = setMeta(output, 'property', 'og:locale', 'pt_BR');
  output = setMeta(output, 'property', 'og:type', type);
  output = setMeta(output, 'property', 'og:site_name', 'WS Gestão Contábil');
  output = setMeta(output, 'property', 'og:title', title);
  output = setMeta(output, 'property', 'og:description', description);
  output = setMeta(output, 'property', 'og:url', canonical);
  output = setMeta(output, 'name', 'twitter:card', image ? 'summary_large_image' : 'summary');
  output = setMeta(output, 'name', 'twitter:title', title);
  output = setMeta(output, 'name', 'twitter:description', description);
  if (image) {
    output = setMeta(output, 'property', 'og:image', image);
    output = setMeta(output, 'property', 'og:image:alt', imageAlt || title);
    output = setMeta(output, 'name', 'twitter:image', image);
  }
  return output;
};
const writeRoute = async (route, html) => {
  const output = path.join(dist, ...route.split('/').filter(Boolean));
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'index.html'), html);
};

const organizationId = `${site}/#organization`;
const organization = {
  '@type': 'Organization',
  '@id': organizationId,
  name: 'WS Gestão Contábil',
  legalName: 'Wilson de Souza Costa',
  taxID: '41.346.581/0001-03',
  url: `${site}/`,
  logo: `${site}/assets/ws-logo.png`,
  image: `${site}/assets/ws-contador.webp`,
  email: 'contabilie2010@hotmail.com',
  telephone: '+55 82 99932-4884',
  sameAs: ['https://www.instagram.com/contador.ws/'],
};
const localUnits = [
  {
    '@type': 'AccountingService',
    '@id': `${site}/#major-isidoro`,
    name: 'WS Gestão Contábil — Major Isidoro',
    parentOrganization: { '@id': organizationId },
    url: `${site}/`,
    telephone: '+55 82 99932-4884',
    priceRange: '$$',
    areaServed: ['Major Isidoro', 'Sertão de Alagoas'],
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '17:00' }],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Loteamento Terra do Leite, 29, Quadra 1, Centro',
      addressLocality: 'Major Isidoro',
      addressRegion: 'AL',
      postalCode: '57580-000',
      addressCountry: 'BR',
    },
  },
  {
    '@type': 'AccountingService',
    '@id': `${site}/#palmeira-dos-indios`,
    name: 'WS Gestão Contábil — Palmeira dos Índios',
    parentOrganization: { '@id': organizationId },
    url: `${site}/`,
    telephone: '+55 82 99932-4884',
    priceRange: '$$',
    areaServed: ['Palmeira dos Índios', 'Agreste de Alagoas'],
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '17:00' }],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Av. Muniz Falcão, 381, Premier Office, Sala 12, São Luiz - Centro',
      addressLocality: 'Palmeira dos Índios',
      addressRegion: 'AL',
      postalCode: '57602-490',
      addressCountry: 'BR',
    },
  },
];

const rootStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    organization,
    ...localUnits,
    {
      '@type': 'WebSite',
      '@id': `${site}/#website`,
      url: `${site}/`,
      name: 'WS Gestão Contábil',
      inLanguage: 'pt-BR',
      publisher: { '@id': organizationId },
    },
  ],
};
await writeFile(path.join(dist, 'index.html'), addStructuredData(template, rootStructuredData));

const hubCanonical = `${site}/guias`;
const hubTitle = 'Guias para abrir e administrar uma empresa | WS Gestão Contábil';
const hubDescription = 'Guias práticos sobre abertura de empresa, custos, fluxo de caixa e organização financeira para empreendedores e gestores.';
const hubStaticContent = `<main style="max-width:1180px;margin:70px auto;padding:24px;color:#f5f0e3;font-family:Arial,sans-serif"><header><p>Conhecimento para empresas</p><h1>Guias práticos para começar e administrar melhor</h1><p>${escapeHtml(hubDescription)}</p></header><section>${guides.map((guide) => `<article><h2><a href="/guias/${escapeHtml(guide.slug)}">${escapeHtml(guide.title)}</a></h2><p>${escapeHtml(guide.description)}</p><p>${escapeHtml(guide.readingTime)}</p></article>`).join('')}</section></main>`;
let hubHtml = applyMetadata(template, { title: hubTitle, description: hubDescription, canonical: hubCanonical });
hubHtml = addStructuredData(hubHtml, {
  '@context': 'https://schema.org',
  '@graph': [
    organization,
    {
      '@type': 'CollectionPage',
      '@id': `${hubCanonical}/#page`,
      url: hubCanonical,
      name: hubTitle,
      description: hubDescription,
      inLanguage: 'pt-BR',
      isPartOf: { '@id': `${site}/#website` },
      about: { '@id': organizationId },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Guias', item: hubCanonical },
      ],
    },
    {
      '@type': 'ItemList',
      itemListElement: guides.map((guide, index) => ({ '@type': 'ListItem', position: index + 1, url: `${site}/guias/${guide.slug}`, name: guide.title })),
    },
  ],
});
hubHtml = hubHtml.replace('<div id="root"></div>', () => `<div id="root">${hubStaticContent}</div>`);
await writeRoute('/guias', hubHtml);

for (const guide of guides) {
  const canonical = `${site}/guias/${guide.slug}`;
  const title = `${guide.title} | WS Gestão Contábil`;
  const staticArticle = `<article style="max-width:800px;margin:80px auto;padding:24px;color:#f5f0e3;font-family:Arial,sans-serif"><nav><a href="/">Início</a> · <a href="/guias">Guias</a></nav><p>${escapeHtml(guide.eyebrow)}</p><h1>${escapeHtml(guide.title)}</h1><p>${escapeHtml(guide.description)}</p><p>Publicado em ${dataBr(guide.publishedAt || buildDate)} · ${escapeHtml(guide.readingTime)}</p><img src="${escapeHtml(guide.heroImage)}" alt="${escapeHtml(guide.heroImageAlt)}" width="1600" height="900"><p>${escapeHtml(guide.intro)}</p>${guide.sections.map((section, index) => `<section><h2>${escapeHtml(section.title)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}${index === 0 ? `<img src="${escapeHtml(guide.contentImage)}" alt="${escapeHtml(guide.contentImageAlt)}" width="1260" height="750">` : ''}${index === 1 ? `<aside><h3>${escapeHtml(guide.ctaTitle)}</h3><p>${escapeHtml(guide.ctaText)}</p><a href="${escapeHtml(guide.ctaHref || 'https://wa.me/5582999324884')}">${escapeHtml(guide.ctaLabel || 'Conversar com um especialista')}</a></aside>` : ''}</section>`).join('')}<section><h2>Checklist para colocar em prática</h2><ul>${guide.checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section><p>Fonte: <a href="${escapeHtml(guide.sourceUrl)}">${escapeHtml(guide.sourceLabel)}</a></p><p><a href="/guias">Conheça outros guias para empresas</a></p></article>`;
  let html = applyMetadata(template, { title, description: guide.description, canonical, type: 'article', image: absoluto(guide.heroImage), imageAlt: guide.heroImageAlt });
  html = addStructuredData(html, {
    '@context': 'https://schema.org',
    '@graph': [
      organization,
      {
        '@type': 'Article',
        '@id': `${canonical}/#article`,
        headline: guide.title,
        description: guide.description,
        image: [absoluto(guide.heroImage), absoluto(guide.contentImage)],
        datePublished: guide.publishedAt || buildDate,
        dateModified: guide.publishedAt || buildDate,
        inLanguage: 'pt-BR',
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
        author: { '@id': organizationId },
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: 'Guias', item: hubCanonical },
          { '@type': 'ListItem', position: 3, name: guide.title, item: canonical },
        ],
      },
    ],
  });
  html = html.replace('<div id="root"></div>', () => `<div id="root">${staticArticle}</div>`);
  await writeRoute(`/guias/${guide.slug}`, html);
}

const issuerCanonical = `${site}/emissor-fiscal`;
const issuerTitle = 'Emissor Fiscal WS: NF-e, NFC-e, NFS-e, CT-e e MDF-e';
const issuerDescription = 'Emita e gerencie documentos fiscais em um só lugar. Conheça o Emissor Fiscal WS, seus recursos e planos mensal e anual.';
const issuerStaticContent = `<main style="max-width:1050px;margin:70px auto;padding:24px;color:#f5f0e3;font-family:Arial,sans-serif"><nav><a href="/">Início</a> · <a href="/guias">Guias</a></nav><header><p>Emissor Fiscal WS</p><h1>Emita documentos fiscais com menos etapas</h1><p>${escapeHtml(issuerDescription)}</p><p><a href="#planos">Conheça os planos</a> · <a href="https://wa.me/5582999324884">Fale com a WS</a></p></header><section><h2>Documentos e recursos</h2><p>Emissão de NF-e, NFC-e, NFS-e, CT-e e MDF-e, cadastro de clientes, produtos e serviços, histórico de emissões, configuração fiscal, certificado A1 e relatórios operacionais.</p></section><section id="planos"><h2>Planos</h2><article><h3>Mensal</h3><p>R$ 39,90 por mês.</p></article><article><h3>Anual</h3><p>R$ 399,00 por ano, equivalente a R$ 33,25 por mês.</p></article><p><a href="/login">Começar agora</a></p></section></main>`;
// A rota redireciona para a home: a página fica fora do índice e do sitemap.
let issuerHtml = applyMetadata(template, { title: issuerTitle, description: issuerDescription, canonical: `${site}/`, robots: 'noindex, follow' });
issuerHtml = addStructuredData(issuerHtml, {
  '@context': 'https://schema.org',
  '@graph': [
    organization,
    {
      '@type': 'SoftwareApplication',
      '@id': `${issuerCanonical}/#software`,
      name: 'Emissor Fiscal WS',
      url: issuerCanonical,
      description: issuerDescription,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'pt-BR',
      publisher: { '@id': organizationId },
      offers: [
        { '@type': 'Offer', name: 'Plano mensal', price: '39.90', priceCurrency: 'BRL', url: `${issuerCanonical}#precos`, availability: 'https://schema.org/InStock' },
        { '@type': 'Offer', name: 'Plano anual', price: '399.00', priceCurrency: 'BRL', url: `${issuerCanonical}#precos`, availability: 'https://schema.org/InStock' },
      ],
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Emissor Fiscal WS', item: issuerCanonical },
      ],
    },
  ],
});
issuerHtml = issuerHtml.replace('<div id="root"></div>', () => `<div id="root">${issuerStaticContent}</div>`);
await writeRoute('/emissor-fiscal', issuerHtml);

for (const route of ['/home-preview', '/nova-home']) {
  const previewHtml = applyMetadata(template, {
    title: 'Prévia da nova página | WS Gestão Contábil',
    description: 'Ambiente de pré-visualização da nova página da WS Gestão Contábil.',
    canonical: `${site}${route}`,
    robots: 'noindex, nofollow, noarchive',
  });
  await writeRoute(route, previewHtml);
}

const escalaCanonical = `${site}/escala-5x2`;
const escalaTitle = 'Escala 5x2 grátis: gerador online da nova escala (42h) | WS';
const escalaDescription = 'Monte a escala 5x2 da sua empresa grátis e sem cadastro: 2 folgas por semana, até 42h, rodízio de domingo e PDF pronto para imprimir e assinar.';
const guia5x2 = guides.find((guide) => guide.slug === 'escala-5x2-fim-da-6x1-o-que-muda');
const escalaFaq = [
  ['A escala 6x1 acabou mesmo?', 'Sim. A Emenda Constitucional 141, publicada em 16/10/2026, garantiu 2 dias de repouso remunerado por semana. A regra vale desde 16/12/2026, inclusive para contratos que já existiam.'],
  ['As duas folgas precisam ser no sábado e no domingo?', 'Não. As folgas podem cair em outros dias e não precisam ser seguidas. Uma delas deve ser, de preferência, no domingo: no comércio, pelo menos uma vez a cada 3 semanas; nas demais atividades, a cada 4.'],
  ['Quantas horas por dia o funcionário pode trabalhar na escala 5x2?', 'Até 42 horas por semana desde 16/12/2026, o que dá 8h24 em 5 dias. Uma liminar do STF de 12/11/2026 permite os 24 minutos sem hora extra até 15/12/2027, mesmo sem acordo coletivo. A partir de 16/12/2027 o limite é de 40 horas, 8 horas por dia.'],
  ['Posso diminuir o salário por causa da jornada menor?', 'Não. A emenda proíbe qualquer redução de salário, nominal ou proporcional, inclusive do piso da categoria.'],
  ['O gerador de escala 5x2 é grátis?', 'Sim, é grátis e sem cadastro. Você informa a equipe, os dias e o horário, ajusta as folgas e baixa o PDF pronto para imprimir e assinar.'],
];
const escalaStaticContent = `<main style="max-width:1050px;margin:70px auto;padding:24px;color:#f5f0e3;font-family:Arial,sans-serif"><nav><a href="/">Início</a> · <a href="/guias">Guias</a></nav><h1>Gerador de escala 5x2 grátis</h1><p>${escapeHtml(escalaDescription)}</p><ol><li>Quantas pessoas trabalham na empresa</li><li>Em que dias a empresa abre</li><li>Horário do expediente</li><li>Nomes da equipe (ou importe do relógio de ponto)</li><li>Escala pronta com as folgas distribuídas</li></ol><h2>Escala 5x2: o que mudou com o fim da 6x1</h2><ul><li>2 folgas remuneradas por semana, uma de preferência no domingo</li><li>Jornada máxima de 42 horas desde 16/12/2026</li><li>40 horas a partir de 16/12/2027, sem redução de salário</li></ul>${escalaFaq.map(([q, r]) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(r)}</p>`).join('')}${guia5x2 ? `<p><a href="/guias/${guia5x2.slug}">${escapeHtml(guia5x2.title)}</a></p>` : ''}<p><a href="/guias/modelos-de-escala-5x2">Modelos de escala 5x2 prontos</a></p><p><a href="https://wa.me/5582999324884">Fale com a WS Gestão Contábil</a></p></main>`;
let escalaHtml = applyMetadata(template, { title: escalaTitle, description: escalaDescription, canonical: escalaCanonical, image: `${site}/assets/guias/escala-5x2-capa.webp`, imageAlt: 'Escala 5x2: cinco dias de trabalho e duas folgas' });
escalaHtml = addStructuredData(escalaHtml, {
  '@context': 'https://schema.org',
  '@graph': [
    organization,
    {
      '@type': 'WebApplication',
      '@id': `${escalaCanonical}/#app`,
      name: 'Gerador de escala 5x2 grátis — WS Gestão Contábil',
      alternateName: ['Gerador de escala 5x2', 'Escala 5x2 online', 'Planilha de escala 5x2'],
      url: escalaCanonical,
      description: escalaDescription,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'pt-BR',
      isAccessibleForFree: true,
      image: `${site}/assets/guias/escala-5x2-gerador.webp`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
      featureList: ['2 folgas por semana para cada funcionário', 'Controle do limite de 42 horas', 'Importação de nomes do espelho de ponto', 'PDF pronto para imprimir e assinar'],
      publisher: { '@id': organizationId },
    },
    {
      '@type': 'FAQPage',
      '@id': `${escalaCanonical}/#faq`,
      mainEntity: escalaFaq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Início', item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: 'Gerador de escala 5x2', item: escalaCanonical },
      ],
    },
  ],
});
escalaHtml = escalaHtml.replace('<div id="root"></div>', () => `<div id="root">${escalaStaticContent}</div>`);
await writeRoute('/escala-5x2', escalaHtml);

await writeFile(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /app/\nDisallow: /client/\nDisallow: /dashboard\nDisallow: /checkout/\n\nSitemap: ${site}/sitemap.xml\n`);
const ultimaData = guides.reduce((maior, guide) => ((guide.publishedAt || buildDate) > maior ? guide.publishedAt : maior), escalaDate);
const sitemapUrls = [
  ['/', escalaDate],
  ['/escala-5x2', escalaDate],
  ['/guias', ultimaData],
  ...guides.map((guide) => [`/guias/${guide.slug}`, guide.publishedAt || buildDate]),
];
await writeFile(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map(([route, data]) => `  <url>\n    <loc>${site}${route}</loc>\n    <lastmod>${data}</lastmod>\n  </url>`).join('\n')}\n</urlset>\n`);
