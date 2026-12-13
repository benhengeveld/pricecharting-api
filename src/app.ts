import { Hono } from 'hono';

import prices from '#/routes/prices.js';
import sheets from '#/routes/sheets.js';

const app = new Hono();

app.route('/api/prices', prices);
app.route('/api/sheets/prices', sheets);

export default app;
