/**
 * Password sign-in for the admin pages. Wraps Convex Auth's `auth:signIn` so a
 * refused sign-in arrives as the domain code INVALID_CREDENTIALS (production
 * hides plain error messages), distinct from an unavailable service. A wrong
 * password, an unknown address and too many failed attempts answer alike,
 * revealing nothing about which accounts exist.
 */
import { v } from 'convex/values';
import { action, internalMutation } from './_generated/server';
import { api } from './_generated/api';
import { fail } from './lib/errors';

export const signIn = action({
	args: { email: v.string(), password: v.string() },
	handler: async (ctx, { email, password }): Promise<{ token: string; refreshToken: string }> => {
		const result = await ctx.runAction(api.auth.signIn, { provider: 'password', params: { email, password, flow: 'signIn' } });
		if (!result.tokens) fail('INVALID_CREDENTIALS');
		return result.tokens;
	}
});

/** Failed attempts allowed per account; they return evenly over an hour. */
const MAX_ATTEMPTS = 10;
const REFILL_MS = 3_600_000;

/**
 * Before the slow password comparison in convex/auth.ts: count an attempt and
 * return the hash to compare with, or null for an unknown address or an account
 * with no attempts left. The attempt is counted first, because the comparison
 * runs outside any transaction: parallel guesses must not share one attempt.
 */
export const beginAttempt = internalMutation({
	args: { email: v.string() },
	handler: async (ctx, { email }) => {
		const account = await ctx.db.query('authAccounts').withIndex('providerAndAccountId', (q) => q.eq('provider', 'password').eq('providerAccountId', email)).unique();
		if (!account?.secret) return null;
		const now = Date.now();
		const limit = await ctx.db.query('authRateLimits').withIndex('identifier', (q) => q.eq('identifier', account._id)).unique();
		const left = limit ? Math.min(MAX_ATTEMPTS, limit.attemptsLeft + (now - limit.lastAttemptTime) * MAX_ATTEMPTS / REFILL_MS) : MAX_ATTEMPTS;
		if (left < 1) return null;
		const next = { attemptsLeft: left - 1, lastAttemptTime: now };
		if (limit) await ctx.db.patch(limit._id, next);
		else await ctx.db.insert('authRateLimits', { identifier: account._id, ...next });
		return { accountId: account._id, secret: account.secret };
	}
});

/** After a match: clear the failed attempts and return the user, unless the password changed meanwhile. */
export const acceptAttempt = internalMutation({
	args: { accountId: v.id('authAccounts'), secret: v.string() },
	handler: async (ctx, { accountId, secret }) => {
		const account = await ctx.db.get(accountId);
		if (!account || account.secret !== secret) return null;
		const limit = await ctx.db.query('authRateLimits').withIndex('identifier', (q) => q.eq('identifier', accountId)).unique();
		if (limit) await ctx.db.delete(limit._id);
		return account.userId;
	}
});
