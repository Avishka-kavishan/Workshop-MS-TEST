import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { authOptions } from '@/lib/auth';
import { getDb, updateDb } from '@/lib/db';
import { isAdminOrSuperAdmin, isSuperAdmin } from '@/lib/permissions';

function canManageUsers(user: any): boolean {
  if (!user) return false;
  return isSuperAdmin(user) || isAdminOrSuperAdmin(user) || Boolean(user.canManageUsers);
}

function sanitizeUser(u: any, roles: any[], orgs: any[]) {
  const role = roles.find((r) => r.id === u.roleId);
  const org = orgs.find((o) => o.id === u.organizationId);
  const { passwordHash, ...safe } = u;
  return {
    ...safe,
    roleName: role?.name || u.roleId,
    organizationName: org?.name || u.organizationId,
    organizationActive: org ? org.isActive : true,
  };
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = session.user as any;
    if (!canManageUsers(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin or Admin access required' }, { status: 403 });
    }

    const data = await getDb();
    const users = data.users.map((u) => sanitizeUser(u, data.userRoles, data.organizations));

    return NextResponse.json({
      users,
      roles: data.userRoles,
      organizations: data.organizations,
    });
  } catch (err: any) {
    console.error('Error fetching users:', err);
    return NextResponse.json({ error: err?.message || 'Failed to fetch users' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const actor = session.user as any;
    if (!canManageUsers(actor)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin or Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const designation = String(body.designation || '').trim();
    const organizationId = String(body.organizationId || '').trim();
    const requestedRoleId = String(body.roleId || '').trim();
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

    if (!username || !password || !fullName || !organizationId) {
      return NextResponse.json(
        { error: 'Username, password, full name, and branch/organization are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    const data = await getDb();

    const org = data.organizations.find((o) => o.id === organizationId);
    if (!org) {
      return NextResponse.json({ error: 'Selected branch/organization does not exist' }, { status: 400 });
    }

    const existingBranchUser = data.users.find((u) => u.organizationId === organizationId);
    if (existingBranchUser) {
      return NextResponse.json(
        {
          error: `Branch "${org.name}" already has a login account (${existingBranchUser.username}). Each branch can only have one login.`,
        },
        { status: 409 }
      );
    }

    const roleId =
      requestedRoleId ||
      (org.typeId === 'ot-moe' || org.typeId === 'ot-nie'
        ? 'role-moe-officer'
        : 'role-place-coordinator');

    if (roleId === 'role-super-admin' && !isSuperAdmin(actor)) {
      return NextResponse.json(
        { error: 'Only a Super Administrator can register another Super Administrator' },
        { status: 403 }
      );
    }

    const existingUser = data.users.find((u) => u.username.toLowerCase() === username);
    if (existingUser) {
      return NextResponse.json({ error: 'Username is already taken' }, { status: 409 });
    }

    const role = data.userRoles.find((r) => r.id === roleId);
    if (!role) {
      return NextResponse.json({ error: 'Selected role does not exist' }, { status: 400 });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const newUser = {
      id: `user-${uuidv4().slice(0, 8)}`,
      username,
      passwordHash,
      fullName,
      email,
      phone,
      designation: designation || role.name,
      organizationId,
      roleId,
      isActive,
      createdAt: new Date().toISOString(),
    };

    const updated = await updateDb((d) => {
      d.users.push(newUser);
      d.userOrgPermissions.push({
        id: uuidv4(),
        userId: newUser.id,
        organizationId,
        canCreate: role.canCreateWorkshop,
        canView: true,
        canApprove: role.canApproveWorkshop,
      });
    });

    return NextResponse.json(
      {
        user: sanitizeUser(newUser, updated.userRoles, updated.organizations),
        message: 'User registered successfully',
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Error registering user:', err);
    return NextResponse.json({ error: err?.message || 'Failed to register user' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const actor = session.user as any;
    if (!canManageUsers(actor)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin or Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'User id is required' }, { status: 400 });
    }

    if (id === actor.id && body.isActive === false) {
      return NextResponse.json({ error: 'You cannot deactivate your own account' }, { status: 400 });
    }

    if (body.password !== undefined && String(body.password).length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 });
    }

    let targetNotFound = false;
    let updatedUser: any = null;

    const updatedDb = await updateDb((d) => {
      const target = d.users.find((u) => u.id === id);
      if (!target) {
        targetNotFound = true;
        return;
      }

      if (typeof body.isActive === 'boolean') target.isActive = body.isActive;
      if (body.fullName !== undefined && String(body.fullName).trim()) target.fullName = String(body.fullName).trim();
      if (body.email !== undefined) target.email = String(body.email).trim();
      if (body.phone !== undefined) target.phone = String(body.phone).trim();
      if (body.designation !== undefined) target.designation = String(body.designation).trim();
      if (body.organizationId !== undefined && String(body.organizationId).trim()) {
        target.organizationId = String(body.organizationId).trim();
      }
      if (body.roleId !== undefined && String(body.roleId).trim()) {
        target.roleId = String(body.roleId).trim();
      }
      if (body.password && String(body.password).length >= 6) {
        target.passwordHash = bcrypt.hashSync(String(body.password), 10);
      }

      updatedUser = target;
    });

    if (targetNotFound || !updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      user: sanitizeUser(updatedUser, updatedDb.userRoles, updatedDb.organizations),
      message: 'User updated successfully',
    });
  } catch (err: any) {
    console.error('Error updating user:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update user' }, { status: 500 });
  }
}
