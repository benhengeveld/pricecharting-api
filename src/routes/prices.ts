import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

const MAX_IDS = 250;

const hono = new Hono();

const PRICE_FIELDS = ['id', 'name', 'loosePrice', 'cibPrice', 'newPrice'] as const;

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
	productId: ProductIdSchema
});

const PricesQuerySchema = PriceQuerySchema.extend({
	ids: z
		.string()
		.transform((value) => value.split(',').map((id) => id.trim()))
		.pipe(z.array(ProductIdSchema).min(1).max(MAX_IDS))
		.transform((ids) => [...new Set(ids)])
});

hono.get('/', zValidator('query', PricesQuerySchema), (c) => {
	const { ids, format, fields } = c.req.valid('query');

	return c.text(
		`ids: ${JSON.stringify(ids)}\nformat: ${format}\nfields: ${JSON.stringify(fields)}`
	);
});

hono.get(
	'/:productId',
	zValidator('param', PriceParamSchema),
	zValidator('query', PriceQuerySchema),
	(c) => {
		const { productId } = c.req.valid('param');
		const { format, fields } = c.req.valid('query');

		return c.text(`id: ${productId}\nformat: ${format}\nfields: ${JSON.stringify(fields)}`);
	}
);

export default hono;
