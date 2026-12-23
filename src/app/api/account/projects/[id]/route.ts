import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { auth } from '@/auth';
import { decryptText } from '@/lib/crypto';
import { getProjectsCollection } from '@/lib/mongodb';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
  }

  try {
    const col = await getProjectsCollection();
    const doc = await col.findOne({ _id: new ObjectId(id), userId });
    if (!doc) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }
    const project = JSON.parse(decryptText(doc.payloadEnc));
    return NextResponse.json({ id, project });
  } catch (err) {
    console.error('[account/projects/:id GET]', err);
    return NextResponse.json({ error: 'Failed to decrypt project' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
  }

  try {
    const col = await getProjectsCollection();
    await col.deleteOne({ _id: new ObjectId(id), userId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[account/projects/:id DELETE]', err);
    return NextResponse.json({ error: 'Failed to delete project' }, { status: 500 });
  }
}

