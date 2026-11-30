import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createRoutes } from './routes.js';

export function createApiServer() {
  return createServer(createRoutes());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = 5505;
  createApiServer().listen(port, 'localhost', () => {
    console.log(`API запущен на http://localhost:${port}`);
  });
}
