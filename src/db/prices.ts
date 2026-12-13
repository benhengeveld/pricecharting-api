import { db } from '#/db/postgres.js';

const PRICES_QUERY = `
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

export interface Price {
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

export async function getPrices(ids: number[]): Promise<Price[]> {
	const result = await db.query<Price>(PRICES_QUERY, [ids]);
	return result.rows;
}

export async function getPrice(id: number): Promise<Price | null> {
	const prices = await getPrices([id]);
	return prices[0] ?? null;
}
