import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account';
import { getSessionFromHeaders } from '@/lib/auth/auth';
import {
  ensurePersonalAccountForUser,
  getAccountContextByUserId,
  updateProfileAllowListed,
} from '@/lib/db/repositories/account.repo';

export async function GET() {
  try {
    // Single session check + single profile/account $lookup (no redundant
    // second lookup and no empty findOneAndUpdate write on GET).
    const session = await getSessionFromHeaders(await headers());
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let full = await getAccountContextByUserId(session.user.id);
    if (!full) {
      await ensurePersonalAccountForUser({
        userId: session.user.id,
        email: session.user.email,
        fullName: session.user.name,
      });
      full = await getAccountContextByUserId(session.user.id);
    }
    if (!full) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    return NextResponse.json({
      profile: full.profile,
      account: {
        id: full.account.id,
        name: full.account.name,
        default_currency: full.account.defaultCurrency ?? 'USD',
        reply_target_minutes: full.account.replyTargetMinutes ?? 5,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getCurrentAccount();
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // Invariant #4: explicit field allow-list only.
    const patch: { fullName?: string; avatarUrl?: string | null; betaFeatures?: string[] } = {};
    if (typeof body.full_name === 'string') patch.fullName = body.full_name.trim();
    if (body.avatar_url === null || typeof body.avatar_url === 'string') {
      patch.avatarUrl = body.avatar_url;
    }
    if (
      Array.isArray(body.beta_features) &&
      body.beta_features.every((item) => typeof item === 'string')
    ) {
      patch.betaFeatures = body.beta_features;
    }

    const updated = await updateProfileAllowListed(ctx.accountId, ctx.userId, patch);
    if (!updated) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }
    return NextResponse.json({ profile: updated });
  } catch (err) {
    return toErrorResponse(err);
  }
}
