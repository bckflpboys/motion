import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { auth } from '@/auth';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { getUsersCollection, recordSecurityEvent } from '@/lib/mongodb';

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !ObjectId.isValid(userId)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword || '';
    const newPassword = body.newPassword || '';

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    const users = await getUsersCollection();
    const user = await users.findOne({ _id: new ObjectId(userId) });
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 403 });
    }

    const nextHash = await hashPassword(newPassword);
    await users.updateOne(
      { _id: new ObjectId(userId) },
      { $set: { passwordHash: nextHash, updatedAt: new Date() } }
    );
    await recordSecurityEvent(userId, 'password_change', 'Password rotated (bcrypt-12)');

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[account/password POST]', err);
    return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
  }
}

