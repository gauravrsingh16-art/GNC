import express from 'express';
import cors from 'cors';
import { players } from './routes/players';
import { sessions } from './routes/sessions';
import { misc } from './routes/misc';
import { errorHandler, notFound } from './http';

const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, data: { status: 'up' } }));
app.use('/api/players', players);
app.use('/api/sessions', sessions);
app.use('/api', misc);
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
