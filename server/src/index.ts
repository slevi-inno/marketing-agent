import { config } from 'dotenv';
import { resolve } from 'node:path';
config({ path: resolve(process.cwd(), '../.env') });
config(); // also try cwd-local as a fallback
import express from 'express';
import cors from 'cors';
import campaigns from './routes/campaigns.js';
import crawler from './routes/crawler.js';
import context from './routes/context.js';
import comments from './routes/comments.js';
import safety from './routes/safety.js';
import schedule from './routes/schedule.js';
import publish from './routes/publish.js';
import './db.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.use('/api/campaigns', campaigns);
app.use('/api/crawler', crawler);
app.use('/api/context', context);
app.use('/api/comments', comments);
app.use('/api/safety', safety);
app.use('/api/schedule', schedule);
app.use('/api/publish', publish);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[error]', err);
  res.status(500).json({ error: err?.message || 'server error' });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`);
});
