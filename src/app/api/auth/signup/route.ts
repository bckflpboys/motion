import { NextResponse } from 'next/server';
import {
  encryptJson,
  encryptText,
  hashPassword,
  hmacEmailLookup,
} from '@/lib/crypto';
import {
  DEFAULT_USER_PREFERENCES,
  getUsersCollection,
  recordSecurityEvent,
} from '@/lib/mongodb';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
    };

    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: 'Please enter your name (2–80 characters).' },
        { status: 400 }
      );
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const users = await getUsersCollection();
    const emailHash = hmacEmailLookup(email);

    const existing = await users.findOne({ emailHash });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    const insertRes = await users.insertOne({
      emailHash,
      emailEnc: encryptText(email),
      nameEnc: encryptText(name),
      passwordHash,
      bioEnc: encryptText(''),
      companyEnc: encryptText(''),
      locationEnc: encryptText(''),
      websiteEnc: encryptText(''),
      preferencesEnc: encryptJson(DEFAULT_USER_PREFERENCES),
      plan: 'creator',
      encryptionVersion: 'aes-256-gcm-v1',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    });

    const userId = insertRes.insertedId.toHexString();
    await recordSecurityEvent(userId, 'signup', 'Account created with AES-256-GCM encryption');

    return NextResponse.json(
      { ok: true, id: userId, name, email },
      { status: 201 }
    );
  } catch (err) {
    console.error('[signup]', err);
    return NextResponse.json(
      { error: 'Could not create account. Please check database connection.' },
      { status: 500 }
    );
  }
}

