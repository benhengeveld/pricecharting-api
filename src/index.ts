import { serve } from '@hono/node-server';

import app from './app.js';

const apiPort = Number(process.env.API_PORT);
console.log(apiPort);
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
	throw new Error('API_PORT must be an integer between 1 and 65535');
}

serve(
	{
		fetch: app.fetch,
		port: apiPort
	},
	(info) => {
		console.log(`Server is running on http://localhost:${info.port}`);
	}
);
