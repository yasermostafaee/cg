import type { IncomingMessage, ServerResponse } from 'node:http';

export function guideAssets(product: 'designer' | 'control'): {
  name: string;
  configureServer(server: {
    middlewares: {
      use(
        handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
      ): unknown;
    };
  }): void;
  generateBundle(): void;
};
