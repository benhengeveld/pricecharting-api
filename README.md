# pricecharting-api

## Google Sheets Setup

1. In your spreadsheet, open **Extensions → Apps Script**.
2. Delete anything in the editor and paste in the script below.
3. Replace `pricecharting-api-key` with your api key
4. Click **Save**.
5. Back in the spreadsheet, type `=PRICECHARTING(...)` in a cell. The first time, Google asks you to allow the script to connect to an external service; click **Allow**.

```js
const PRICECHARTING_API_URL = 'https://games.desynced.dev/api/products/list';
const PRICECHARTING_API_KEY = '92101d1932b7fa359a130417fd5919eeb5d909f9ec6e54ec4be29be3a1e6706c';
const CACHE_DURATION = 24 * 60 * 60 * 1000;

/**
 * Looks up PriceCharting prices (CAD) for a range of products.
 *
 * @param {A1:A22} productNames Range of product names.
 * @param {B1:B22} priceTypes Range of price types ("loose", "cib" or "new"), the same size as productNames.
 * @param {C1:C22} consoleNames Optional. Range of console names, the same size as productNames.
 * @return One price per product; blank if not found.
 * @customfunction
 */
function PRICECHARTING(productNames, priceTypes, consoleNames) {
	const toList = (range) =>
		(Array.isArray(range) ? range.flat() : [range]).map((v) => String(v ?? '').trim());

	const payload = {
		productNames: toList(productNames),
		priceTypes: toList(priceTypes)
	};

	if (consoleNames !== undefined) {
		payload.consoleNames = toList(consoleNames);
	}

	const body = JSON.stringify(payload);
	const cacheKey =
		'pricecharting_' +
		Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, body));

	const properties = PropertiesService.getScriptProperties();
	const cached = properties.getProperty(cacheKey);

	if (cached) {
		const { timestamp, data } = JSON.parse(cached);

		if (Date.now() - timestamp < CACHE_DURATION) {
			return data;
		}
	}

	const response = UrlFetchApp.fetch(PRICECHARTING_API_URL, {
		method: 'post',
		contentType: 'application/json',
		headers: {
			'X-API-Key': PRICECHARTING_API_KEY
		},
		payload: body,
		muteHttpExceptions: true
	});

	if (response.getResponseCode() !== 200) {
		throw new Error(
			`PriceCharting API ${response.getResponseCode()}: ${response.getContentText()}`
		);
	}

	const data = JSON.parse(response.getContentText()).map((product) => [product?.price ?? '']);

	properties.setProperty(
		cacheKey,
		JSON.stringify({
			timestamp: Date.now(),
			data
		})
	);

	return data;
}
```

### Usage

Lay out your sheet with one product per row, for example:

| A (product)    | B (price type) | C (console, optional) |
| -------------- | -------------- | --------------------- |
| Super Mario 64 | loose          | Nintendo 64           |
| Halo           | cib            | Xbox                  |

Then, in the first row of an empty column (e.g. `D1`):

| Formula                                  | Result                                                   |
| ---------------------------------------- | -------------------------------------------------------- |
| `=PRICECHARTING(A1:A22, B1:B22)`         | The price of each product in A, for the price type in B. |
| `=PRICECHARTING(A1:A22, B1:B22, C1:C22)` | Same, using the console in C to find the right game.     |

Price types are `loose`, `cib` (or `complete`) and `new` (or `sealed`).

### Tips

- All ranges must cover the same rows, up to 1000.
- Leave the cells below the formula empty so the prices can fill down the column.
- A cell stays empty if the product name is blank, no game was found, or there's no price of that type.
- Adding the console name helps when a game was released on several systems.
- To refresh prices, edit one of the input cells or re-enter the formula.
