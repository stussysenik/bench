import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.PORT ?? 4124);
const page = new URL('../index.html', import.meta.url);

createServer(async (_request, response) => {
  const html = await readFile(page, 'utf8');
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(html);
}).listen(port, () => console.log(`bench web listening on ${port}`));
