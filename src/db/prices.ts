import { db } from '#/db/postgres.js';
import { type Nullable } from '#/types/nullable.js';

export interface Product {
	id: number;
	name: string;
	consoleName: string;
	consoleUri: string;
	uri: string;
	imageUri: string;
	priceDate: string;
	loosePrice: number | null;
	cibPrice: number | null;
	newPrice: number | null;
	pricechartingLink: string;
}

export interface PricedProduct extends Omit<Product, 'loosePrice' | 'cibPrice' | 'newPrice'> {
	price: number | null;
}

const PRODUCTS_QUERY = `
	SELECT
		P.pricecharting_id AS id,
		P.name,
		C.name AS "consoleName",
		C.uri AS "consoleUri",
		P.uri,
		P.image_uri AS "imageUri",
		P.price_date::text AS "priceDate",
		P.loose_price_cad::float8 AS "loosePrice",
		P.cib_price_cad::float8 AS "cibPrice",
		P.new_price_cad::float8 AS "newPrice",
		CONCAT('https://www.pricecharting.com/game/', C.uri, '/', P.uri) AS "pricechartingLink"
	FROM
		product_with_latest_price_cad AS P
	LEFT JOIN
		console AS C
		ON
		P.console_id = C.id
	WHERE
		P.pricecharting_id = ANY($1::integer[])
	ORDER BY
		array_position($1::integer[], P.pricecharting_id)
`;

export async function getProducts(ids: number[]): Promise<Product[]> {
	const result = await db.query<Product>(PRODUCTS_QUERY, [ids]);
	return result.rows;
}

export async function getProduct(id: number): Promise<Product | null> {
	const products = await getProducts([id]);
	return products[0] ?? null;
}

const SEARCH_FOR_PRODUCTS_QUERY = `
	SELECT
		P.pricecharting_id AS id,
		P.name,
		C.name AS "consoleName",
		C.uri AS "consoleUri",
		P.uri,
		P.image_uri AS "imageUri",
		P.price_date::text AS "priceDate",
		P.loose_price_cad::float8 AS "loosePrice",
		P.cib_price_cad::float8 AS "cibPrice",
		P.new_price_cad::float8 AS "newPrice",
		CONCAT('https://www.pricecharting.com/game/', C.uri, '/', P.uri) AS "pricechartingLink"
	FROM
		product_with_latest_price_cad AS P
	LEFT JOIN
		console AS C
		ON
		P.console_id = C.id
	WHERE
		to_tsvector('simple', CONCAT_WS(' ', P.name, C.name))
			@@ plainto_tsquery('simple', $1)
		OR
		word_similarity($1, CONCAT_WS(' ', P.name, C.name)) >= 0.3
	ORDER BY
		(LOWER(P.name) = LOWER($1)) DESC,
		(
			to_tsvector('simple', CONCAT_WS(' ', P.name, C.name))
				@@ plainto_tsquery('simple', $1)
		) DESC,
		GREATEST(
			similarity($1, P.name),
			similarity($1, CONCAT_WS(' ', P.name, C.name))
		) DESC,
		word_similarity($1, CONCAT_WS(' ', P.name, C.name)) DESC,
		P.pricecharting_id ASC
	LIMIT $2
`;

export async function searchForProducts(searchQuery: string, limit = 20): Promise<Product[]> {
	searchQuery = searchQuery.trim();

	const result = await db.query<Product>(SEARCH_FOR_PRODUCTS_QUERY, [searchQuery, limit]);

	return result.rows;
}

export async function searchForProduct(searchQuery: string): Promise<Product> {
	const products = await searchForProducts(searchQuery, 1);
	return products[0] ?? null;
}

const MULTI_SEARCH_FOR_PRODUCTS_QUERY = `
	SELECT
		R.*
	FROM
		UNNEST($1::text[]) WITH ORDINALITY AS S(q, ord)
	LEFT JOIN
		LATERAL (
			SELECT
				P.pricecharting_id AS id,
				P.name,
				C.name AS "consoleName",
				C.uri AS "consoleUri",
				P.uri,
				P.image_uri AS "imageUri",
				P.price_date::text AS "priceDate",
				P.loose_price_cad::float8 AS "loosePrice",
				P.cib_price_cad::float8 AS "cibPrice",
				P.new_price_cad::float8 AS "newPrice",
				CONCAT('https://www.pricecharting.com/game/', C.uri, '/', P.uri) AS "pricechartingLink"
			FROM
				product_with_latest_price_cad AS P
			LEFT JOIN
				console AS C
				ON
				P.console_id = C.id
			WHERE
				to_tsvector('simple', CONCAT_WS(' ', P.name, C.name))
					@@ plainto_tsquery('simple', S.q)
				OR
				word_similarity(S.q, CONCAT_WS(' ', P.name, C.name)) >= 0.3
			ORDER BY
				(LOWER(P.name) = LOWER(S.q)) DESC,
				(
					to_tsvector('simple', CONCAT_WS(' ', P.name, C.name))
						@@ plainto_tsquery('simple', S.q)
				) DESC,
				GREATEST(
					similarity(S.q, P.name),
					similarity(S.q, CONCAT_WS(' ', P.name, C.name))
				) DESC,
				word_similarity(S.q, CONCAT_WS(' ', P.name, C.name)) DESC,
				P.pricecharting_id ASC
			LIMIT 1
		) AS R
		ON
			TRUE
	ORDER BY
		S.ord
`;

export async function multiSearchForProductsWithNulls(
	searchQueries: string[]
): Promise<(Product | null)[]> {
	searchQueries = searchQueries.map((searchQuery) => searchQuery.trim());

	const result = await db.query<Nullable<Product>>(MULTI_SEARCH_FOR_PRODUCTS_QUERY, [
		searchQueries
	]);

	return result.rows.map((row) => (row.id === null ? null : (row as Product)));
}

export async function multiSearchForProducts(searchQueries: string[]): Promise<(Product | null)[]> {
	const products = await multiSearchForProductsWithNulls(searchQueries);
	return products.filter((price) => price !== null);
}

export function productToPricedProduct(product: Product, priceType: string): PricedProduct {
	const { loosePrice, cibPrice, newPrice, ...rest } = product;

	let price: number | null;
	switch (priceType.trim().toLowerCase()) {
		case 'loose':
			price = loosePrice;
			break;

		case 'cib':
		case 'complete':
			price = cibPrice;
			break;

		case 'new':
		case 'sealed':
			price = newPrice;
			break;

		default:
			price = null;
			break;
	}

	return {
		...rest,
		price
	};
}
