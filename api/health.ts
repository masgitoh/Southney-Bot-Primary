import type { IncomingMessage, ServerResponse } from 'node:http';

export default function handler(_req: IncomingMessage, res: ServerResponse): void {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      ok: true,
      runtime: 'vercel-serverless',
      interactionsReady: Boolean(process.env.DISCORD_PUBLIC_KEY && process.env.DISCORD_TOKEN),
      cronReady: Boolean(process.env.CRON_SECRET && process.env.DISCORD_TOKEN),
    })
  );
}
