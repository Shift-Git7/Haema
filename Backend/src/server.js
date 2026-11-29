import { pathToFileURL } from 'node:url';
import { app } from './app.js';
import { config } from './config.js';

export default app;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(config.port, () => {
    console.log(`Haema API listening on port ${config.port}`);
  });
}
