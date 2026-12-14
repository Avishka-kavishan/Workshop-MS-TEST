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
  provinceId?: string | null;
  provinceName?: string | null;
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

interface AdminMessageItem {
  id: string;
  fullName: string;
  username?: string;
  email: string;
  phone?: string;
  branchName: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function SuperAdminPage() {
  const { data: session, status } = useSession();
  const currentUser = session?.user as any;

  type AdminViewTab = 'users' | 'moe' | 'zones' | 'schools' | 'provinces' | 'all' | 'messages';
  const [activeTab, setActiveTab] = useState<AdminViewTab>('moe');
  const [organizations, setOrganizations] = useState<OrgItem[]>([]);
  const [orgTypes, setOrgTypes] = useState<OrgType[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [adminMessages, setAdminMessages] = useState<AdminMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [branchSearch, setBranchSearch] = useState('');
  const [branchStatusFilter, setBranchStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Register Branch / Zone / School Modal
  type BranchRegMode = 'moe' | 'zone' | 'school';
  const [branchRegMode, setBranchRegMode] = useState<BranchRegMode>('moe');
  const [schoolProvinceId, setSchoolProvinceId] = useState('');
  const [schoolProvinceSearch, setSchoolProvinceSearch] = useState('');
  const [schoolZoneSearch, setSchoolZoneSearch] = useState('');
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: '',
    code: '',
    typeId: 'ot-moe',
    parentId: 'org-moe',
    unitType: 'branch' as 'branch' | 'location',
    email: '',
    phone: '',
    address: '',
    isActive: true,
  });

  const openBranchModal = (mode: BranchRegMode) => {
    setBranchRegMode(mode);
    const firstProvId = organizations.find((o) => o.typeId === 'ot-province')?.id || '';
    const firstZoneInProv =
      organizations.find((o) => o.typeId === 'ot-zone' && o.parentId === firstProvId)?.id || '';
    setSchoolProvinceId(firstProvId);
    setSchoolProvinceSearch('');
    setSchoolZoneSearch('');
    const defaultParent =
      mode === 'moe' ? 'org-moe' : mode === 'zone' ? firstProvId : firstZoneInProv;
    setBranchForm({
      name: '',
      code: '',
      typeId: mode === 'moe' ? 'ot-moe' : mode === 'zone' ? 'ot-zone' : 'ot-school',
      parentId: defaultParent,
      unitType: mode === 'moe' ? 'branch' : 'location',
      email: '',
      phone: '',
      address: '',
      isActive: true,
    });
    setShowBranchModal(true);
  };

  // Register User Modal
  type UserOrgCategory = 'moe' | 'zone' | 'province';
  const [showUserModal, setShowUserModal] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [userOrgCategory, setUserOrgCategory] = useState<UserOrgCategory>('moe');
  const [userOrgSearch, setUserOrgSearch] = useState('');
  const [resetPasswordUser, setResetPasswordUser] = useState<UserItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [userForm, setUserForm] = useState({
    fullName: '',
    username: '',
    password: '',
    organizationId: '',
    designation: '',
    email: '',
    phone: '',
    isActive: true,
  });

  const getOrgCategory = (typeId: string): UserOrgCategory | null => {
    if (typeId === 'ot-moe' || typeId === 'ot-nie') return 'moe';
    if (typeId === 'ot-zone') return 'zone';
    if (typeId === 'ot-province') return 'province';
    return null;
  };

  const filterUserOrgs = (cat: UserOrgCategory, search: string) => {
    const q = search.trim().toLowerCase();
    return organizations.filter((o) => {
      const orgCat = getOrgCategory(o.typeId);
      if (orgCat !== cat) return false;
      if (users.some((u) => u.organizationId === o.id)) return false;
      if (q && !o.name.toLowerCase().includes(q) && !(o.code || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  };

  const hasAdminAccess =
    currentUser?.roleId === 'role-super-admin' ||
    currentUser?.roleId === 'role-admin' ||
    currentUser?.canManageOrganizations ||
    currentUser?.canManageUsers;

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgRes, userRes, msgRes] = await Promise.all([
        fetch('/api/organizations'),
        fetch('/api/users'),
        fetch('/api/admin-messages'),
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
      if (msgRes.ok) {
        const msgJson = await msgRes.json();
        setAdminMessages(msgJson.messages || []);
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

  const handleMarkMessageRead = async (id?: string) => {
    try {
      const res = await fetch('/api/admin-messages', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { markAllRead: true }),
      });
      if (res.ok) {
        setAdminMessages((prev) =>
          prev.map((m) => (!id || m.id === id ? { ...m, isRead: true } : m))
        );
      }
    } catch (err) {
      console.error('Failed to mark message read:', err);
    }
  };

  const unreadMessageCount = adminMessages.filter((m) => !m.isRead).length;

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

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUser) return;
    if (newPassword.length < 6) {
      showToast('error', 'Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('error', 'Passwords do not match.');
      return;
    }
    setResettingPassword(true);
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: resetPasswordUser.id, password: newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast('error', json.error || 'Failed to reset password');
        setResettingPassword(false);
        return;
      }
      showToast('success', `Password reset successfully for ${resetPasswordUser.fullName} (${resetPasswordUser.username}).`);
      setResetPasswordUser(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      showToast('error', 'Network error while resetting password');
    } finally {
      setResettingPassword(false);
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
        organizationId: '',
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

  const matchesTabCategory = (org: OrgItem, tab: AdminViewTab) => {
    if (tab === 'moe') return org.typeId === 'ot-moe' || org.typeId === 'ot-nie';
    if (tab === 'zones') return org.typeId === 'ot-zone';
    if (tab === 'schools') return org.typeId === 'ot-school';
    if (tab === 'provinces') return org.typeId === 'ot-province';
    return true;
  };

  const tabOrganizations = organizations.filter((org) => matchesTabCategory(org, activeTab));
  const tabActiveBranchCount = tabOrganizations.filter((o) => o.isActive).length;
  const tabInactiveBranchCount = tabOrganizations.length - tabActiveBranchCount;

  const filteredBranches = tabOrganizations.filter((org) => {
    const matchesProvince =
      (activeTab !== 'zones' && activeTab !== 'schools' && activeTab !== 'all') ||
      provinceFilter === 'all' ||
      org.provinceId === provinceFilter;
    const matchesSearch =
      !branchSearch ||
      org.name.toLowerCase().includes(branchSearch.toLowerCase()) ||
      org.code?.toLowerCase().includes(branchSearch.toLowerCase()) ||
      org.typeName?.toLowerCase().includes(branchSearch.toLowerCase()) ||
      (org.provinceName || '').toLowerCase().includes(branchSearch.toLowerCase());
    const matchesStatus =
      branchStatusFilter === 'all' ||
      (branchStatusFilter === 'active' && org.isActive) ||
      (branchStatusFilter === 'inactive' && !org.isActive);
    return matchesProvince && matchesSearch && matchesStatus;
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
  const moeBranchCount = organizations.filter((o) => o.typeId === 'ot-moe' || o.typeId === 'ot-nie').length;
  const zoneCount = organizations.filter((o) => o.typeId === 'ot-zone').length;
  const schoolCount = organizations.filter((o) => o.typeId === 'ot-school').length;
  const provinceCount = organizations.filter((o) => o.typeId === 'ot-province').length;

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
              onClick={() => openBranchModal('moe')}
            >
              ➕ Register Branch / Unit
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const firstAvailable = filterUserOrgs('moe', '')[0];
                setUserOrgCategory('moe');
                setUserOrgSearch('');
                setUserForm((prev) => ({
                  ...prev,
                  organizationId: firstAvailable?.id || '',
                }));
                setShowUserModal(true);
              }}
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
            gap: '1rem',
            marginBottom: '1.5rem',
          }}
        >
          {(
            [
              {
                key: 'users' as const,
                label: '👥 Users',
                count: users.length,
                color: 'var(--teal)',
                sub: `${activeUserCount} active • ${inactiveUserCount} inactive`,
              },
              {
                key: 'moe' as const,
                label: '🏛️ MOE Branches',
                count: moeBranchCount,
                color: 'var(--primary)',
                sub: 'View MOE branches',
              },
              {
                key: 'zones' as const,
                label: '🗺️ Zones',
                count: zoneCount,
                color: '#2563eb',
                sub: 'View zonal offices',
              },
              {
                key: 'schools' as const,
                label: '🏫 Schools',
                count: schoolCount,
                color: '#7c3aed',
                sub: 'View national schools',
              },
              {
                key: 'provinces' as const,
                label: '📍 Provinces',
                count: provinceCount,
                color: '#d97706',
                sub: 'View provinces',
              },
              {
                key: 'all' as const,
                label: '📊 Total Units',
                count: organizations.length,
                color: '#059669',
                sub: `${activeBranchCount} active • ${inactiveBranchCount} inactive`,
              },
            ]
          ).map((card) => {
            const isSelected = activeTab === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setActiveTab(card.key)}
                className="card"
                style={{
                  padding: '1.1rem 1.25rem',
                  textAlign: 'left',
                  cursor: 'pointer',
                  border: isSelected ? `2px solid ${card.color}` : '1px solid var(--border-light)',
                  boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.08)' : undefined,
                }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{card.label}</div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: card.color }}>{card.count}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{card.sub}</div>
              </button>
            );
          })}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem', borderBottom: '2px solid var(--border-light)', paddingBottom: '0.5rem' }}>
          {(
            [
              { key: 'users' as const, label: `👥 Users (${users.length})` },
              { key: 'moe' as const, label: `🏛️ MOE Branches (${moeBranchCount})` },
              { key: 'zones' as const, label: `🗺️ Zones (${zoneCount})` },
              { key: 'schools' as const, label: `🏫 Schools (${schoolCount})` },
              { key: 'provinces' as const, label: `📍 Provinces (${provinceCount})` },
              { key: 'all' as const, label: `📊 All Units (${organizations.length})` },
              {
                key: 'messages' as const,
                label:
                  unreadMessageCount > 0
                    ? `💬 Messages (${adminMessages.length} • ${unreadMessageCount} new)`
                    : `💬 Messages (${adminMessages.length})`,
              },
            ]
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              style={{
                padding: '0.55rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.86rem',
                background: activeTab === t.key ? 'var(--primary)' : 'transparent',
                color: activeTab === t.key ? '#fff' : 'var(--text-secondary)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Organizations / Category Tab */}
        {activeTab !== 'users' && activeTab !== 'messages' && (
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
                    {st} {st === 'active' ? `(${tabActiveBranchCount})` : st === 'inactive' ? `(${tabInactiveBranchCount})` : `(${tabOrganizations.length})`}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {(activeTab === 'zones' || activeTab === 'schools' || activeTab === 'all') && (
                  <select
                    className="form-input"
                    aria-label="Filter by Province"
                    value={provinceFilter}
                    onChange={(e) => setProvinceFilter(e.target.value)}
                    style={{ width: '230px' }}
                  >
                    <option value="all">All Provinces ({provinceCount})</option>
                    {organizations
                      .filter((o) => o.typeId === 'ot-province')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                )}
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search name, code, or province..."
                  value={branchSearch}
                  onChange={(e) => setBranchSearch(e.target.value)}
                  style={{ width: '250px' }}
                />
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Branch / Organization</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Code</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Type</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Parent / Zone</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Province</th>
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
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{org.provinceName || '—'}</td>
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
                      <td style={{ padding: '0.75rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setResetPasswordUser(u);
                              setNewPassword('');
                              setConfirmPassword('');
                            }}
                            style={{
                              padding: '0.35rem 0.75rem',
                              borderRadius: '6px',
                              border: '1px solid var(--border-default)',
                              cursor: 'pointer',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              background: 'var(--white)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            🔑 Reset Password
                          </button>
                          {u.id === currentUser?.id ? (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '0 0.35rem' }}>
                              Current User
                            </span>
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
                        </div>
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

        {/* Messages Tab */}
        {activeTab === 'messages' && (
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                  💬 Sign-Up Requests &amp; Messages
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                  Account requests submitted from the login page
                </p>
              </div>
              {unreadMessageCount > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleMarkMessageRead()}
                >
                  ✓ Mark All as Read
                </button>
              )}
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Sender</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Requested Branch / Unit</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Message</th>
                    <th style={{ textAlign: 'left', padding: '0.75rem' }}>Received</th>
                    <th style={{ textAlign: 'center', padding: '0.75rem' }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '0.75rem' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {adminMessages.map((m) => (
                    <tr
                      key={m.id}
                      style={{
                        borderTop: '1px solid var(--border-light)',
                        background: m.isRead ? 'transparent' : 'rgba(141, 21, 58, 0.03)',
                      }}
                    >
                      <td style={{ padding: '0.75rem' }}>
                        <div style={{ fontWeight: 700 }}>{m.fullName}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{m.email}</div>
                        {m.phone && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{m.phone}</div>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', fontWeight: 600, fontSize: '0.86rem' }}>{m.branchName}</td>
                      <td style={{ padding: '0.75rem', fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: '320px' }}>
                        {m.message}
                      </td>
                      <td style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>
                        {new Date(m.createdAt).toLocaleString()}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'center' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            background: m.isRead ? 'var(--gray-100)' : '#fef3c7',
                            color: m.isRead ? 'var(--text-secondary)' : '#92400e',
                          }}
                        >
                          {m.isRead ? 'Read' : 'New'}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                          {!m.isRead && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleMarkMessageRead(m.id)}
                            >
                              Mark Read
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              if (!m.isRead) handleMarkMessageRead(m.id);
                              const matchedOrg = organizations.find(
                                (o) =>
                                  getOrgCategory(o.typeId) !== null &&
                                  !users.some((u) => u.organizationId === o.id) &&
                                  o.name.toLowerCase().includes(m.branchName.toLowerCase())
                              );
                              const targetCat = matchedOrg ? getOrgCategory(matchedOrg.typeId) || 'moe' : 'moe';
                              const fallbackOrg = filterUserOrgs(targetCat, '')[0];
                              setUserOrgCategory(targetCat);
                              setUserOrgSearch('');
                              setUserForm({
                                fullName: m.fullName,
                                username: m.username || m.email.split('@')[0],
                                password: '',
                                organizationId: matchedOrg?.id || fallbackOrg?.id || '',
                                designation: '',
                                email: m.email,
                                phone: m.phone || '',
                                isActive: true,
                              });
                              setShowUserModal(true);
                            }}
                          >
                            Register User
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {adminMessages.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                        No sign-up messages yet.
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
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--primary)' }}>
                  🏛️ Register Branch / Unit
                </h2>
                <button type="button" onClick={() => setShowBranchModal(false)} style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer' }}>✕</button>
              </div>
              <form onSubmit={handleCreateBranch} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <label className="form-label">Registration Category *</label>
                  <select
                    className="form-input"
                    required
                    value={branchRegMode}
                    onChange={(e) => {
                      const mode = e.target.value as BranchRegMode;
                      setBranchRegMode(mode);
                      const firstProvId = organizations.find((o) => o.typeId === 'ot-province')?.id || '';
                      const firstZoneInProv =
                        organizations.find((o) => o.typeId === 'ot-zone' && o.parentId === firstProvId)?.id || '';
                      if (mode === 'school') {
                        setSchoolProvinceId(firstProvId);
                        setSchoolProvinceSearch('');
                        setSchoolZoneSearch('');
                      }
                      const defaultParent =
                        mode === 'moe' ? 'org-moe' : mode === 'zone' ? firstProvId : firstZoneInProv;
                      setBranchForm((prev) => ({
                        ...prev,
                        typeId:
                          mode === 'moe'
                            ? 'ot-moe'
                            : mode === 'zone'
                            ? 'ot-zone'
                            : 'ot-school',
                        unitType: mode === 'moe' ? 'branch' : 'location',
                        parentId: defaultParent,
                      }));
                    }}
                  >
                    <option value="moe">🏛️ MOE Branch</option>
                    <option value="school">🏫 National School</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">
                    {branchRegMode === 'moe'
                      ? 'MOE Branch Name *'
                      : branchRegMode === 'zone'
                      ? 'Zone Name *'
                      : 'National School Name *'}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    required
                    placeholder={
                      branchRegMode === 'moe'
                        ? 'e.g. MOE Science & Technology Branch'
                        : branchRegMode === 'zone'
                        ? 'e.g. Kurunegala Zonal Education Office'
                        : 'e.g. Royal College, Colombo'
                    }
                    value={branchForm.name}
                    onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                  />
                </div>
                {branchRegMode === 'school' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div>
                      <label className="form-label">Province *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Search province..."
                        value={schoolProvinceSearch}
                        onChange={(e) => {
                          const q = e.target.value;
                          setSchoolProvinceSearch(q);
                          const ql = q.trim().toLowerCase();
                          const matchingProvs = organizations.filter(
                            (o) => o.typeId === 'ot-province' && (!ql || o.name.toLowerCase().includes(ql))
                          );
                          if (matchingProvs.length > 0 && !matchingProvs.some((p) => p.id === schoolProvinceId)) {
                            const nextProv = matchingProvs[0].id;
                            setSchoolProvinceId(nextProv);
                            const firstZone = organizations.find(
                              (o) => o.typeId === 'ot-zone' && o.parentId === nextProv
                            );
                            setBranchForm((prev) => ({ ...prev, parentId: firstZone?.id || '' }));
                          }
                        }}
                        style={{ marginBottom: '0.4rem', fontSize: '0.84rem' }}
                      />
                      <select
                        className="form-input"
                        required
                        value={schoolProvinceId}
                        onChange={(e) => {
                          const provId = e.target.value;
                          setSchoolProvinceId(provId);
                          setSchoolZoneSearch('');
                          const firstZone = organizations.find(
                            (o) => o.typeId === 'ot-zone' && o.parentId === provId
                          );
                          setBranchForm((prev) => ({
                            ...prev,
                            parentId: firstZone?.id || '',
                          }));
                        }}
                      >
                        <option value="" disabled>
                          Select Province...
                        </option>
                        {organizations
                          .filter((o) => {
                            if (o.typeId !== 'ot-province') return false;
                            const ql = schoolProvinceSearch.trim().toLowerCase();
                            return !ql || o.name.toLowerCase().includes(ql);
                          })
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Zone *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Search zone..."
                        value={schoolZoneSearch}
                        onChange={(e) => {
                          const q = e.target.value;
                          setSchoolZoneSearch(q);
                          const ql = q.trim().toLowerCase();
                          const matchingZones = organizations.filter(
                            (o) =>
                              o.typeId === 'ot-zone' &&
                              o.parentId === schoolProvinceId &&
                              (!ql || o.name.toLowerCase().includes(ql))
                          );
                          if (
                            matchingZones.length > 0 &&
                            !matchingZones.some((z) => z.id === branchForm.parentId)
                          ) {
                            setBranchForm((prev) => ({ ...prev, parentId: matchingZones[0].id }));
                          }
                        }}
                        style={{ marginBottom: '0.4rem', fontSize: '0.84rem' }}
                      />
                      <select
                        className="form-input"
                        required
                        value={branchForm.parentId}
                        onChange={(e) => setBranchForm({ ...branchForm, parentId: e.target.value })}
                      >
                        <option value="" disabled>
                          Select Zone...
                        </option>
                        {organizations
                          .filter((o) => {
                            if (o.typeId !== 'ot-zone' || o.parentId !== schoolProvinceId) return false;
                            const ql = schoolZoneSearch.trim().toLowerCase();
                            return !ql || o.name.toLowerCase().includes(ql);
                          })
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                ) : branchRegMode === 'moe' ? (
                  <div>
                    <label className="form-label">Branch Code</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. MOE-SCI"
                      value={branchForm.code}
                      onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                    />
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div>
                      <label className="form-label">Zone Code</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. ZONE-KURUNEGALA"
                        value={branchForm.code}
                        onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label">Provincial Department *</label>
                      <select
                        className="form-input"
                        required
                        value={branchForm.parentId}
                        onChange={(e) => setBranchForm({ ...branchForm, parentId: e.target.value })}
                      >
                        <option value="" disabled>
                          Select Province...
                        </option>
                        {organizations
                          .filter((o) => o.typeId === 'ot-province')
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}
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
                    {branchSaving ? 'Registering...' : 'Register'}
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
                <div>
                  <label className="form-label">Assign Branch / Organization *</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <select
                      className="form-input"
                      aria-label="Filter by category"
                      value={userOrgCategory}
                      onChange={(e) => {
                        const nextCat = e.target.value as UserOrgCategory;
                        setUserOrgCategory(nextCat);
                        const matches = filterUserOrgs(nextCat, userOrgSearch);
                        const stillValid = matches.some(
                          (o) => o.id === userForm.organizationId && !users.some((u) => u.organizationId === o.id)
                        );
                        if (!stillValid) {
                          const firstFree = matches.find((o) => !users.some((u) => u.organizationId === o.id));
                          setUserForm((prev) => ({ ...prev, organizationId: firstFree?.id || '' }));
                        }
                      }}
                    >
                      <option value="moe">🏛️ MOE Branches</option>
                      <option value="zone">🗺️ Zones</option>
                      <option value="province">📍 Provinces</option>
                    </select>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={
                        userOrgCategory === 'moe'
                          ? 'Search MOE branch...'
                          : userOrgCategory === 'zone'
                          ? 'Search zone...'
                          : 'Search province...'
                      }
                      value={userOrgSearch}
                      onChange={(e) => {
                        const nextSearch = e.target.value;
                        setUserOrgSearch(nextSearch);
                        const matches = filterUserOrgs(userOrgCategory, nextSearch);
                        const stillValid = matches.some((o) => o.id === userForm.organizationId);
                        if (!stillValid) {
                          setUserForm((prev) => ({ ...prev, organizationId: matches[0]?.id || '' }));
                        }
                      }}
                    />
                  </div>
                  {(() => {
                    const filteredOrgs = filterUserOrgs(userOrgCategory, userOrgSearch);
                    return (
                      <select
                        className="form-input"
                        required
                        value={userForm.organizationId}
                        onChange={(e) => setUserForm({ ...userForm, organizationId: e.target.value })}
                      >
                        <option value="" disabled>
                          {filteredOrgs.length === 0
                            ? `No available ${
                                userOrgCategory === 'moe'
                                  ? 'MOE branches'
                                  : userOrgCategory === 'zone'
                                  ? 'zones'
                                  : 'provinces'
                              } without a login`
                            : `Select ${
                                userOrgCategory === 'moe'
                                  ? 'MOE branch'
                                  : userOrgCategory === 'zone'
                                  ? 'zone'
                                  : 'province'
                              }...`}
                        </option>
                        {filteredOrgs.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                            {!o.isActive ? ' (Inactive)' : ''}
                          </option>
                        ))}
                      </select>
                    );
                  })()}
                  {organizations.every((o) => users.some((u) => u.organizationId === o.id)) && (
                    <p style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', color: 'var(--error)' }}>
                      Every branch already has a login account. Register a new branch first.
                    </p>
                  )}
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
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={userSaving || !userForm.organizationId}
                  >
                    {userSaving ? 'Registering...' : 'Register User'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetPasswordUser && (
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
            <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                  🔑 Reset User Password
                </h2>
                <button
                  type="button"
                  onClick={() => setResetPasswordUser(null)}
                  style={{ border: 'none', background: 'transparent', fontSize: '1.2rem', cursor: 'pointer' }}
                >
                  ✕
                </button>
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Set a new password for <strong>{resetPasswordUser.fullName}</strong>{' '}
                (<span style={{ fontFamily: 'monospace' }}>{resetPasswordUser.username}</span>).
              </p>
              <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div>
                  <label className="form-label">New Password * (min 6 chars)</label>
                  <input
                    type="password"
                    className="form-input"
                    required
                    minLength={6}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoFocus
                  />
                </div>
                <div>
                  <label className="form-label">Confirm New Password *</label>
                  <input
                    type="password"
                    className="form-input"
                    required
                    minLength={6}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setResetPasswordUser(null)}
                    disabled={resettingPassword}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={resettingPassword}>
                    {resettingPassword ? 'Resetting...' : 'Reset Password'}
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
