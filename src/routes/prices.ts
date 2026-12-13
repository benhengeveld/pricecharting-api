import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

import { getPrice, getPrices } from '#/db/prices.js';

const MAX_ITEMS = 1000;

const ProductIdSchema = z
	.string()
	.regex(/^\d+$/)
	.transform(Number)
	.pipe(z.int().positive().max(2147483647));

const PriceParamSchema = z.object({
	id: ProductIdSchema
});

const PricesQuerySchema = z.object({
	ids: z
		.string()
		.transform((value) => value.split(',').map((id) => id.trim()))
		.pipe(z.array(ProductIdSchema).min(1).max(MAX_ITEMS))
		.transform((ids) => [...new Set(ids)])
});

const hono = new Hono();

hono.get('/', zValidator('query', PricesQuerySchema), async (c) => {
	const { ids } = c.req.valid('query');

	const prices = await getPrices(ids);

	const foundIds = new Set(prices.map((price) => price.id));
	const missingIds = ids.filter((id) => !foundIds.has(id));

	if (missingIds.length > 0) {
		throw new HTTPException(404, {
			message: `Products not found: ${missingIds.join(', ')}`
		});
	}

	return c.json(prices);
});

hono.get('/:id', zValidator('param', PriceParamSchema), async (c) => {
	const { id } = c.req.valid('param');

	const price = await getPrice(id);

	if (!price) {
		throw new HTTPException(404, {
			message: 'Product not found'
		});
	}

	return c.json(price);
});

export default hono;
