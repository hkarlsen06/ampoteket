// Invitations, password links, sign-in and membership changes (datamodell.md §9).
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { api } from '../../convex/_generated/api';
import { emailPort, enabled, freshDeployment, guest, internal, rejected, signedIn, staff, uuid } from './harness';

/** A stand-in for Resend that keeps every message, so tests can follow the link. */
let outbox: { to: string[]; subject: string; html: string }[] = [];
let fail = false;
let server: ReturnType<typeof Bun.serve> | null = null;
const linkIn = (html: string) => new URL(/href="([^"]*token_hash[^"]*)"/.exec(html)![1].replaceAll('&amp;', '&').replaceAll('&#38;', '&'));

// One stub for the whole file: every block below sends email through it.
beforeAll(() => {
	if (!enabled) return;
	server = Bun.serve({ port: emailPort, hostname: '127.0.0.1', async fetch(request) {
		if (fail) return new Response('down', { status: 503 });
		outbox.push(await request.json());
		return Response.json({ id: 'test' });
	} });
});
afterAll(() => server?.stop());

describe.skipIf(!enabled)('accounts', () => {
	beforeEach(async () => { await freshDeployment(); outbox = []; fail = false; });

	test('an invitation creates the account, mails a single-use link, and the chosen password signs in', async () => {
		const inviter = await staff('Inviter');
		const email = `new-${Date.now()}@example.no`;
		const result = await inviter.client.action(api.members.invite, { requestId: uuid(), email: email.toUpperCase(), displayName: 'Ny frivillig', locale: 'en', targetId: null, targetActive: null });
		expect(result.status).toBe('invited');
		expect(outbox).toHaveLength(1);
		expect(outbox[0].to).toEqual([email]);
		const link = linkIn(outbox[0].html);
		expect(link.pathname).toBe('/en/admin/password');
		expect(link.searchParams.get('type')).toBe('invite');
		const token = link.searchParams.get('token_hash')!;
		const list = await inviter.client.query(api.members.list, {});
		expect(list.find((m) => m.email === email)).toMatchObject({ isActive: true, emailConfirmed: false });
		// Opening the link consumes nothing; setting the password does.
		expect(await guest().query(api.passwords.checkLink, { token })).toEqual({ valid: true });
		expect(await rejected(guest().action(api.passwords.set, { token, password: 'short' }))).toBe('PASSWORD_TOO_SHORT');
		expect(await guest().action(api.passwords.set, { token, password: 'a long new password' })).toEqual({ email });
		expect(await rejected(guest().action(api.passwords.set, { token, password: 'another password' }))).toBe('INVALID_PASSWORD_LINK');
		const member = await signedIn(email, 'a long new password');
		expect((await member.query(api.members.me, {}))?.membership?.displayName).toBe('Ny frivillig');
		expect((await inviter.client.query(api.members.list, {})).find((m) => m.email === email)?.emailConfirmed).toBe(true);
		// A confirmed account keeps its password: no new invitation.
		expect((await inviter.client.action(api.members.invite, { requestId: uuid(), email, displayName: 'Ny frivillig', locale: 'nb', targetId: null, targetActive: null })).status)
			.toBe('existing_account');
		expect(outbox).toHaveLength(1);
	});

	test('a failed email keeps the membership, and retrying the same request sends again', async () => {
		const inviter = await staff();
		const args = { requestId: uuid(), email: `retry-${Date.now()}@example.no`, displayName: 'Retry', locale: 'nb' as const, targetId: null, targetActive: null };
		fail = true;
		expect(await rejected(inviter.client.action(api.members.invite, args))).toBe('INVITATION_EMAIL_FAILED');
		expect((await inviter.client.query(api.members.list, {})).some((m) => m.email === args.email)).toBe(true);
		fail = false;
		expect((await inviter.client.action(api.members.invite, args)).status).toBe('invited');
		expect(outbox).toHaveLength(1);
	});

	test('wrong passwords and unknown addresses answer alike; reset requests reveal nothing', async () => {
		const member = await staff();
		expect(await rejected(guest().action(api.session.signIn, { email: member.email, password: 'wrong password!' }))).toBe('INVALID_CREDENTIALS');
		expect(await rejected(guest().action(api.session.signIn, { email: 'nobody@example.no', password: 'wrong password!' }))).toBe('INVALID_CREDENTIALS');
		expect(await guest().action(api.passwords.requestReset, { email: 'nobody@example.no', locale: 'nb' })).toBeNull();
		expect(outbox).toHaveLength(0);
		expect(await guest().action(api.passwords.requestReset, { email: member.email, locale: 'nb' })).toBeNull();
		expect(outbox).toHaveLength(1);
		const token = linkIn(outbox[0].html).searchParams.get('token_hash')!;
		await guest().action(api.passwords.set, { token, password: 'my reset password' });
		await signedIn(member.email, 'my reset password');
		expect(await rejected(guest().action(api.session.signIn, { email: member.email, password: member.password }))).toBe('INVALID_CREDENTIALS');
	});

	test('a password comparison slower than the one second a mutation may take still signs in', async () => {
		const member = await staff();
		// Cost 15 is 32 times the work of a real hash, standing in for Convex's slower hosted runtime.
		await internal('mutation', 'fixtures:patch', { table: 'authAccounts', where: { providerAccountId: member.email }, changes: { secret: '$2b$15$mx6Gi2JFGyswl3NDTGTFPOfJfcMk0R.XuUJS1/aucrOl5nQ2dCnkW' } });
		await signedIn(member.email, 'a slow old password');
	});

	test('ten failed attempts lock the account, even with the right password; a successful sign-in clears them', async () => {
		const member = await staff(), other = await staff('Other');
		const attempt = (password: string, email = member.email) => guest().action(api.session.signIn, { email, password });
		for (let i = 0; i < 3; i++) expect(await rejected(attempt('wrong password!'))).toBe('INVALID_CREDENTIALS');
		await attempt(member.password);
		for (let i = 0; i < 9; i++) expect(await rejected(attempt('wrong password!'))).toBe('INVALID_CREDENTIALS');
		await attempt(member.password);
		for (let i = 0; i < 10; i++) expect(await rejected(attempt('wrong password!'))).toBe('INVALID_CREDENTIALS');
		expect(await rejected(attempt(member.password))).toBe('INVALID_CREDENTIALS');
		await attempt(other.password, other.email);
	});

	test('a page still open from before the deploy can set a password through the old mutation', async () => {
		const member = await staff();
		await guest().action(api.passwords.requestReset, { email: member.email, locale: 'nb' });
		const token = linkIn(outbox[0].html).searchParams.get('token_hash')!;
		expect(await guest().mutation(api.passwords.complete, { token, password: 'my reset password' })).toEqual({ email: member.email });
		await signedIn(member.email, 'my reset password');
	});

	test('one password link used twice at once sets one password; a sign-in that compared the replaced hash is refused', async () => {
		const member = await staff();
		const attempt = await internal<{ accountId: string; secret: string }>('mutation', 'session:beginAttempt', { email: member.email });
		await guest().action(api.passwords.requestReset, { email: member.email, locale: 'nb' });
		const token = linkIn(outbox[0].html).searchParams.get('token_hash')!;
		const results = await Promise.allSettled(['first new password', 'second new password'].map((password) => guest().action(api.passwords.set, { token, password })));
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(JSON.stringify(results.find((r) => r.status === 'rejected'))).toContain('INVALID_PASSWORD_LINK');
		expect(await internal('mutation', 'session:acceptAttempt', attempt)).toBeNull();
	});

	test('nobody deactivates themselves; a resend cannot revive a revoked member', async () => {
		const a = await staff('A'), b = await staff('B');
		expect(await rejected(a.client.mutation(api.members.deactivate, { requestId: uuid(), staffId: a.staffId }))).toBe('STAFF_SELF_DEACTIVATION');
		await a.client.mutation(api.members.deactivate, { requestId: uuid(), staffId: b.staffId });
		expect(await rejected(b.client.query(api.stock.inventory, {}))).toBe('STAFF_REQUIRED');
		expect((await b.client.query(api.members.me, {}))?.membership).toBeNull();
		expect(await rejected(a.client.action(api.members.invite, { requestId: uuid(), email: b.email, displayName: 'B', locale: 'nb', targetId: b.staffId, targetActive: true })))
			.toBe('INVITATION_SUPERSEDED');
		expect((await a.client.action(api.members.invite, { requestId: uuid(), email: b.email, displayName: 'B again', locale: 'nb', targetId: b.staffId, targetActive: false })).status)
			.toBe('existing_account');
		expect((await b.client.query(api.members.me, {}))?.membership?.displayName).toBe('B again');
	});
});

describe.skipIf(!enabled)('maintainer recovery', () => {
	beforeEach(async () => { await freshDeployment(); outbox = []; fail = false; });

	test('a maintainer grants the first member, who sets a password through a reset link; revocation and repeats are refused', async () => {
		const email = `first-${Date.now()}@example.no`;
		const staffId = await internal<string>('mutation', 'members:grantStaffAccess', { email, displayName: 'First admin' });
		expect(String(await internal('mutation', 'members:grantStaffAccess', { email, displayName: 'First admin' }).catch((e) => e))).toContain('STAFF_ALREADY_ACTIVE');
		await guest().action(api.passwords.requestReset, { email, locale: 'nb' });
		const token = linkIn(outbox[0].html).searchParams.get('token_hash')!;
		await guest().action(api.passwords.set, { token, password: 'first admin password' });
		const first = await signedIn(email, 'first admin password');
		expect((await first.query(api.members.me, {}))?.membership?.id).toBe(staffId);
		await internal('mutation', 'members:revokeStaffAccess', { email });
		expect((await first.query(api.members.me, {}))?.membership).toBeNull();
		expect(String(await internal('mutation', 'members:revokeStaffAccess', { email }).catch((e) => e))).toContain('STAFF_NOT_ACTIVE');
	});
});
