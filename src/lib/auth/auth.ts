import { randomUUID } from 'node:crypto';
import type { Db, MongoClient } from 'mongodb';
import { after } from 'next/server';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import { connectDb } from '@/lib/db/mongoose';
import {
  ensurePersonalAccountForUser,
  syncProfileEmail,
} from '@/lib/db/repositories/account.repo';
import {
  sendEmailChangeVerificationMessage,
  sendPasswordResetEmailMessage,
  sendVerificationEmailMessage,
} from '@/lib/email/mailer';

type AuthInstance = ReturnType<typeof createBetterAuth>;

/**
 * Formats mail errors with actionable SMTP metadata while ensuring tokens,
 * verification/reset URLs, and SMTP credentials are never logged.
 */
function formatMailError(err: unknown): Record<string, unknown> {
  if (!(err instanceof Error)) {
    return { name: typeof err };
  }
  const smtp = err as Error & {
    code?: unknown;
    responseCode?: unknown;
    command?: unknown;
  };
  let message = err.message;
  const pass = process.env.SMTP_PASS;
  if (pass) {
    message = message.replaceAll(pass, '[REDACTED]');
  }
  message = message.replace(/https?:\/\/\S+/gi, '[REDACTED_URL]');
  return {
    name: err.name,
    ...(smtp.code !== undefined ? { code: smtp.code } : {}),
    ...(smtp.responseCode !== undefined ? { responseCode: smtp.responseCode } : {}),
    ...(smtp.command !== undefined ? { command: smtp.command } : {}),
    message,
  };
}

/**
 * Runs outbound email after the HTTP response is sent so signup / password
 * reset / email-change endpoints respond immediately and do not expose an
 * account-enumeration timing side-channel.
 */
function runMailInBackground(task: () => Promise<void>): void {
  try {
    after(task);
  } catch {
    // Outside a Next.js request scope (e.g. unit tests / CLI scripts).
    void task();
  }
}

function createBetterAuth(db: Db, client: MongoClient) {
  const secret =
    process.env.BETTER_AUTH_SECRET ||
    (process.env.NODE_ENV === 'test'
      ? 'test-better-auth-secret-32-chars-min!!'
      : undefined);

  if (!secret) {
    throw new Error('BETTER_AUTH_SECRET environment variable is required');
  }

  return betterAuth({
    secret,
    baseURL:
      process.env.BETTER_AUTH_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      'http://localhost:3000',
    database: mongodbAdapter(db, { client }),
    session: {
      // Cache verified session in a signed cookie briefly to avoid redundant
      // MongoDB session lookups across parallel dashboard/inbox requests.
      cookieCache: {
        enabled: true,
        maxAge: 60,
      },
    },
    advanced: {
      database: {
        // Invariant #1: keep string UUIDs across Better Auth + app collections.
        generateId: () => randomUUID(),
      },
    },
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        runMailInBackground(async () => {
          try {
            await sendPasswordResetEmailMessage(user.email, url);
          } catch (err) {
            // Security rule (Section 4B): never log tokens, URLs, or credentials.
            console.error('[auth] failed to send password reset email:', formatMailError(err));
          }
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        runMailInBackground(async () => {
          try {
            await sendVerificationEmailMessage(user.email, url);
          } catch (err) {
            console.error('[auth] failed to send verification email:', formatMailError(err));
          }
        });
      },
    },
    user: {
      changeEmail: {
        enabled: true,
        async sendChangeEmailVerification(data: { newEmail: string; url: string }) {
          runMailInBackground(async () => {
            try {
              await sendEmailChangeVerificationMessage(data.newEmail, data.url);
            } catch (err) {
              console.error('[auth] failed to send email change verification:', formatMailError(err));
            }
          });
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Retry-safe personal account + profile creation (replaces handle_new_user trigger).
          after: async (user) => {
            await ensurePersonalAccountForUser({
              userId: user.id,
              email: user.email,
              fullName: user.name,
            });
          },
        },
        update: {
          after: async (user) => {
            if (user.id && user.email) {
              await syncProfileEmail(user.id, user.email).catch(() => {});
            }
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let cachedAuth: AuthInstance | null = null;
let cachedAuthDb: unknown = null;

/**
 * Lazy Better Auth singleton backed by Mongoose's connected MongoClient/Db.
 */
export async function getAuth(): Promise<AuthInstance> {
  const mongooseInstance = await connectDb();
  const db = mongooseInstance.connection.db;
  const client = mongooseInstance.connection.getClient();
  if (!db) {
    throw new Error('MongoDB database handle is unavailable');
  }
  if (cachedAuth && cachedAuthDb === db) {
    return cachedAuth;
  }
  cachedAuth = createBetterAuth(db, client);
  cachedAuthDb = db;
  return cachedAuth;
}

export function __resetAuthCacheForTests(): void {
  cachedAuth = null;
  cachedAuthDb = null;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image?: string | null;
}

export async function getSessionFromHeaders(
  reqHeaders: Headers,
): Promise<{ user: SessionUser; sessionId: string } | null> {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session?.user) return null;
  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      emailVerified: Boolean(session.user.emailVerified),
      image: session.user.image ?? null,
    },
    sessionId: session.session.id,
  };
}
