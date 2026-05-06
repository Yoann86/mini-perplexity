
async function fetch_page({ url }) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (educational project)' }
  });
  const html = await response.text();

  // Extraction brutale du texte : on retire les balises HTML
  // Pour un vrai projet : utiliser cheerio ou node-html-parser
  const text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3000); // on limite pour ne pas dépasser le contexte

  return { url, content: text };
}