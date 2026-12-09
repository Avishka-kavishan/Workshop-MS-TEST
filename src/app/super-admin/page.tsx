'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import AppShell from '@/components/layout/AppShell';

interface OrgItem {
  id: string;
  name: string;
  code: string;
  typeId: string;
  typeName?: string;
  level?: number;
  parentId: string | null;
  parentName?: string | null;
  unitType?: 'location' | 'branch';
  address?: string;
  phone?: string;
  email?: string;
  isActive: boolean;
  workshopCount?: number;
}

interface OrgType {
  id: string;
  name: string;
  level: number;
}

interface UserItem {
  id: string;
  username: string;
  fullName: string;
  email?: string;
  phone?: string;
  designation?: string;
  organizationId: string;
  organizationName?: string;
  roleId: string;
  roleName?: string;
  isActive: boolean;
  lastLogin?: string;
  createdAt?: string;
}

interface RoleItem {
  id: string;
  name: string;
  description: string;
}

export default function SuperAdminPage() {
  const { data: session, status } = useSession();
  const currentUser = session?.user as any;

  const [activeTab, setActiveTab] = useState<'branches' | 'users'>('branches');
  const [organizations, setOrganizations] = useState<OrgItem[]>([]);
  const [orgTypes, setOrgTypes] = useState<OrgType[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [branchSearch, setBranchSearch] = useState('');
  const [branchStatusFilter, setBranchStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Register Branch Modal
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    typeId: 'ot-branch',
    parentId: 'org-moe',
    unitType: 'branch' as 'branch' | 'location',
    email: '',
    phone: '',
    address: '',
    isActive: true,
  });

  // Register User Modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: '',
    username: '',
    password: '',
    roleId: 'role-moe-officer',
    organizationId: 'org-moe-ict',
    designation: '',
    email: '',
    phone: '',
    isActive: true,
  });

  const hasAdminAccess =
    currentUser?.roleId === 'role-super-admin' ||
    currentUser?.roleId === 'role-admin' ||
    currentUser?.canManageOrganizations ||
    currentUser?.canManageUsers;

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgRes, userRes] = await Promise.all([
        fetch('/api/organizations'),
        fetch('/api/users'),
      ]);
      if (orgRes.ok) {
        const orgJson = await orgRes.json();
        setOrganizations(orgJson.organizations || []);
        setOrgTypes(orgJson.organizationTypes || []);
      }
      if (userRes.ok) {
        const userJson = await userRes.json();
        setUsers(userJson.users || []);
        setRoles(userJson.roles || []);
      }
    } catch (err) {
      console.error('Failed to load super admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'authenticated' && hasAdminAccess) {
      loadData();
    } else if (status !== 'loading') {
      setLoading(false);
    }
  }, [status, hasAdminAccess]);

  const showToast = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleToggleBranchStatus = async (org: OrgItem) => {
    try {
      const res = await fetch('/api/organizations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: org.id, isActive: !org.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast('error', json.error || 'Failed to update branch status');
        return;
      }
      showToast('success', `${org.name} is now ${!org.isActive ? 'Active' : 'Inactive'}.`);
      await loadData();
    } catch (err) {
      showToast('error', 'Network error while updating branch');
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBranchSaving(true);
    try {
      const res = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branchForm),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast('error', json.error || 'Failed to register branch');
        setBranchSaving(false);
        return;
      }
      showToast('success', `Branch "${json.organization?.name}" registered successfully.`);
      setShowBranchModal(false);
      setBranchForm({
        name: '',
        code: '',
        typeId: 'ot-branch',
        parentId: 'org-moe',
        unitType: 'branch',
        email: '',
        phone: '',
        address: '',
        isActive: true,
      });
      await loadData();
    } catch (err) {
      showToast('error', 'Network error while registering branch');
    } finally {
      setBranchSaving(false);
    }
  };

  const handleToggleUserStatus = async (u: UserItem) => {
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast('error', json.error || 'Failed to update user status');
        return;
      }
      showToast('success', `User ${u.fullName} (${u.username}) is now ${!u.isActive ? 'Active' : 'Inactive'}.`);
      await loadData();
    } catch (err) {
      showToast('error', 'Network error while updating user');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast('error', json.error || 'Failed to register user');
        setUserSaving(false);
        return;
      }
      showToast('success', `User "${json.user?.fullName}" (${json.user?.username}) registered successfully.`);
      setShowUserModal(false);
      setUserForm({
        fullName: '',
        username: '',
        password: '',
        roleId: 'role-moe-officer',
        organizationId: organizations[0]?.id || 'org-moe-ict',
        designation: '',
        email: '',
        phone: '',
        isActive: true,
      });
      await loadData();
    } catch (err) {
      showToast('error', 'Network error while registering user');
    } finally {
      setUserSaving(false);
    }
  };

  const filteredBranches = organizations.filter((org) => {
    const matchesSearch =
      !branchSearch ||
      org.name.toLowerCase().includes(branchSearch.toLowerCase()) ||
      org.code?.toLowerCase().includes(branchSearch.toLowerCase()) ||
      org.typeName?.toLowerCase().includes(branchSearch.toLowerCase());
    const matchesStatus =
      branchStatusFilter === 'all' ||
      (branchStatusFilter === 'active' && org.isActive) ||
      (branchStatusFilter === 'inactive' && !org.isActive);
    return matchesSearch && matchesStatus;
  });

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !userSearch ||
      u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.organizationName || '').toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.roleName || '').toLowerCase().includes(userSearch.toLowerCase());
    const matchesStatus =
      userStatusFilter === 'all' ||
      (userStatusFilter === 'active' && u.isActive) ||
      (userStatusFilter === 'inactive' && !u.isActive);
    return matchesSearch && matchesStatus;
  });

  const activeBranchCount = organizations.filter((o) => o.isActive).length;
  const inactiveBranchCount = organizations.length - activeBranchCount;
  const activeUserCount = users.filter((u) => u.isActive).length;
  const inactiveUserCount = users.length - activeUserCount;

  if (status === 'loading' || loading) {
    return (
      <AppShell>
        <div className="page-container">
          <div className="card" style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading Super Admin Console...
          </div>
        </div>
      </AppShell>
    );
  }

  if (!hasAdminAccess) {
    return (
      <AppShell>
        <div className="page-container">
          <div className="card" style={{ padding: '2.5rem', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🔒</div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.5rem' }}>
              Super Admin Access Required
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              You need Super Administrator or Administrator privileges to register branches and users.
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="page-container">
        {/* Header */}
        <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 className="page-title">🛡️ Super Admin Console</h1>
            <p className="page-subtitle">
              Register branches &amp; organizations, activate or deactivate units, and register system users
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowBranchModal(true)}
            >
              ➕ Register New Branch
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowUserModal(true)}
            >
              👤 Register New User
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            style={{
              padding: '0.85rem 1.25rem',
              borderRadius: 'var(--radius-md)',
              marginBottom: '1.25rem',
              background: feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
              border: `1px solid ${feedback.type === 'success' ? '#10b981' : '#ef4444'}`,
              color: feedback.type === 'success' ? '#065f46' : '#991b1b',
              fontWeight: 600,
              fontSize: '0.9rem',
            }}
          >
            {feedback.type === 'success' ? '✅ ' : '⚠️ '}
            {feedback.message}
          </div>
        )}

        {/* Summary Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          <div className="card" style={{ padding: '1.1rem 1.25rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Total Branches</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)' }}>{organizations.length}</div>
          </div>
          <div className="card" style={{ padding: '1.1rem 1.25rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Active Branches</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669' }}>{activeBranchCount}</div>
          </div>
          <div className="card" style={{ padding: '1.1rem 1.25rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Inactive Branches</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#dc2626' }}>{inactiveBranchCount}</div>
          </div>
          <div className="card" style={{ padding: '1.1rem 1.25rem' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Registered Users</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--teal)' }}>
              {activeUserCount} <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--text-secondary)' }}>/ {users.length} active</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setActiveTab('branches')}
            style={{
              padding: '0.55rem 1.2rem',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '0.9rem',
              background: activeTab === 'branches' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'branches' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            🏛️ Branches &amp; Organizations ({organizations.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            style={{
              padding: '0.55rem 1.2rem',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 700,
              fontSize: '0.9rem',
              background: activeTab === 'users' ? 'var(--primary)' : 'transparent',
              color: activeTab === 'users' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            👥 Users &amp; Accounts ({users.length})
          </button>
        </div>

        {/* Branches Tab */}
        {activeTab === 'branches' && (
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {(['all', 'active', 'inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setBranchStatusFilter(st)}
                    style={{
                      padding: '0.4rem 0.9rem',
                      borderRadius: '999px',
                      border: '1px solid var(--border-default)',
                      background: branchStatusFilter === st ? 'var(--primary)' : 'var(--white)',
                      color: branchStatusFilter === st ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    {st} {st === 'active' ? `(${activeBranchCount})` : st === 'inactive' ? `(${inactiveBranchCount})` : `(${organizations.length})`}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="Search branch name, code, or type..."
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                style={{ maxWidth: '320px' }}
              />
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Branch / Organization</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Code</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Type</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Parent</th>
                    <th style={{ textAlign: 'center', padding: '0.75rem' }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBranches.map((org) => (
                    <tr key={org.id} style={{ borderTop: '1px solid var(--border-light)', opacity: org.isActive ? 1 : 0.7 }}>
                      <td style={{ padding: '0.75rem', fontWeight: 600 }}>
                        {org.name}
                        {org.email && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>{org.email}</div>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', fontSize: '0.85rem', fontFamily: 'monospace' }}>{org.code || '—'}</td>
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{org.typeName || org.typeId}</td>
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{org.parentName || '—'}</td>
                      <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.25rem 0.65rem',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: org.isActive ? '#dcfce7' : '#fee2e2',
                            color: org.isActive ? '#166534' : '#991b1b',
                          }}
                        >
                          {org.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        {org.id === 'org-moe' ? (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Root Org</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleBranchStatus(org)}
                            style={{
                              padding: '0.35rem 0.85rem',
                              borderRadius: '6px',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              background: org.isActive ? '#fee2e2' : '#dcfce7',
                              color: org.isActive ? '#991b1b' : '#166534',
                            }}
                          >
                            {org.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredBranches.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No branches match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {(['all', 'active', 'inactive'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setUserStatusFilter(st)}
                    style={{
                      padding: '0.4rem 0.9rem',
                      borderRadius: '999px',
                      border: '1px solid var(--border-default)',
                      background: userStatusFilter === st ? 'var(--primary)' : 'var(--white)',
                      color: userStatusFilter === st ? '#fff' : 'var(--text-secondary)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    {st} {st === 'active' ? `(${activeUserCount})` : st === 'inactive' ? `(${inactiveUserCount})` : `(${users.length})`}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="Search user, username, role, or branch..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{ maxWidth: '320px' }}
              />
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Full Name</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Username</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Role</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Assigned Branch</th>
                    <th style={{ textAlign: 'center', padding: '0.75rem' }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id} style={{ borderTop: '1px solid var(--border-light)', opacity: u.isActive ? 1 : 0.7 }}>
                      <td style={{ padding: '0.75rem', fontWeight: 600 }}>
                        {u.fullName}
                        {u.email && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 400 }}>{u.email}</div>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontSize: '0.85rem' }}>{u.username}</td>
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            background: u.roleId === 'role-super-admin' ? '#fef3c7' : 'var(--gray-100)',
                            color: u.roleId === 'role-super-admin' ? '#92400e' : 'var(--text-primary)',
                          }}
                        >
                          {u.roleName}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{u.organizationName}</td>
                      <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.25rem 0.65rem',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: u.isActive ? '#dcfce7' : '#fee2e2',
                            color: u.isActive ? '#166534' : '#991b1b',
                          }}
                        >
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        {u.id === currentUser?.id ? (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Current User</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u)}
                            style={{
                              padding: '0.35rem 0.85rem',
                              borderRadius: '6px',
                              border: 'none',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              background: u.isActive ? '#fee2e2' : '#dcfce7',
                              color: u.isActive ? '#991b1b' : '#166534',
                            }}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No users match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Register Branch Modal */}
        {showBranchModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '1rem',
            }}
          >
            <div className="card" style={{ width: '100%', maxWidth: '540px', padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--primary)' }}>🏛️ Register New Branch</h2>
                <button type="button" onClick={() => setShowBranchModal(false)} style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
              </div>
              <form onSubmit={handleCreateBranch} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <label className="form-label">Branch / Organization Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder="e.g. Kandy Zone Planning Branch"
                    value={branchForm.name}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Branch Code</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. ZONE-KANDY-PLAN"
                      value={branchForm.code}
                      onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Unit Type</label>
                    <select
                      className="form-input"
                      value={branchForm.unitType}
                      onChange={(e) => setBranchForm({ ...branchForm, unitType: e.target.value as 'branch' | 'location' })}
                    >
                      <option value="branch">Branch</option>
                      <option value="location">Location (Province/Zone/School)</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Organization Level / Type</label>
                    <select
                      className="form-input"
                      value={branchForm.typeId}
                      onChange={(e) => setBranchForm({ ...branchForm, typeId: e.target.value })}
                    >
                      {orgTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          Level {t.level} — {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Parent Organization</label>
                    <select
                      className="form-input"
                      value={branchForm.parentId}
                      onChange={(e) => setBranchForm({ ...branchForm, parentId: e.target.value })}
                    >
                      <option value="">None (Top Level)</option>
                      {organizations.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="branch@moe.gov.lk"
                      value={branchForm.email}
                      onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Phone</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="011-xxxxxxx"
                      value={branchForm.phone}
                      onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="form-label">Address</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Optional physical address"
                    value={branchForm.address}
                    onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={branchForm.isActive}
                    onChange={(e) => setBranchForm({ ...branchForm, isActive: e.target.checked })}
                  />
                  Activate branch immediately
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowBranchModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={branchSaving}>
                    {branchSaving ? 'Registering...' : 'Register Branch'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Register User Modal */}
        {showUserModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '1rem',
            }}
          >
            <div className="card" style={{ width: '100%', maxWidth: '540px', padding: '1.5rem', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--primary)' }}>👤 Register New User</h2>
                <button type="button" onClick={() => setShowUserModal(false)} style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
              </div>
              <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <label className="form-label">Full Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder="e.g. Kandy Zone ICT Officer"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                  />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Username *</label>
                    <input
                      type="text"
                      className="form-input"
                      required
                      placeholder="e.g. kandy.ict"
                      value={userForm.username}
                      onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Password * (min 6 chars)</label>
                    <input
                      type="password"
                      className="form-input"
                      required
                      minLength={6}
                      placeholder="••••••"
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Role *</label>
                    <select
                      className="form-input"
                      required
                      value={userForm.roleId}
                      onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}
                    >
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Assign Branch / Organization *</label>
                    <select
                      className="form-input"
                      required
                      value={userForm.organizationId}
                      onChange={(e) => setUserForm({ ...userForm, organizationId: e.target.value })}
                    >
                      {organizations.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} {!o.isActive ? '(Inactive)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Designation</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Zonal ICT Coordinator"
                      value={userForm.designation}
                      onChange={(e) => setUserForm({ ...userForm, designation: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="user@moe.gov.lk"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="07x-xxxxxxx"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.88rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={userForm.isActive}
                    onChange={(e) => setUserForm({ ...userForm, isActive: e.target.checked })}
                  />
                  Activate user account immediately
                </label>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowUserModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={userSaving}>
                    {userSaving ? 'Registering...' : 'Register User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
