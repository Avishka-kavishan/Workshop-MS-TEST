import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v4 as uuidv4 } from 'uuid';
import { authOptions } from '@/lib/auth';
import { getDb, updateDb } from '@/lib/db';
import { getPermittedTargetOrganizations, isAdminOrSuperAdmin, isSuperAdmin } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  const data = await getDb();

  const permittedTargetOrgs = user
    ? getPermittedTargetOrganizations(user.id, user.organizationId, user.roleName)
    : data.organizations.filter((o) => o.isActive && o.id !== 'org-moe');

  // Map organizations with type details and resolved province
  const orgById = new Map(data.organizations.map((o) => [o.id, o]));
  const resolveProvince = (org: any) => {
    let curr = org;
    for (let i = 0; i < 4 && curr; i++) {
      if (curr.typeId === 'ot-province') return curr;
      curr = curr.parentId ? orgById.get(curr.parentId) : null;
    }
    return null;
  };

  const populatedOrgs = data.organizations.map((org) => {
    const type = data.organizationTypes.find((t) => t.id === org.typeId);
    const parent = org.parentId ? orgById.get(org.parentId) : undefined;
    const province = resolveProvince(org);
    const workshopCount = data.workshops.filter((w) => (w.placeId === org.id || w.targetOrgId === org.id || w.organizingOrgId === org.id)).length;
    return {
      ...org,
      typeName: type?.name || '',
      level: type?.level || 4,
      parentName: parent?.name || null,
      provinceId: province?.id || null,
      provinceName: province?.name || null,
      workshopCount,
    };
  });

  // Places: All active organizations where a workshop can be held (branches, zones, institutions)
  const places = populatedOrgs.filter((o) => o.isActive && o.id !== 'org-moe');

  // MOE Organizing Branches (active)
  const organizingBranches = populatedOrgs.filter((o) => o.isActive && (o.id.startsWith('org-moe-') || o.id === 'org-nie'));

  // Educational subjects
  const subjects = [
    'Information & Communication Technology',
    'Mathematics',
    'Science & Technology',
    'English Language',
    'Sinhala Language & Literature',
    'Tamil Language & Literature',
    'STEM Education',
    'Commerce & Accounting',
    'Educational Leadership & Administration',
    'Special Needs Education',
    'Health & Physical Education',
    'Aesthetic Studies (Art / Music / Dance)',
  ];

  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2].map(String);

  return NextResponse.json({
    organizations: populatedOrgs,
    organizationTypes: data.organizationTypes || [],
    permittedTargetOrgs,
    places,
    organizingBranches,
    subjects,
    years,
    categories: data.workshopCategories,
    statuses: data.workshopStatuses,
    existingWorkshopNumbers: (data.workshops || []).map((w) => w.workshopNumber).filter(Boolean),
    nextWorkshopNumber: (data.meta?.lastWorkshopNumber || data.workshops.length || 0) + 1,
  });
}

function canManageBranches(user: any): boolean {
  if (!user) return false;
  return isSuperAdmin(user) || isAdminOrSuperAdmin(user) || Boolean(user.canManageOrganizations);
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = session.user as any;
    if (!canManageBranches(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin or Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const name = String(body.name || '').trim();
    const code = String(body.code || '').trim().toUpperCase();
    const typeId = String(body.typeId || 'ot-branch').trim();
    const parentId = body.parentId ? String(body.parentId).trim() : null;
    const unitType = body.unitType === 'location' ? 'location' : 'branch';
    const address = body.address ? String(body.address).trim() : '';
    const phone = body.phone ? String(body.phone).trim() : '';
    const email = body.email ? String(body.email).trim() : '';
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

    if (!name) {
      return NextResponse.json({ error: 'Branch / organization name is required' }, { status: 400 });
    }

    const dbData = await getDb();
    const duplicateName = dbData.organizations.find(
      (o) => o.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicateName) {
      return NextResponse.json({ error: 'A branch or organization with this name already exists' }, { status: 409 });
    }

    const generatedCode = code || name.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase().slice(0, 20);
    const idPrefix =
      typeId === 'ot-moe'
        ? 'org-moe-'
        : typeId === 'ot-zone'
        ? 'org-zone-'
        : typeId === 'ot-school'
        ? 'org-school-'
        : 'org-branch-';
    const newOrg = {
      id: `${idPrefix}${uuidv4().slice(0, 8)}`,
      name,
      code: generatedCode,
      typeId,
      parentId,
      unitType: unitType as 'branch' | 'location',
      address,
      phone,
      email,
      isActive,
      createdAt: new Date().toISOString(),
    };

    await updateDb((d) => {
      d.organizations.push(newOrg);
    });

    return NextResponse.json({ organization: newOrg, message: 'Branch registered successfully' }, { status: 201 });
  } catch (err: any) {
    console.error('Error creating organization:', err);
    return NextResponse.json({ error: err?.message || 'Failed to register branch' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = session.user as any;
    if (!canManageBranches(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin or Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Organization id is required' }, { status: 400 });
    }

    if (id === 'org-moe' && body.isActive === false) {
      return NextResponse.json({ error: 'Root Ministry of Education organization cannot be deactivated' }, { status: 400 });
    }

    let updatedOrg: any = null;
    await updateDb((d) => {
      const org = d.organizations.find((o) => o.id === id);
      if (!org) return;
      if (typeof body.isActive === 'boolean') org.isActive = body.isActive;
      if (body.name !== undefined && String(body.name).trim()) org.name = String(body.name).trim();
      if (body.code !== undefined) org.code = String(body.code).trim().toUpperCase();
      if (body.typeId !== undefined) org.typeId = String(body.typeId).trim();
      if (body.parentId !== undefined) org.parentId = body.parentId ? String(body.parentId).trim() : null;
      if (body.unitType === 'branch' || body.unitType === 'location') org.unitType = body.unitType;
      if (body.address !== undefined) org.address = String(body.address).trim();
      if (body.phone !== undefined) org.phone = String(body.phone).trim();
      if (body.email !== undefined) org.email = String(body.email).trim();
      updatedOrg = { ...org };
    });

    if (!updatedOrg) {
      return NextResponse.json({ error: 'Branch or organization not found' }, { status: 404 });
    }

    return NextResponse.json({ organization: updatedOrg, message: 'Branch updated successfully' });
  } catch (err: any) {
    console.error('Error updating organization:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update branch' }, { status: 500 });
  }
}
