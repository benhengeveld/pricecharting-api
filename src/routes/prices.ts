import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

import {
	type Product,
	getProduct,
	multiSearchForProductsWithNulls,
	productToPricedProduct,
	searchForProduct,
	searchForProducts
} from '#/db/prices.js';

const MAX_ITEMS = 1000;

const ProductIdSchema = z
	.string()
	.regex(/^\d+$/)
	.transform(Number)
	.pipe(z.int().positive().max(2147483647));

const ProductParamSchema = z.union([
	z.object({
		id: ProductIdSchema,
		q: z.never().optional()
	}),
	z.object({
		id: z.never().optional(),
		q: z.string()
	})
]);

const ProductsParamSchema = z.object({
	q: z.string()
});

const ProductsListBodySchema = z
	.object({
		productNames: z.array(z.string()).min(1).max(MAX_ITEMS),
		consoleNames: z.array(z.string()).min(1).max(MAX_ITEMS).optional(),
		priceTypes: z.array(z.string()).min(1).max(MAX_ITEMS)
	})
	.superRefine(({ productNames, consoleNames, priceTypes }, ctx) => {
		if (productNames.length !== priceTypes.length) {
			ctx.addIssue({
				code: 'custom',
				path: ['priceTypes'],
				message: `The number of price types (${priceTypes.length}) must match the number of product names (${productNames.length}).`
			});
		}

		if (consoleNames && consoleNames.length !== productNames.length) {
			ctx.addIssue({
				code: 'custom',
				path: ['consoleNames'],
				message: `The number of console names (${consoleNames.length}) must match the number of product names (${productNames.length}) or be left blank.`
			});
		}
	});

const hono = new Hono();

hono.get('/product', zValidator('query', ProductParamSchema), async (c) => {
	const { id, q } = c.req.valid('query');

	let product: Product | null;
	if (id !== undefined) {
		product = await getProduct(id);
	} else {
		product = await searchForProduct(q);
	}

	if (!product) {
		throw new HTTPException(404, {
			message: 'Product not found'
		});
	}

	return c.json(product);
});

hono.get('/products', zValidator('query', ProductsParamSchema), async (c) => {
	const { q } = c.req.valid('query');

	const products = await searchForProducts(q);

	return c.json(products);
});

hono.post('/products/list', zValidator('json', ProductsListBodySchema), async (c) => {
	const { productNames, consoleNames, priceTypes } = c.req.valid('json');

	const rowsToSearch = productNames
		.map((_, index) => index)
		.filter((index) => productNames[index].trim() !== '');

	const searchQueries = rowsToSearch.map((index) =>
		consoleNames !== undefined
			? `${productNames[index]} ${consoleNames[index]}`
			: productNames[index]
	);

	const foundProducts =
		searchQueries.length > 0 ? await multiSearchForProductsWithNulls(searchQueries) : [];

	const products = productNames.map(() => null as (typeof foundProducts)[number]);
	rowsToSearch.forEach((row, i) => {
		products[row] = foundProducts[i];
	});

	const pricedProducts = products.map((product, index) =>
		product ? productToPricedProduct(product, priceTypes[index]) : null
	);

	return c.json(pricedProducts);
});

export default hono;
