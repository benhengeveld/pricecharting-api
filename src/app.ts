import { Hono } from 'hono';

import prices from '#/routes/prices.js';

const app = new Hono();

app.route('/api/prices', prices);

export default app;
