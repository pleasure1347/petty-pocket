import { preview } from 'vite';

export const PORT = 4759;

/** Serves the built app for all browser tests and stops when they end. */
export default async function setup() {
  const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' });
  return () => server.close();
}
