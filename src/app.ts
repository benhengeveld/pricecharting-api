import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';

import prices from '#/routes/prices.js';

const app = new Hono();

app.route('/api', prices);

app.notFound((c) => {
	return c.json({ error: 'Not Found' }, 404);
});

app.onError((error, c) => {
	if (error instanceof HTTPException) {
		return c.json({ error: error.message }, error.status);
	}

	console.error('Unhandled error:', error);
	return c.json({ error: 'Internal Server Error' }, 500);
});

export default app;
