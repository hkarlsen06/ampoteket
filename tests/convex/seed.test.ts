// Development and proof seed data (convex/seed.ts, scripts/seed-test-data.ts).
import { beforeAll, describe, expect, test } from 'bun:test';
import { api } from '../../convex/_generated/api';
import { DEMO_PARTS, seedDemoData, seedProductCode } from '../../scripts/seed-test-data';
import { enabled, freshDeployment, guest, internal, staff, uuid } from './harness';

describe.skipIf(!enabled)('demo seed', () => {
	beforeAll(freshDeployment);

	test('seeds products with stock through the ledger, idempotently', async () => {
		const run = (kind: 'mutation', name: string, args: Record<string, unknown>) => internal(kind, name, args);
		await seedDemoData(run, 60);
		await seedDemoData(run, 60);
		const all: unknown[] = [];
		let afterCode: string | undefined;
		for (;;) {
			const page = await guest().query(api.catalog.page, { limit: 200, ...(afterCode ? { afterCode } : {}) });
			all.push(...page.products);
			if (page.complete) break;
			afterCode = page.nextAfterCode!;
		}
		expect(all).toHaveLength(60);
		expect(await internal<string[]>('query', 'migration:verifyStockLevels')).toEqual([]);
		const cable = (await guest().query(api.catalog.product, { code: seedProductCode(DEMO_PARTS.length - 1) }))!;
		expect(cable).toMatchObject({ unit_code: 'm', quantity: '12.345', sale_unit_price_nok: '12.345678' });
	});
	test('discovery mixes in-stock categories across pages, with search and complete reads unchanged', async () => {
		const client = guest();
		const all = (await client.query(api.catalog.page, { limit: 200 })).products;
		const available = all.filter((p) => !p.quantity.startsWith('-') && p.quantity !== '0');
		const discovery = await client.query(api.catalog.page, { discover: true, limit: 200 });
		expect(discovery.products.map((p) => p.code).sort()).toEqual(available.map((p) => p.code).sort());
		const categories = new Set(available.map((p) => p.category_name));
		expect(new Set(discovery.products.slice(0, categories.size).map((p) => p.category_name)).size).toBeGreaterThanOrEqual(categories.size - 1);
		const codes: string[] = [];
		let afterCode: string | undefined;
		for (;;) {
			const page = await client.query(api.catalog.page, { discover: true, limit: 3, afterCode });
			codes.push(...page.products.map((p) => p.code));
			if (page.complete) break;
			afterCode = page.nextAfterCode!;
		}
		expect(codes).toEqual(discovery.products.map((p) => p.code));
		const unavailable = all.find((p) => p.quantity === '0')!;
		expect((await client.query(api.catalog.page, { discover: true, q: unavailable.code })).products.map((p) => p.code)).toEqual([unavailable.code]);
		const category = unavailable.category_name!;
		expect((await client.query(api.catalog.page, { discover: true, categories: [category] })).products)
			.toEqual(all.filter((p) => p.category_name === category));
		// Selling out a row before the cursor must not repeat or skip remaining rows.
		const soldOut = discovery.products[0];
		const cursor = discovery.products[5];
		const { client: operator } = await staff();
		await operator.mutation(api.stock.withdraw, { requestId: uuid(), items: [{ productId: soldOut.product_id, quantity: soldOut.quantity }], reason: 'Discovery paging test' });
		const following = await client.query(api.catalog.page, { discover: true, afterCode: cursor.code, limit: 200 });
		expect(following.products.map((p) => p.code)).toEqual(discovery.products.slice(6).map((p) => p.code));
		const afterSoldOut = await client.query(api.catalog.page, { discover: true, afterCode: soldOut.code, limit: 200 });
		expect(afterSoldOut.products.map((p) => p.code)).toEqual(discovery.products.slice(1).map((p) => p.code));
	});
});
