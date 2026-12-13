import { z } from 'zod';

const EnvSchema = z.object({
	API_PORT: z
		.union([z.number(), z.string().regex(/^\d+$/)])
		.transform(Number)
		.pipe(z.int().min(1).max(65535))
});

export const env = EnvSchema.parse(process.env);
