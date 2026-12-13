import { serve } from '@hono/node-server';

import app from '#/app.js';
import { db } from '#/db/postgres.js';
import { env } from '#/env.js';

const server = serve(
	{
		fetch: app.fetch,
		port: env.API_PORT
	},
	(info) => {
		console.log(`Server is running on http://localhost:${info.port}`);
	}
);

function shutdown() {
	server.close(async () => {
		await db.end();
	});
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
