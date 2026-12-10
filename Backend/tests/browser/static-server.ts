/**
 * Serves one HTML page from ./pages on a host and port, standing in for a website.
 * Usage: tsx tests/browser/static-server.ts <host> <port> <page.html>
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [host = 'localhost', port = '0', page = ''] = process.argv.slice(2);
const html = readFileSync(new URL(`./pages/${page}`, import.meta.url));

createServer((req, res) => {
  if (req.url === '/health') {
    res.end('ok');
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(Number(port), host);
