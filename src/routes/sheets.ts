import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

import { type Price, getPrices } from '#/db/prices.js';

const MAX_ITEMS = 1000;

const PRICE_COLUMNS = {
	loose: 'loosePrice',
	cib: 'cibPrice',
	new: 'newPrice'
} as const satisfies Record<string, keyof Price>;

type PriceType = keyof typeof PRICE_COLUMNS;

interface Item {
	id: number;
	type: PriceType;
}

function parseItem(raw: string): Item | null {
	const [rawId = '', rawType = ''] = raw.split(':');
	const id = Number(rawId.trim());
	const type = rawType.trim().toLowerCase();

	if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
		return null;
	}

	if (!Object.hasOwn(PRICE_COLUMNS, type)) {
		return null;
	}

	return { id, type: type as PriceType };
}

const SheetsQuerySchema = z.object({
	items: z
		.string()
		.transform((value) => value.split(',').map(parseItem))
		.pipe(z.array(z.custom<Item | null>()).min(1).max(MAX_ITEMS))
});

const hono = new Hono();

hono.get('/', zValidator('query', SheetsQuerySchema), async (c) => {
	const { items } = c.req.valid('query');

	const ids = [...new Set(items.flatMap((item) => (item ? [item.id] : [])))];
	const prices = ids.length > 0 ? await getPrices(ids) : [];

	const priceById = new Map(prices.map((price) => [price.id, price]));

	const body = items
		.map((item) => {
			if (!item) {
				return '';
			}
			const price = priceById.get(item.id);
			return price?.[PRICE_COLUMNS[item.type]] ?? '';
		})
		.join('\n');

	return c.text(body, 200, {
		'Content-Type': 'text/csv; charset=utf-8',
		'Cache-Control': 'public, max-age=3600'
	});
});

export default hono;
