/**
 * Radar TCE-RJ — Status do certame, linha do tempo, notícias curadas (2025–2026) e busca ao vivo via RSS
 */

export const CONCURSO_OVERVIEW = {
  orgao: 'Tribunal de Contas do Estado do Rio de Janeiro (TCE-RJ)',
  cargo: 'Auditor de Controle Externo',
  especialidade: 'Ciências Contábeis',
  situacao: 'Orçamento 2027 aprovado · Nova banca em definição',
  vagasTotais: 40,
  vagasContabeis: 10,
  remuneracaoInicial: 'R$ 19.793,26',
  remuneracaoDetalhe: 'Vencimento R$ 9.896,63 + Gratificação 100% + Aux. Alimentação R$ 3.169,72',
  remuneracaoTopo: 'R$ 27.710,56 (índice 2800 + auxílios)',
  bancaStatus: 'Em definição (Cebraspe e FGV cotadas após rescisão com IBFC)',
  previsaoEdital: '2027',
  ultimaAtualizacao: '2026-12-14',
};

export const CONCURSO_MILESTONES = [
  {
    step: 1,
    title: 'Concurso Autorizado',
    detail: '40 vagas autorizadas (10 para Ciências Contábeis)',
    date: '2023',
    status: 'done',
  },
  {
    step: 2,
    title: 'Regulamento Atualizado',
    detail: 'Regras de ingresso e prática profissional atualizadas',
    date: 'Jun/2025',
    status: 'done',
  },
  {
    step: 3,
    title: 'Orçamento 2027 Aprovado',
    detail: 'Conselho Superior aprovou dotação por unanimidade',
    date: 'Out/2026',
    status: 'done',
  },
  {
    step: 4,
    title: 'Definição da Nova Banca',
    detail: 'Processo reiniciado após rescisão com o IBFC',
    date: 'Em andamento',
    status: 'current',
  },
  {
    step: 5,
    title: 'Publicação do Edital',
    detail: 'Aguardando contratação da nova organizadora',
    date: 'Prev. 2027',
    status: 'upcoming',
  },
];

export const OFFICIAL_LINKS = [
  {
    name: 'Portal Oficial TCE-RJ',
    desc: 'Notícias institucionais e concursos',
    url: 'https://www.tcerj.tc.br/',
  },
  {
    name: 'Diário Oficial TCE-RJ',
    desc: 'Atas do Conselho Superior e atos oficiais',
    url: 'https://www.tcerj.tc.br/diario-oficial',
  },
  {
    name: 'Último Edital (Cebraspe 2020)',
    desc: 'Provas, gabaritos e padrão discursiva',
    url: 'https://www.cebraspe.org.br/concursos/tce_rj_20',
  },
  {
    name: 'Acompanhamento Estratégia',
    desc: 'Resumo atualizado do concurso TCE-RJ',
    url: 'https://concursos.estrategia.com/portal/concurso-tce-rj/',
  },
  {
    name: 'Blog Gran Cursos — TCE-RJ',
    desc: 'Cobertura de orçamento e banca',
    url: 'https://blog.grancursosonline.com.br/concurso-tce-rj/',
  },
  {
    name: 'Raio-X 7Fontes (Dez/2026)',
    desc: 'Orçamento 2027, comissão e disciplinas',
    url: 'https://7fontesconcursos.com.br/blog/concurso-tce-rj',
  },
];

export const CURATED_NEWS = [
  {
    id: 'news_2026_12_14_orcamento',
    title: 'Orçamento 2027 aprovado com verba para 40 vagas de Auditor e nova banca em definição',
    summary:
      'Ata do Conselho Superior de Administração confirmou a aprovação unânime da proposta orçamentária de 2027 com recursos para o certame de Auditor de Controle Externo. Comissão reforça cobrança de legislação própria do TCE-RJ, casos concretos e jurisprudência.',
    source: '7Fontes Concursos',
    date: '2026-12-14',
    category: 'Oficial',
    url: 'https://7fontesconcursos.com.br/blog/concurso-tce-rj',
    highlight: true,
  },
  {
    id: 'news_2026_11_09_cebraspe20',
    title: 'Cebraspe publica Edital nº 22 do concurso anterior (TCE-RJ 2020) com inclusão no resultado final',
    summary:
      'Movimentação de atos finais sub judice do certame de 2020, que superou 108 nomeações para as 40 vagas originais — reforçando o histórico de amplo aproveitamento do cadastro de reserva pelo TCE-RJ.',
    source: 'Cebraspe',
    date: '2026-11-09',
    category: 'Oficial',
    url: 'https://www.cebraspe.org.br/concursos/tce_rj_20',
    highlight: false,
  },
  {
    id: 'news_2026_10_14_estrategia',
    title: 'Proposta orçamentária para 2027 inclui dotação para novo edital de Auditor do TCE-RJ',
    summary:
      'Conselheiro Rodrigo Melo do Nascimento destacou em ata publicada no Diário Oficial em 14/10/2026 a "necessidade premente da realização do certame", diante das aposentadorias projetadas até 2027.',
    source: 'Estratégia Concursos',
    date: '2026-10-14',
    category: 'Edital',
    url: 'https://concursos.estrategia.com/portal/concurso-tce-rj/',
    highlight: true,
  },
  {
    id: 'news_2026_10_14_gran',
    title: 'TCE-RJ garante recursos no orçamento de 2027 para novo concurso de Auditor',
    summary:
      'Inclusão no orçamento garante lastro financeiro para a contratação da nova banca organizadora e publicação do edital, mantendo previsão de 10 vagas imediatas para Ciências Contábeis.',
    source: 'Gran Cursos Online',
    date: '2026-10-14',
    category: 'Oficial',
    url: 'https://blog.grancursosonline.com.br/concurso-tce-rj/',
    highlight: false,
  },
  {
    id: 'news_2026_09_29_carreira',
    title: 'Tabela remuneratória 2026: Auditor inicia em R$ 19.793,26 brutos + R$ 3.169,72 de alimentação',
    summary:
      'Levantamento atualizado com dados do Portal da Transparência mostra inicial no índice 2000 de R$ 19.793,26, além de auxílios alimentação, locomoção, saúde e educação, chegando a R$ 27.710,56 no índice 2800.',
    source: 'Guruja Concursos',
    date: '2026-09-29',
    category: 'Carreira',
    url: 'https://guruja.com.br/conhecendo-o-tribunal-de-contas-do-estado-do-rio-de-janeiro/',
    highlight: false,
  },
  {
    id: 'news_2025_11_26_banca',
    title: 'Escolha da banca do TCE-RJ é reiniciada após rescisão do contrato com o IBFC',
    summary:
      'Relatório da comissão apontou falhas na minuta anterior — incluindo uso de normas do TCU no lugar da legislação do TCE-RJ e recusa em cobrar jurisprudência. Cebraspe e FGV despontam como favoritas.',
    source: 'Estratégia Concursos',
    date: '2025-11-26',
    category: 'Banca',
    url: 'https://concursos.estrategia.com/portal/concurso-tce-rj-processo-banca-reiniciado/',
    highlight: false,
  },
  {
    id: 'news_2025_06_02_regulamento',
    title: 'Regulamento atualiza distribuição de vagas e flexibiliza regras de ingresso para Auditor',
    summary:
      'Novo regulamento redistribuiu as 40 vagas autorizadas (com 10 reservadas à especialidade Ciências Contábeis) e atualizou critérios de comprovação de prática profissional.',
    source: 'Folha Dirigida / QConcursos',
    date: '2025-06-02',
    category: 'Edital',
    url: 'https://folha.qconcursos.com/n/concurso-tce-rj-2025-pratica-profissional',
    highlight: false,
  },
];

/**
 * Busca notícias recentes ao vivo sobre o concurso TCE-RJ via proxy interno /api/news
 * com fallback para rss2json em ambiente puramente estático.
 */
export async function fetchLiveTceNews() {
  try {
    const localRes = await fetch('/api/news');
    if (localRes.ok) {
      const payload = await localRes.json();
      if (Array.isArray(payload.items) && payload.items.length > 0) {
        return payload.items;
      }
    }
  } catch {
    // Fallback below
  }

  const rssUrl = encodeURIComponent(
    'https://news.google.com/rss/search?q=concurso+TCE-RJ+auditor&hl=pt-BR&gl=BR&ceid=BR:pt-419'
  );
  const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${rssUrl}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (data.status !== 'ok' || !Array.isArray(data.items)) {
      throw new Error('Formato de feed inesperado');
    }

    return data.items.slice(0, 12).map((item, idx) => {
      const rawTitle = item.title || 'Notícia TCE-RJ';
      const splitIdx = rawTitle.lastIndexOf(' - ');
      const cleanTitle = splitIdx > 0 ? rawTitle.slice(0, splitIdx).trim() : rawTitle;
      const source = splitIdx > 0 ? rawTitle.slice(splitIdx + 3).trim() : item.author || 'Google News';
      const pubDate = item.pubDate ? item.pubDate.slice(0, 10) : new Date().toISOString().slice(0, 10);

      let category = 'Edital';
      const lower = cleanTitle.toLowerCase();
      if (lower.includes('banca') || lower.includes('cebraspe') || lower.includes('fgv') || lower.includes('ibfc')) {
        category = 'Banca';
      } else if (lower.includes('salário') || lower.includes('remunera') || lower.includes('nomea')) {
        category = 'Carreira';
      } else if (lower.includes('orçamento') || lower.includes('conselho') || lower.includes('diário oficial')) {
        category = 'Oficial';
      }

      const plainDesc = (item.description || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 220);

      return {
        id: `live_${pubDate}_${idx}_${cleanTitle.slice(0, 18).replace(/\W+/g, '')}`,
        title: cleanTitle,
        summary: plainDesc || 'Clique para ler a matéria completa na fonte original.',
        source,
        date: pubDate,
        category,
        url: item.link || 'https://news.google.com',
        isLive: true,
        highlight: false,
      };
    });
  } finally {
    clearTimeout(timeout);
  }
}
