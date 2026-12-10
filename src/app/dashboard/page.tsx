'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import AppShell from '@/components/layout/AppShell';
import DashboardCalendar from '@/components/dashboard/DashboardCalendar';
import { computeWorkshopStatus } from '@/lib/workshopStatus';

export default function DashboardPage() {
  const { data: session } = useSession();
  const [workshops, setWorkshops] = useState<any[]>([]);
  const [places, setPlaces] = useState<any[]>([]);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [resourcePersons, setResourcePersons] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [branchProgress, setBranchProgress] = useState<any[]>([]);
  const [branchSummary, setBranchSummary] = useState<any>({
    totalBranches: 0,
    avgOverallProgress: 0,
    totalAipActivities: 0,
    approvedPlans: 0,
  });
  const [branchSearch, setBranchSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedAdminCard, setSelectedAdminCard] = useState<
    'users' | 'moe' | 'zones' | 'schools' | 'provinces' | 'all'
  >('users');
  const [adminDetailSearch, setAdminDetailSearch] = useState('');
  const [adminProvinceFilter, setAdminProvinceFilter] = useState('all');

  const user = session?.user as any;
  const isSuperAdminUser =
    user?.roleId === 'role-super-admin' ||
    user?.roleName === 'Super Administrator' ||
    user?.username === 'superadmin';

  const loadDashboard = async () => {
    try {
      const [wsRes, orgRes, notifRes, rpRes, bpRes] = await Promise.all([
        fetch('/api/workshops'),
        fetch('/api/organizations'),
        fetch('/api/notifications'),
        fetch('/api/resource-persons'),
        fetch('/api/dashboard/branch-progress'),
      ]);

      if (wsRes.ok) {
        const wsJson = await wsRes.json();
        setWorkshops(wsJson.workshops || []);
      }

      if (orgRes.ok) {
        const orgJson = await orgRes.json();
        setPlaces(orgJson.places || []);
        setOrganizations(orgJson.organizations || []);
      }

      if (notifRes.ok) {
        const notifJson = await notifRes.json();
        setNotifications(notifJson.notifications || []);
      }

      if (rpRes.ok) {
        const rpJson = await rpRes.json();
        setResourcePersons(rpJson.resourcePersons || []);
      }

      if (bpRes.ok) {
        const bpJson = await bpRes.json();
        setBranchProgress(bpJson.branchProgress || []);
        if (bpJson.summary) setBranchSummary(bpJson.summary);
      }
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!isSuperAdminUser) return;
    fetch('/api/users')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.users) setAdminUsers(json.users);
      })
      .catch((err) => console.error('Failed to load users for super admin dashboard', err));
  }, [isSuperAdminUser]);

  const superAdminStats = useMemo(() => {
    const activeUsers = adminUsers.filter((u) => u.isActive).length;
    const activeOrgs = organizations.filter((o) => o.isActive).length;
    return {
      totalUsers: adminUsers.length,
      activeUsers,
      inactiveUsers: adminUsers.length - activeUsers,
      moeBranches: organizations.filter((o) => o.typeId === 'ot-moe' || o.typeId === 'ot-nie').length,
      zones: organizations.filter((o) => o.typeId === 'ot-zone').length,
      schools: organizations.filter((o) => o.typeId === 'ot-school').length,
      provinces: organizations.filter((o) => o.typeId === 'ot-province').length,
      totalOrgs: organizations.length,
      activeOrgs,
      inactiveOrgs: organizations.length - activeOrgs,
    };
  }, [adminUsers, organizations]);

  const handleStatusChange = async (workshopId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/workshops/${workshopId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const wsRes = await fetch('/api/workshops');
        if (wsRes.ok) {
          const wsJson = await wsRes.json();
          setWorkshops(wsJson.workshops || []);
        }
      }
    } catch (err) {
      console.error('Failed to update workshop status:', err);
    }
  };

  // 1. Total Workshops Breakdown (Completed vs Pending)
  const totalWorkshops = workshops.length;
  const completedWorkshops = workshops.filter((w) => {
    const st = computeWorkshopStatus(w).status;
    return st === 'Completed';
  }).length;
  const pendingWorkshops = Math.max(0, totalWorkshops - completedWorkshops);

  // 2. Total Participants / Trainees Breakdown (Completed vs Pending)
  const totalTrainees = workshops.reduce((sum, w) => sum + (w.traineeCount || 0), 0);
  const completedTrainees = workshops
    .filter((w) => computeWorkshopStatus(w).status === 'Completed')
    .reduce((sum, w) => sum + (w.traineeCount || 0), 0);
  const pendingTrainees = Math.max(0, totalTrainees - completedTrainees);

  // 3. Resource Persons (Total Count only)
  const totalResourcePersons = resourcePersons.length > 0
    ? resourcePersons.length
    : workshops.reduce((sum, w) => sum + (w.resourcePersonCount || 0), 0);

  // 4. Universal Search filtering across all workshop fields
  const filteredWorkshops = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return workshops;

    return workshops.filter((ws) => {
      const statusObj = computeWorkshopStatus(ws);
      const num = (ws.workshopNumber || '').toLowerCase();
      const title = (ws.title || '').toLowerCase();
      const status = (statusObj.status || '').toLowerCase();
      const statusName = (ws.statusName || '').toLowerCase();
      const subject = (ws.subject || '').toLowerCase();
      const place = (ws.placeName || ws.targetOrgName || '').toLowerCase();
      const branch = (ws.branch || ws.organizingOrgName || '').toLowerCase();
      const year = String(ws.year || '').toLowerCase();
      const dates = `${ws.startDate || ''} ${ws.endDate || ''}`.toLowerCase();
      const aim = (ws.aim || ws.objective || '').toLowerCase();

      return (
        num.includes(q) ||
        title.includes(q) ||
        status.includes(q) ||
        statusName.includes(q) ||
        subject.includes(q) ||
        place.includes(q) ||
        branch.includes(q) ||
        year.includes(q) ||
        dates.includes(q) ||
        aim.includes(q)
      );
    });
  }, [workshops, searchQuery]);

  return (
    <AppShell>
      <div className="page-container dashboard-container">
        
        {/* ── Welcome Banner (matching wireframe) ── */}
        <div className="welcome-banner">
          <div>
            <h1 className="welcome-title">
              Welcome , {user?.name || 'MOE Planning Branch'}.
            </h1>
            <p className="welcome-subtitle">
              Branch / Unit : <strong>{user?.name || user?.organizationName || 'MOE Planning Branch'}</strong>.
            </p>
          </div>

          <div className="welcome-actions">
            {isSuperAdminUser ? (
              <Link href="/super-admin" className="btn btn-primary" style={{ fontWeight: 600 }}>
                🛡️ Open Super Admin Console
              </Link>
            ) : (
              <>
                <Link href="/workshops/new" className="btn btn-primary" style={{ fontWeight: 600 }}>
                  + Schedule a new workshop
                </Link>
                <Link href="/resource-persons/new" className="btn btn-secondary" style={{ fontWeight: 600 }}>
                  + add resource persons.
                </Link>
              </>
            )}
          </div>
        </div>

        {isSuperAdminUser ? (
          <>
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
                    count: superAdminStats.totalUsers,
                    color: 'var(--teal)',
                    sub: `${superAdminStats.activeUsers} active • ${superAdminStats.inactiveUsers} inactive`,
                  },
                  {
                    key: 'moe' as const,
                    label: '🏛️ MOE Branches',
                    count: superAdminStats.moeBranches,
                    color: 'var(--primary)',
                    sub: 'Click to view list',
                  },
                  {
                    key: 'zones' as const,
                    label: '🗺️ Zones',
                    count: superAdminStats.zones,
                    color: '#2563eb',
                    sub: 'Click to view list',
                  },
                  {
                    key: 'schools' as const,
                    label: '🏫 Schools',
                    count: superAdminStats.schools,
                    color: '#7c3aed',
                    sub: 'Click to view list',
                  },
                  {
                    key: 'provinces' as const,
                    label: '📍 Provinces',
                    count: superAdminStats.provinces,
                    color: '#d97706',
                    sub: 'Click to view list',
                  },
                  {
                    key: 'all' as const,
                    label: '📊 Total Units',
                    count: superAdminStats.totalOrgs,
                    color: '#059669',
                    sub: `${superAdminStats.activeOrgs} active • ${superAdminStats.inactiveOrgs} inactive`,
                  },
                ]
              ).map((card) => {
                const isSelected = selectedAdminCard === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => {
                      setSelectedAdminCard(card.key);
                      setAdminDetailSearch('');
                    }}
                    className="card"
                    style={{
                      padding: '1.1rem 1.25rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: isSelected ? `2px solid ${card.color}` : '1px solid var(--border-light)',
                      boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.08)' : undefined,
                      transition: 'transform 120ms ease, border-color 120ms ease',
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {card.label}
                    </div>
                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: card.color }}>
                      {loading ? '...' : card.count}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {card.sub}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedAdminCard && (
              <div className="card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1rem', borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem' }}>
                  {(
                    [
                      { key: 'users' as const, label: `👥 Users (${superAdminStats.totalUsers})` },
                      { key: 'moe' as const, label: `🏛️ MOE Branches (${superAdminStats.moeBranches})` },
                      { key: 'zones' as const, label: `🗺️ Zones (${superAdminStats.zones})` },
                      { key: 'schools' as const, label: `🏫 Schools (${superAdminStats.schools})` },
                      { key: 'provinces' as const, label: `📍 Provinces (${superAdminStats.provinces})` },
                      { key: 'all' as const, label: `📊 All Units (${superAdminStats.totalOrgs})` },
                    ]
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setSelectedAdminCard(t.key);
                        setAdminDetailSearch('');
                      }}
                      style={{
                        padding: '0.45rem 0.85rem',
                        borderRadius: 'var(--radius-md)',
                        border: 'none',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        background: selectedAdminCard === t.key ? 'var(--primary)' : 'var(--gray-100)',
                        color: selectedAdminCard === t.key ? '#fff' : 'var(--text-secondary)',
                      }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                      {selectedAdminCard === 'users'
                        ? '👥 Registered Users'
                        : selectedAdminCard === 'moe'
                        ? '🏛️ MOE Branches'
                        : selectedAdminCard === 'zones'
                        ? '🗺️ Zonal Education Offices'
                        : selectedAdminCard === 'schools'
                        ? '🏫 National Schools'
                        : selectedAdminCard === 'provinces'
                        ? '📍 Provincial Departments of Education'
                        : '📊 All Organizational Units'}
                    </h2>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    {(selectedAdminCard === 'zones' || selectedAdminCard === 'schools' || selectedAdminCard === 'all') && (
                      <select
                        className="form-input"
                        aria-label="Filter by Province"
                        value={adminProvinceFilter}
                        onChange={(e) => setAdminProvinceFilter(e.target.value)}
                        style={{ width: '230px' }}
                      >
                        <option value="all">All Provinces (9)</option>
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
                      placeholder="Search..."
                      value={adminDetailSearch}
                      onChange={(e) => setAdminDetailSearch(e.target.value)}
                      style={{ width: '220px' }}
                    />
                    <Link href="/super-admin" className="btn btn-secondary btn-sm">
                      Manage in Console →
                    </Link>
                  </div>
                </div>

                {selectedAdminCard === 'users' ? (
                  <div style={{ overflowX: 'auto', maxHeight: '380px', overflowY: 'auto' }}>
                    <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Full Name</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Username</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Role</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Assigned Branch</th>
                          <th style={{ textAlign: 'center', padding: '0.65rem' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminUsers
                          .filter((u) => {
                            const q = adminDetailSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              u.fullName?.toLowerCase().includes(q) ||
                              u.username?.toLowerCase().includes(q) ||
                              u.organizationName?.toLowerCase().includes(q) ||
                              u.roleName?.toLowerCase().includes(q)
                            );
                          })
                          .map((u) => (
                            <tr key={u.id} style={{ borderTop: '1px solid var(--border-light)' }}>
                              <td style={{ padding: '0.65rem', fontWeight: 600 }}>{u.fullName}</td>
                              <td style={{ padding: '0.65rem', fontFamily: 'monospace', fontSize: '0.84rem' }}>{u.username}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem' }}>{u.roleName}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{u.organizationName}</td>
                              <td style={{ padding: '0.65rem', textAlign: 'center' }}>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    background: u.isActive ? '#dcfce7' : '#fee2e2',
                                    color: u.isActive ? '#166534' : '#991b1b',
                                  }}
                                >
                                  {u.isActive ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto', maxHeight: '380px', overflowY: 'auto' }}>
                    <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Name</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Code</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Type</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Parent / Zone</th>
                          <th style={{ textAlign: 'left', padding: '0.65rem' }}>Province</th>
                          <th style={{ textAlign: 'center', padding: '0.65rem' }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {organizations
                          .filter((o) => {
                            if (selectedAdminCard === 'moe' && o.typeId !== 'ot-moe' && o.typeId !== 'ot-nie') return false;
                            if (selectedAdminCard === 'zones' && o.typeId !== 'ot-zone') return false;
                            if (selectedAdminCard === 'schools' && o.typeId !== 'ot-school') return false;
                            if (selectedAdminCard === 'provinces' && o.typeId !== 'ot-province') return false;
                            if (
                              (selectedAdminCard === 'zones' || selectedAdminCard === 'schools' || selectedAdminCard === 'all') &&
                              adminProvinceFilter !== 'all' &&
                              o.provinceId !== adminProvinceFilter
                            ) {
                              return false;
                            }
                            const q = adminDetailSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              o.name?.toLowerCase().includes(q) ||
                              o.code?.toLowerCase().includes(q) ||
                              o.typeName?.toLowerCase().includes(q) ||
                              o.parentName?.toLowerCase().includes(q) ||
                              o.provinceName?.toLowerCase().includes(q)
                            );
                          })
                          .map((o) => (
                            <tr key={o.id} style={{ borderTop: '1px solid var(--border-light)' }}>
                              <td style={{ padding: '0.65rem', fontWeight: 600 }}>{o.name}</td>
                              <td style={{ padding: '0.65rem', fontFamily: 'monospace', fontSize: '0.84rem' }}>{o.code || '—'}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{o.typeName || o.typeId}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{o.parentName || '—'}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{o.provinceName || '—'}</td>
                              <td style={{ padding: '0.65rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{o.parentName || '—'}</td>
                              <td style={{ padding: '0.65rem', textAlign: 'center' }}>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '0.2rem 0.6rem',
                                    borderRadius: '999px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    background: o.isActive ? '#dcfce7' : '#fee2e2',
                                    color: o.isActive ? '#166534' : '#991b1b',
                                  }}
                                >
                                  {o.isActive ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>

        {/* Recent Place Notifications Banner if any */}
        {notifications.length > 0 && (
          <div
            style={{
              padding: '0.9rem 1.25rem',
              borderRadius: 'var(--radius-lg)',
              background: 'var(--accent-10)',
              border: '1px solid var(--accent)',
              marginBottom: '1.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'var(--accent-15)',
                color: 'var(--accent-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--accent-dark)' }}>
                  Latest Workshop Notification for Your Branch ({notifications.length})
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {notifications[0]?.message}
                </div>
              </div>
            </div>
            {notifications[0]?.workshopId && (
              <Link href={`/workshops/${notifications[0].workshopId}`} className="btn btn-accent btn-sm">
                Open Workshop & Add Trainees / Participants →
              </Link>
            )}
          </div>
        )}

        {/* ── 3 Summary KPI Cards (matching wireframe) ── */}
        <div className="kpi-split-grid">
          
          {/* Card 1: Total Workshops */}
          <div className="kpi-split-card">
            <div className="kpi-split-header">
              <span className="kpi-split-title">Total workshops.</span>
              <span className="kpi-split-total">{loading ? '...' : totalWorkshops}</span>
            </div>
            <div className="kpi-split-body">
              <div className="kpi-split-col">
                <div className="kpi-split-sublabel">Completed</div>
                <div className="kpi-split-subval" style={{ color: 'var(--teal)' }}>
                  {loading ? '...' : completedWorkshops}
                </div>
              </div>
              <div className="kpi-split-divider" />
              <div className="kpi-split-col">
                <div className="kpi-split-sublabel">Pending</div>
                <div className="kpi-split-subval" style={{ color: 'var(--accent)' }}>
                  {loading ? '...' : pendingWorkshops}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Total Participants / Trainees */}
          <div className="kpi-split-card">
            <div className="kpi-split-header">
              <span className="kpi-split-title">Total participants/ trainees</span>
              <span className="kpi-split-total">{loading ? '...' : totalTrainees}</span>
            </div>
            <div className="kpi-split-body">
              <div className="kpi-split-col">
                <div className="kpi-split-sublabel">Completed</div>
                <div className="kpi-split-subval" style={{ color: 'var(--teal)' }}>
                  {loading ? '...' : completedTrainees}
                </div>
              </div>
              <div className="kpi-split-divider" />
              <div className="kpi-split-col">
                <div className="kpi-split-sublabel">Pending</div>
                <div className="kpi-split-subval" style={{ color: 'var(--accent)' }}>
                  {loading ? '...' : pendingTrainees}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Resource Persons (Total count only) */}
          <div className="kpi-split-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div className="kpi-split-header">
              <span className="kpi-split-title">Resource Persons.</span>
              <span className="kpi-split-total">{loading ? '...' : totalResourcePersons}</span>
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.45rem 0.25rem',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ fontSize: '1.25rem' }}>👥</span>
                <div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Total Registered Pool
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    Instructors & facilitators
                  </div>
                </div>
              </div>
              <Link
                href="/resource-persons"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem', fontWeight: 600, whiteSpace: 'nowrap' }}
              >
                View Directory →
              </Link>
            </div>
          </div>

        </div>

        {/* ── 2-Column Dashboard Layout (Scheduled workshops on Left, Calendar on Right) ── */}
        <div className="dashboard-layout">
          
          {/* ──── Left Column: Scheduled Workshops ──── */}
          <div className="dashboard-main-col">
            <div className="card" style={{ border: '1px solid var(--border-medium)', borderRadius: 'var(--radius-lg)' }}>
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 className="card-title" style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    Scheduled workshops.
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '3px', marginBottom: 0 }}>
                    Workshops dispatched across organizing branches and target venues
                  </p>
                </div>
                <Link href="/workshops" className="btn btn-secondary btn-sm" style={{ fontWeight: 600 }}>
                  View All Workshops →
                </Link>
              </div>

              {/* ── Universal Search Bar ── */}
              <div style={{
                padding: '0.85rem 1.25rem',
                background: 'var(--gray-100)',
                borderTop: '1px solid var(--border-light)',
                borderBottom: '1px solid var(--border-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '260px' }}>
                  <span style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '0.95rem',
                    color: 'var(--text-tertiary)',
                    pointerEvents: 'none',
                  }}>
                    🔍
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Universal Search: ID, title, status, subject, host branch, year..."
                    className="form-input"
                    style={{
                      width: '100%',
                      paddingLeft: '2.4rem',
                      paddingRight: searchQuery ? '2.4rem' : '0.85rem',
                      fontSize: '0.84rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-medium)',
                      background: 'var(--white)',
                      boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.03)',
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-tertiary)',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: '2px 6px',
                        borderRadius: '50%',
                      }}
                      title="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Showing <strong>{filteredWorkshops.length}</strong> of {workshops.length} workshops
                  </span>
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: '0.74rem', padding: '0.2rem 0.5rem', color: 'var(--primary)', fontWeight: 600 }}
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
              </div>

              <div className="table-container">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ fontWeight: 700 }}>Workshop ID</th>
                      <th style={{ fontWeight: 700 }}>Title</th>
                      <th style={{ fontWeight: 700 }}>Status</th>
                      <th style={{ fontWeight: 700 }}>Subject</th>
                      <th style={{ fontWeight: 700 }}>Host branch.</th>
                      <th style={{ fontWeight: 700, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredWorkshops.length > 0 ? (
                      filteredWorkshops.map((ws) => {
                        const statusObj = computeWorkshopStatus(ws);
                        const status = statusObj.status;
                        const isCompleted = status === 'Completed';
                        const isInProgress = status === 'In Progress';
                        const isScheduled = status === 'Scheduled';
                        const isRescheduled = ((ws.status || ws.statusName || '').toLowerCase().includes('reschedul')) || Boolean(ws.lastRescheduledAt);

                        return (
                          <tr key={ws.id}>
                            <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--primary)' }}>
                              {ws.workshopNumber}
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                                Year {ws.year}
                              </div>
                            </td>

                            <td>
                              <Link href={`/workshops/${ws.id}`} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                                {ws.title}
                              </Link>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                📅 {ws.startDate} {ws.endDate && ws.endDate !== ws.startDate ? `to ${ws.endDate}` : ''}
                              </div>
                            </td>

                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                                <span
                                  style={{
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: 'var(--radius-sm)',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    background: isCompleted
                                      ? 'rgba(0, 83, 78, 0.12)'
                                      : isInProgress
                                      ? 'rgba(235, 116, 0, 0.12)'
                                      : 'rgba(21, 101, 192, 0.12)',
                                    color: isCompleted
                                      ? '#00534E'
                                      : isInProgress
                                      ? '#EB7400'
                                      : '#1565C0',
                                    border: `1px solid ${
                                      isCompleted
                                        ? 'rgba(0, 83, 78, 0.25)'
                                        : isInProgress
                                        ? 'rgba(235, 116, 0, 0.25)'
                                        : 'rgba(21, 101, 192, 0.25)'
                                    }`,
                                  }}
                                >
                                  {isCompleted && '✓ Completed'}
                                  {isInProgress && '▶ In Progress'}
                                  {isScheduled && '⏳ Scheduled'}
                                </span>
                                {isRescheduled && (
                                  <span
                                    style={{
                                      padding: '0.1rem 0.4rem',
                                      borderRadius: 'var(--radius-sm)',
                                      fontSize: '0.62rem',
                                      fontWeight: 600,
                                      background: 'rgba(147, 51, 234, 0.1)',
                                      color: '#7E22CE',
                                      border: '1px solid rgba(147, 51, 234, 0.25)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '2px',
                                    }}
                                  >
                                    🔄 Rescheduled
                                  </span>
                                )}
                              </div>
                            </td>

                            <td style={{ fontSize: '0.85rem' }}>
                              <span
                                style={{
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: 'var(--radius-sm)',
                                  background: 'var(--teal-10)',
                                  color: 'var(--teal)',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  border: '1px solid var(--teal-20)',
                                  whiteSpace: 'nowrap',
                                  display: 'inline-block',
                                }}
                              >
                                {ws.subject}
                              </span>
                            </td>

                            <td style={{ fontSize: '0.85rem' }}>
                              <span
                                style={{
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: 'var(--radius-sm)',
                                  background: 'var(--primary-10)',
                                  color: 'var(--primary)',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  border: '1px solid var(--primary-20)',
                                  whiteSpace: 'nowrap',
                                  display: 'inline-block',
                                }}
                              >
                                {ws.placeName}
                              </span>
                            </td>

                            <td style={{ textAlign: 'right' }}>
                              <Link href={`/workshops/${ws.id}`} className="btn btn-secondary btn-sm" style={{ fontWeight: 600 }}>
                                Manage →
                              </Link>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-tertiary)' }}>
                          {searchQuery ? (
                            <div>
                              <div style={{ fontSize: '1.75rem', marginBottom: '0.35rem' }}>🔍</div>
                              <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                                No workshops found matching &quot;{searchQuery}&quot;
                              </div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem', marginBottom: '0.75rem' }}>
                                Try searching by workshop ID, title, status, subject, or host branch.
                              </div>
                              <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="btn btn-secondary btn-sm"
                                style={{ fontWeight: 600 }}
                              >
                                Clear Universal Search
                              </button>
                            </div>
                          ) : (
                            <div>{loading ? 'Loading workshops...' : 'No workshops scheduled yet.'}</div>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* ──── Right Column: Interactive Calendar ──── */}
          <div className="dashboard-side-col">
            <DashboardCalendar
              workshops={workshops}
              onStatusChange={handleStatusChange}
              loading={loading}
            />
          </div>

        </div>
          </>
        )}

        {/* ── Overall Branch Progress Section ── */}
        <div className="card" style={{ marginTop: '1.5rem', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                📊 Overall Branch Progress
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.2rem 0 0' }}>
                Workshop completion progress across active branches
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span style={{ padding: '0.3rem 0.7rem', borderRadius: '999px', background: 'var(--primary-10)', color: 'var(--primary)', fontSize: '0.78rem', fontWeight: 700 }}>
                🏛️ {branchSummary.totalBranches} Branches
              </span>
              <span style={{ padding: '0.3rem 0.7rem', borderRadius: '999px', background: 'var(--teal-10)', color: 'var(--teal)', fontSize: '0.78rem', fontWeight: 700 }}>
                📈 Avg Progress: {branchSummary.avgOverallProgress}%
              </span>
              <input
                type="text"
                className="form-input"
                placeholder="Filter branch..."
                value={branchSearch}
                onChange={(e) => setBranchSearch(e.target.value)}
                style={{ maxWidth: '200px', padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
              />
            </div>
          </div>

          <div style={{ overflowX: 'auto', maxHeight: '380px', overflowY: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '0.65rem' }}>Branch</th>
                  <th style={{ textAlign: 'center', padding: '0.65rem' }}>Workshops (Done / Total)</th>
                  <th style={{ textAlign: 'left', padding: '0.65rem', minWidth: '150px' }}>Overall Progress</th>
                </tr>
              </thead>
              <tbody>
                {branchProgress
                  .filter((b) =>
                    !branchSearch ||
                    b.branchName.toLowerCase().includes(branchSearch.toLowerCase()) ||
                    (b.code || '').toLowerCase().includes(branchSearch.toLowerCase())
                  )
                  .map((b) => (
                    <tr key={b.branchId} style={{ borderTop: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '0.65rem', fontWeight: 600, fontSize: '0.86rem' }}>
                        {b.branchName}
                        {b.code && (
                          <span style={{ marginLeft: '0.45rem', fontSize: '0.72rem', color: 'var(--text-tertiary)', fontFamily: 'monospace' }}>
                            ({b.code})
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.65rem', textAlign: 'center', fontSize: '0.84rem' }}>
                        <strong>{b.completedWorkshops}</strong> / {b.totalWorkshops}
                      </td>
                      <td style={{ padding: '0.65rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div style={{ flex: 1, height: '8px', background: 'var(--gray-100)', borderRadius: '999px', overflow: 'hidden' }}>
                            <div
                              style={{
                                width: `${b.overallProgressPct}%`,
                                height: '100%',
                                background: b.overallProgressPct >= 75 ? '#10b981' : b.overallProgressPct >= 40 ? '#f59e0b' : 'var(--primary)',
                                borderRadius: '999px',
                                transition: 'width 250ms ease',
                              }}
                            />
                          </div>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, minWidth: '34px', textAlign: 'right' }}>
                            {b.overallProgressPct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                {branchProgress.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      {loading ? 'Loading branch progress...' : 'No branch progress data available.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
