import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const distDir = path.join(__dirname, 'dist');

app.disable('x-powered-by');

/**
 * Proxy leve para RSS de notícias do Google News sobre o concurso TCE-RJ
 * Evita bloqueios de CORS no navegador e limites de serviços terceiros.
 */
app.get('/api/news', async (_req, res) => {
  const rssUrl =
    'https://news.google.com/rss/search?q=concurso+TCE-RJ+auditor&hl=pt-BR&gl=BR&ceid=BR:pt-419';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const upstream = await fetch(rssUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'TCE-RJ-Estudos-Radar/1.0' },
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: 'Upstream feed unavailable' });
    }
    const xml = await upstream.text();
    const items = parseGoogleNewsRss(xml);
    res.setHeader('Cache-Control', 'public, max-age=600');
    return res.json({ items });
  } catch {
    return res.status(502).json({ error: 'Unable to fetch live feed' });
  } finally {
    clearTimeout(timeout);
  }
});

function decodeXmlEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseGoogleNewsRss(xml) {
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  return itemMatches.slice(0, 12).map((block, idx) => {
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const dateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);

    const rawTitle = decodeXmlEntities(titleMatch?.[1] || 'Notícia TCE-RJ');
    const splitIdx = rawTitle.lastIndexOf(' - ');
    const cleanTitle = splitIdx > 0 ? rawTitle.slice(0, splitIdx).trim() : rawTitle;
    const source = decodeXmlEntities(
      sourceMatch?.[1] || (splitIdx > 0 ? rawTitle.slice(splitIdx + 3) : 'Google News')
    );

    let isoDate = new Date().toISOString().slice(0, 10);
    if (dateMatch?.[1]) {
      const parsed = new Date(dateMatch[1]);
      if (!Number.isNaN(parsed.getTime())) {
        isoDate = parsed.toISOString().slice(0, 10);
      }
    }

    const lower = cleanTitle.toLowerCase();
    let category = 'Edital';
    if (lower.includes('banca') || lower.includes('cebraspe') || lower.includes('fgv') || lower.includes('ibfc')) {
      category = 'Banca';
    } else if (lower.includes('salário') || lower.includes('remunera') || lower.includes('nomea')) {
      category = 'Carreira';
    } else if (lower.includes('orçamento') || lower.includes('conselho') || lower.includes('diário oficial')) {
      category = 'Oficial';
    }

    return {
      id: `live_${isoDate}_${idx}_${cleanTitle.slice(0, 18).replace(/\W+/g, '')}`,
      title: cleanTitle,
      summary: 'Matéria obtida em tempo real via feed de notícias do concurso TCE-RJ.',
      source,
      date: isoDate,
      category,
      url: decodeXmlEntities(linkMatch?.[1] || ''),
      isLive: true,
    };
  });
}

app.use(express.static(distDir, { maxAge: '1h', index: 'index.html' }));

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`TCE-RJ Auditor Estudos rodando em http://localhost:${port}`);
});
