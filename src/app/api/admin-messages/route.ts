import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v4 as uuidv4 } from 'uuid';
import { authOptions } from '@/lib/auth';
import { getDb, updateDb, AdminMessage } from '@/lib/db';
import { isAdminOrSuperAdmin, isSuperAdmin } from '@/lib/permissions';

function canViewMessages(user: any): boolean {
  if (!user) return false;
  return isSuperAdmin(user) || isAdminOrSuperAdmin(user) || Boolean(user.canManageUsers);
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = session.user as any;
    if (!canViewMessages(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
    }

    const data = await getDb();
    const messages = [...(data.adminMessages || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const unreadCount = messages.filter((m) => !m.isRead).length;

    return NextResponse.json({ messages, unreadCount });
  } catch (err: any) {
    console.error('Error fetching admin messages:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load messages' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const branchName = String(body.branchName || '').trim();
    const message = String(body.message || '').trim();

    if (!fullName || !email || !branchName) {
      return NextResponse.json(
        { error: 'Full name, email, and branch/zone/province are required.' },
        { status: 400 }
      );
    }

    const newMsg: AdminMessage = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      fullName,
      username: username || email.split('@')[0],
      email,
      phone,
      branchName,
      message: message || `Sign-up account request for ${branchName}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    await updateDb((d) => {
      if (!d.adminMessages) d.adminMessages = [];
      d.adminMessages.push(newMsg);
    });

    return NextResponse.json(
      {
        message: 'Your sign-up request has been sent to the Super Administrator.',
        adminMessage: newMsg,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Error submitting sign-up request:', err);
    return NextResponse.json({ error: err?.message || 'Failed to send sign-up request' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = session.user as any;
    if (!canViewMessages(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const { id, markAllRead } = body;

    await updateDb((d) => {
      if (!d.adminMessages) d.adminMessages = [];
      if (markAllRead) {
        d.adminMessages.forEach((m) => {
          m.isRead = true;
        });
      } else if (id) {
        const found = d.adminMessages.find((m) => m.id === id);
        if (found) found.isRead = true;
      }
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error updating admin message:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update message' }, { status: 500 });
  }
}
