import { Pool, type PoolClient } from 'pg';
import { z } from 'zod';

const DATABASE = 'pricecharting';

const MAX_CONNECTIONS = 5;
const CONNECTION_TIMEOUT_MS = 5000;

const PostgresConfigSchema = z.object({
	host: z.string().min(1),
	port: z
		.union([z.number(), z.string().regex(/^\d+$/)])
		.transform(Number)
		.pipe(z.int().min(1).max(65535)),
	database: z.string().min(1),
	user: z.string().min(1),
	password: z.string().min(1),
	ssl: z.boolean()
});

export type PostgresConfig = Partial<Omit<z.input<typeof PostgresConfigSchema>, 'database'>>;

export class Postgres extends Pool implements AsyncDisposable {
	constructor(
		database: string,
		{
			host = process.env.DB_HOST,
			port = process.env.DB_PORT ?? 5432,
			user = process.env.DB_USER,
			password = process.env.DB_PASSWORD,
			ssl = process.env.DB_SSL === 'true'
		}: PostgresConfig = {}
	) {
		const config = PostgresConfigSchema.parse({
			host,
			port,
			database,
			user,
			password,
			ssl
		});

		super({
			...config,
			max: MAX_CONNECTIONS,
			connectionTimeoutMillis: CONNECTION_TIMEOUT_MS
		});

		this.on('error', (error) => {
			console.error('Postgres pool error:', error);
		});
	}

	async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
		const client = await this.connect();
		let releaseError: Error | undefined;

		try {
			await client.query('BEGIN');
			const result = await callback(client);
			await client.query('COMMIT');

			return result;
		} catch (error) {
			try {
				await client.query('ROLLBACK');
			} catch (rollbackError) {
				releaseError =
					rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
			}
			throw error;
		} finally {
			client.release(releaseError);
		}
	}

	async [Symbol.asyncDispose](): Promise<void> {
		await this.end();
	}
}

export const db = new Postgres(DATABASE);
