import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { decryptText, encryptText } from '@/lib/crypto';
import { getProjectsCollection, recordSecurityEvent } from '@/lib/mongodb';
import { BoardAspectRatio, BoardProject } from '@/types/board';

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const col = await getProjectsCollection();
    const docs = await col.find({ userId }).sort({ updatedAt: -1 }).limit(40).toArray();

    return NextResponse.json({
      projects: docs.map((d) => ({
        id: d._id?.toHexString() || '',
        name: decryptText(d.nameEnc),
        aspectRatio: d.aspectRatio,
        itemCount: d.itemCount,
        duration: d.duration,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })),
    });
  } catch (err) {
    console.error('[account/projects GET]', err);
    return NextResponse.json({ error: 'Failed to load projects' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      project?: BoardProject;
    };

    const proj = body.project;
    if (!proj || !Array.isArray(proj.items)) {
      return NextResponse.json({ error: 'Invalid board project payload.' }, { status: 400 });
    }

    // Strip ephemeral blob URLs before cloud encryption
    const cleanProject: BoardProject = {
      ...proj,
      audio: null,
    };

    const jsonStr = JSON.stringify(cleanProject);
    if (jsonStr.length > 8_000_000) {
      return NextResponse.json(
        { error: 'Project exceeds 8MB cloud storage limit.' },
        { status: 413 }
      );
    }

    const col = await getProjectsCollection();
    const now = new Date();
    const res = await col.insertOne({
      userId,
      nameEnc: encryptText((proj.name || 'Untitled Board').slice(0, 80)),
      aspectRatio: (proj.aspectRatio || '16:9') as BoardAspectRatio,
      itemCount: proj.items.length,
      duration: proj.duration || 10,
      payloadEnc: encryptText(jsonStr),
      createdAt: now,
      updatedAt: now,
    });

    await recordSecurityEvent(
      userId,
      'project_saved',
      `Saved encrypted board "${(proj.name || 'Untitled Board').slice(0, 40)}"`
    );

    return NextResponse.json(
      { ok: true, id: res.insertedId.toHexString() },
      { status: 201 }
    );
  } catch (err) {
    console.error('[account/projects POST]', err);
    return NextResponse.json({ error: 'Failed to save project' }, { status: 500 });
  }
}

