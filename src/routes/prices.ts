import { zValidator } from '@hono/zod-validator';
import { Context, Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

import { type Price, getPrice, getPrices } from '#/db/prices.js';
import { toCsv } from '#/utils/csv.js';

const MAX_ITEMS = 1000;

const PRICE_FIELDS = [
	'id',
	'name',
	'consoleName',
	'consoleUri',
	'uri',
	'imageUri',
	'priceDate',
	'loosePrice',
	'cibPrice',
	'newPrice'
] as const;

type PriceField = (typeof PRICE_FIELDS)[number];

const ProductIdSchema = z
	.string()
	.regex(/^\d+$/)
	.transform(Number)
	.pipe(z.int().positive().max(2147483647));

const PriceFieldsSchema = z
	.string()
	.transform((value) => value.split(',').map((field) => field.trim()))
	.pipe(z.array(z.enum(PRICE_FIELDS)).min(1))
	.transform((fields) => [...new Set(fields)]);

const PriceQuerySchema = z.object({
	format: z.enum(['json', 'csv']).default('json'),
	fields: PriceFieldsSchema.default([...PRICE_FIELDS])
});

const PriceParamSchema = z.object({
	id: ProductIdSchema
});

const PricesQuerySchema = PriceQuerySchema.extend({
	ids: z
		.string()
		.transform((value) => value.split(',').map((id) => id.trim()))
		.pipe(z.array(ProductIdSchema).min(1).max(MAX_ITEMS))
		.transform((ids) => [...new Set(ids)])
});

type PriceQuery = z.output<typeof PriceQuerySchema>;

const hono = new Hono();

hono.get('/', zValidator('query', PricesQuerySchema), async (c) => {
	const { ids, format, fields } = c.req.valid('query');

	const prices = await getPrices(ids);

	const foundIds = new Set(prices.map((price) => price.id));
	const missingIds = ids.filter((id) => !foundIds.has(id));

	if (missingIds.length > 0) {
		throw new HTTPException(404, {
			message: `Products not found: ${missingIds.join(', ')}`
		});
	}

	return respond(c, prices, { format, fields });
});

hono.get(
	'/:id',
	zValidator('param', PriceParamSchema),
	zValidator('query', PriceQuerySchema),
	async (c) => {
		const { id } = c.req.valid('param');
		const options = c.req.valid('query');

		const price = await getPrice(id);

		if (!price) {
			throw new HTTPException(404, {
				message: 'Product not found'
			});
		}

		return respond(c, [price], options, true);
	}
);

function selectFields(price: Price, fields: PriceField[]): Partial<Price> {
	return Object.fromEntries(fields.map((field) => [field, price[field]]));
}

function respond(c: Context, rows: Price[], { format, fields }: PriceQuery, single = false) {
	const data = rows.map((row) => selectFields(row, fields));

	if (format === 'csv') {
		return c.text(toCsv(data, fields), 200, {
			'Content-Type': 'text/csv; charset=utf-8'
		});
	}

	return c.json(single ? data[0] : data);
}

export default hono;
