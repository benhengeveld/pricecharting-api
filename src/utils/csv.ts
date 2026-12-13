type CsvValue = string | number | boolean | Date | null | undefined;

export function toCsv<K extends string>(
	rows: Partial<Record<K, CsvValue>>[],
	fields: readonly K[],
	includeHeader = false
): string {
	const body = rows.map((row) => fields.map((field) => escapeCsv(row[field])).join(','));

	if (includeHeader) {
		body.unshift(fields.map(escapeCsv).join(','));
	}

	return body.join('\r\n');
}

function escapeCsv(value: CsvValue): string {
	const text = value instanceof Date ? value.toISOString() : String(value ?? '');

	if (/[",\r\n]/.test(text)) {
		return `"${text.replaceAll('"', '""')}"`;
	}

	return text;
}
