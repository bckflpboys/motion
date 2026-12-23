import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { auth } from '@/auth';
import {
  decryptJson,
  decryptText,
  encryptJson,
  encryptText,
  verifyPassword,
} from '@/lib/crypto';
import {
  DEFAULT_USER_PREFERENCES,
  getProjectsCollection,
  getSecurityEventsCollection,
  getUsersCollection,
  recordSecurityEvent,
  UserPreferences,
} from '@/lib/mongodb';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !ObjectId.isValid(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const users = await getUsersCollection();
    const user = await users.findOne({ _id: new ObjectId(userId) });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const [projectsCol, eventsCol] = await Promise.all([
      getProjectsCollection(),
      getSecurityEventsCollection(),
    ]);

    const [projectCount, events] = await Promise.all([
      projectsCol.countDocuments({ userId }),
      eventsCol.find({ userId }).sort({ createdAt: -1 }).limit(12).toArray(),
    ]);

    const preferences = decryptJson<UserPreferences>(
      user.preferencesEnc,
      DEFAULT_USER_PREFERENCES
    );

    return NextResponse.json({
      profile: {
        id: userId,
        name: decryptText(user.nameEnc),
        email: decryptText(user.emailEnc),
        bio: decryptText(user.bioEnc),
        company: decryptText(user.companyEnc),
        location: decryptText(user.locationEnc),
        website: decryptText(user.websiteEnc),
        plan: user.plan || 'creator',
        encryptionVersion: user.encryptionVersion || 'aes-256-gcm-v1',
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
      },
      preferences,
      stats: {
        projectCount,
      },
      events: events.map((ev) => ({
        id: ev._id?.toHexString() || '',
        action: ev.action,
        summary: ev.summary,
        createdAt: ev.createdAt,
      })),
    });
  } catch (err) {
    console.error('[account/profile GET]', err);
    return NextResponse.json({ error: 'Failed to load profile' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !ObjectId.isValid(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      bio?: string;
      company?: string;
      location?: string;
      website?: string;
      preferences?: Partial<UserPreferences>;
    };

    const users = await getUsersCollection();
    const existing = await users.findOne({ _id: new ObjectId(userId) });
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const $set: Record<string, unknown> = { updatedAt: new Date() };

    if (typeof body.name === 'string') {
      const cleanName = body.name.trim();
      if (cleanName.length < 2 || cleanName.length > 80) {
        return NextResponse.json(
          { error: 'Name must be between 2 and 80 characters.' },
          { status: 400 }
        );
      }
      $set.nameEnc = encryptText(cleanName);
    }
    if (typeof body.bio === 'string') $set.bioEnc = encryptText(body.bio.trim().slice(0, 320));
    if (typeof body.company === 'string')
      $set.companyEnc = encryptText(body.company.trim().slice(0, 100));
    if (typeof body.location === 'string')
      $set.locationEnc = encryptText(body.location.trim().slice(0, 100));
    if (typeof body.website === 'string')
      $set.websiteEnc = encryptText(body.website.trim().slice(0, 180));

    if (body.preferences && typeof body.preferences === 'object') {
      const currentPrefs = decryptJson<UserPreferences>(
        existing.preferencesEnc,
        DEFAULT_USER_PREFERENCES
      );
      const merged: UserPreferences = {
        ...currentPrefs,
        ...body.preferences,
      };
      $set.preferencesEnc = encryptJson(merged);
    }

    await users.updateOne({ _id: new ObjectId(userId) }, { $set });
    await recordSecurityEvent(
      userId,
      'profile_update',
      body.preferences ? 'Updated encrypted workspace preferences' : 'Updated encrypted profile details'
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[account/profile PATCH]', err);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !ObjectId.isValid(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { password?: string };
    const password = body.password || '';
    if (!password) {
      return NextResponse.json({ error: 'Password is required to delete your account.' }, { status: 400 });
    }

    const users = await getUsersCollection();
    const user = await users.findOne({ _id: new ObjectId(userId) });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: 'Incorrect password.' }, { status: 403 });
    }

    const [projectsCol, eventsCol] = await Promise.all([
      getProjectsCollection(),
      getSecurityEventsCollection(),
    ]);

    await Promise.all([
      projectsCol.deleteMany({ userId }),
      eventsCol.deleteMany({ userId }),
      users.deleteOne({ _id: new ObjectId(userId) }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[account/profile DELETE]', err);
    return NextResponse.json({ error: 'Could not delete account' }, { status: 500 });
  }
}

