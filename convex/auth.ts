/**
 * Convex Auth: email and password sign-in for staff only.
 *
 * Passwords are bcrypt hashes, the format Supabase Auth used, so the imported
 * hashes keep every admin's existing password. Sign-up is off: accounts are
 * created only by an invitation from active staff (convex/members.ts), and
 * passwords are set through single-use links (convex/passwords.ts).
 *
 * One bcrypt hash can take over a second in Convex's runtime, and a mutation is
 * stopped after one second. Hash and compare in actions only. That is why this
 * does not use Convex Auth's Password provider, which compares in a mutation.
 */
import { convexAuth } from '@convex-dev/auth/server';
import { ConvexCredentials } from '@convex-dev/auth/providers/ConvexCredentials';
import { ConvexError } from 'convex/values';
import bcrypt from 'bcryptjs';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';

/** Cost 10, as Supabase used. Synchronous: Convex's runtime has no worker to hand it to. */
export const hashPassword = (password: string) => bcrypt.hashSync(password, 10);
export const MIN_PASSWORD_LENGTH = 8;

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
	providers: [ConvexCredentials({
		id: 'password',
		/** Null for every refusal, so the answer never says which part was wrong. */
		authorize: async (params, ctx): Promise<{ userId: Id<'users'> } | null> => {
			if (params.flow !== 'signIn') throw new ConvexError({ code: 'SIGN_IN_ONLY', message: 'SIGN_IN_ONLY' });
			const email = String(params.email ?? '').trim().toLowerCase();
			const attempt: { accountId: Id<'authAccounts'>; secret: string } | null = await ctx.runMutation(internal.session.beginAttempt, { email });
			if (!attempt || !bcrypt.compareSync(String(params.password ?? ''), attempt.secret)) return null;
			const userId: Id<'users'> | null = await ctx.runMutation(internal.session.acceptAttempt, attempt);
			return userId && { userId };
		}
	})]
});
