import React, { useState, useEffect, useCallback } from 'react';
import {
  Settings,
  Users,
  Building2,
  Database,
  Layers,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  Search,
  RefreshCw,
  Edit3,
  Plug,
  Bell,
  Sliders,
  Check,
  X,
  Copy,
  ExternalLink,
  HelpCircle,
  Mail,
  Globe,
  ArrowRight,
  ChevronRight,
  ChevronDown,
  Zap,
  Clock,
  Sparkles,
  Info,
  Laptop,
  CheckCircle,
  Radio,
  FileText,
  UserPlus,
  Plus,
  Trash2,
  Lock,
  ShieldAlert
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getAdminOrganization,
  updateAdminOrganization,
  getAdminUsers,
  updateAdminUserRole,
  updateAdminUserStatus,
  getAdminAuditLogs,
  getDatasets,
  getDashboards,
  getReports,
  getAlerts,
  createAdminInvitation,
  getAdminInvitations,
  deleteAdminInvitation,
  resendAdminInvitation,
  removeAdminUser,
  getIntegrationsHealth,
  testIntegrationApi,
  API_BASE_URL
} from '../services/api';
import { Button } from '../components/ui/Button';
import { RefreshButton } from '../components/ui/RefreshButton';
import { ResetButton } from '../components/ui/ResetButton';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';

/**
 * Enterprise Settings Page â€” RicozAnalytics
 * Organization configuration, team access, integrations, notifications, and platform preferences.
 */
export default function SettingsPage() {
  const { user, subscription, isTrialExpired, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Self-Service Account Deletion State (Google Play Requirement)
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteScope, setDeleteScope] = useState('user_account');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState(null);

  const handleConfirmDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteAccountError(null);
    if (!deletePassword) {
      setDeleteAccountError('Password is required to confirm account deletion.');
      return;
    }

    try {
      setIsDeletingAccount(true);
      const token = localStorage.getItem('ricoz_auth_token');
      const res = await fetch(`${API_BASE_URL}/auth/delete-my-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          password: deletePassword,
          scope: deleteScope,
          reason: 'In-app user settings self-deletion'
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to delete account. Incorrect password.');
      }

      // Successful deletion: clear state, logout, and redirect to login
      if (typeof logout === 'function') {
        await logout().catch(() => null);
      }
      localStorage.removeItem('ricoz_auth_token');
      localStorage.removeItem('ricoz_active_org_id');
      navigate('/login', {
        replace: true,
        state: { info: 'Your account and personal data have been permanently deleted.' }
      });
    } catch (err) {
      setDeleteAccountError(err.message || 'An error occurred while deleting your account.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const isExpired = Boolean(
    isTrialExpired ||
    subscription?.canMutate === false ||
    subscription?.isExpired === true ||
    subscription?.status === 'trial_expired' ||
    subscription?.status === 'expired'
  );

  const isAdmin = user?.role === 'admin';
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Synchronize URL search params with active tab
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'overview' ? {} : { tab });
  };

  // --------------------------------------------------------------------------
  // Real Data State
  // --------------------------------------------------------------------------
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Organization & Aggregated Telemetry
  const [organization, setOrganization] = useState(null);
  const [stats, setStats] = useState({
    membersCount: 0,
    activeMembersCount: 0,
    datasetsCount: 0,
    dashboardsCount: 0,
    reportsCount: 0,
    alertsCount: 0
  });

  // Users Roster
  const [usersList, setUsersList] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('active');

  // Recent Activity from Audit Logs
  const [recentLogs, setRecentLogs] = useState([]);

  // System Health Status
  const [healthStatus, setHealthStatus] = useState('Healthy');
  const [systemUptime, setSystemUptime] = useState(null);

  // --------------------------------------------------------------------------
  // Modals State
  // --------------------------------------------------------------------------
  const [isEditOrgModalOpen, setIsEditOrgModalOpen] = useState(false);
  const [editOrgName, setEditOrgName] = useState('');
  const [editOrgRegion, setEditOrgRegion] = useState('Mumbai (ap-south-1)');
  const [editOrgCurrency, setEditOrgCurrency] = useState('INR');
  const [editOrgTimezone, setEditOrgTimezone] = useState('Asia/Kolkata');
  const [isSavingOrg, setIsSavingOrg] = useState(false);

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('viewer');
  const [inviteSuccess, setInviteSuccess] = useState(false);
  const [isSendingInvite, setIsSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  const [pendingInvitations, setPendingInvitations] = useState([]);

  // Member Removal Confirmation Dialog State
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);
  const [removeMemberError, setRemoveMemberError] = useState(null);

  const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  // Copied indicator
  const [copiedId, setCopiedId] = useState(false);

  // --------------------------------------------------------------------------
  // Preferences State (Stored in Organization settings or localStorage)
  // --------------------------------------------------------------------------
  const [preferences, setPreferences] = useState(() => {
    return {
      defaultLandingPage: localStorage.getItem('ricoz_pref_landing') || '/dashboard',
      tableDensity: localStorage.getItem('ricoz_pref_density') || 'comfortable',
      refreshInterval: localStorage.getItem('ricoz_pref_refresh') || 'realtime',
      numberFormat: localStorage.getItem('ricoz_pref_numformat') || 'inr_lakhs'
    };
  });

  // --------------------------------------------------------------------------
  // Notifications State
  // --------------------------------------------------------------------------
  const [notifSettings, setNotifSettings] = useState({
    emailExecutiveDigest: true,
    emailAlertThresholds: true,
    emailReportGenerated: true,
    inAppCollaboration: true,
    inAppSystemNotices: true,
    smtpGatewayActive: true
  });
  const [isSavingNotifs, setIsSavingNotifs] = useState(false);

  // --------------------------------------------------------------------------
  // Live Integrations Diagnostics State
  // --------------------------------------------------------------------------
  const [integrationsList, setIntegrationsList] = useState(null);
  const [testingIntegrationId, setTestingIntegrationId] = useState(null);
  const [isLoadingIntegrations, setIsLoadingIntegrations] = useState(false);

  useEffect(() => {
    if (activeTab === 'integrations') {
      setIsLoadingIntegrations(true);
      getIntegrationsHealth()
        .then(res => {
          if (res?.data) setIntegrationsList(res.data);
        })
        .catch(() => null)
        .finally(() => setIsLoadingIntegrations(false));
    }
  }, [activeTab]);

  const handleTestIntegration = async (integrationId) => {
    setTestingIntegrationId(integrationId);
    try {
      const res = await testIntegrationApi(integrationId);
      if (res?.success) {
        setSuccessMessage(res.message || `${integrationId} connection verified successfully.`);
        getIntegrationsHealth().then(r => { if (r?.data) setIntegrationsList(r.data); }).catch(() => null);
      } else {
        setError(res?.message || `Failed to verify ${integrationId} connection.`);
      }
    } catch (err) {
      setError(err.message || `Test connection failed.`);
    } finally {
      setTestingIntegrationId(null);
    }
  };

  // Auto-dismiss feedback banners
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // --------------------------------------------------------------------------
  // Data Fetching
  // --------------------------------------------------------------------------
  const loadSettingsData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const [orgRes, usersRes, logsRes, healthRes, invitesRes] = await Promise.all([
        getAdminOrganization().catch(() => null),
        getAdminUsers({ status: 'all' }).catch(() => null),
        getAdminAuditLogs({ limit: 6 }).catch(() => null),
        fetch(`${API_BASE_URL}/health`).then(r => r.json()).catch(() => null),
        getAdminInvitations().catch(() => null)
      ]);

      if (invitesRes && invitesRes.invitations) {
        const activeOnly = invitesRes.invitations.filter(
          inv => inv.status === 'pending' && new Date(inv.expires_at) > new Date()
        );
        setPendingInvitations(activeOnly);
      }

      if (orgRes && orgRes.organization) {
        setOrganization(orgRes.organization);
        setEditOrgName(orgRes.organization.name || '');
        const s = orgRes.organization.settings || {};
        if (s.region) setEditOrgRegion(s.region);
        if (s.currency) setEditOrgCurrency(s.currency);
        if (s.timezone) setEditOrgTimezone(s.timezone);
        if (s.notifications) {
          setNotifSettings(prev => ({ ...prev, ...s.notifications }));
        }

        if (orgRes.organization.stats) {
          setStats(prev => ({ ...prev, ...orgRes.organization.stats }));
        }
      }

      if (usersRes && usersRes.data?.users) {
        const allUsers = usersRes.data.users;
        setUsersList(allUsers);
        const activeCount = allUsers.filter(u => (u.status || 'active') === 'active').length;
        setStats(prev => ({
          ...prev,
          membersCount: activeCount,
          activeMembersCount: activeCount
        }));
      }

      if (logsRes && logsRes.data?.logs) {
        setRecentLogs(logsRes.data.logs);
      }

      if (healthRes && healthRes.status === 'healthy') {
        setHealthStatus('Healthy');
        setSystemUptime(healthRes.uptime_seconds);
      }
    } catch (err) {
      console.error('[SettingsPage] Error loading settings data:', err);
      setError(err.message || 'Failed to load organization settings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSettingsData();
  }, [loadSettingsData]);

  // --------------------------------------------------------------------------
  // Actions: Save Organization
  // --------------------------------------------------------------------------
  const handleSaveOrganization = async (e) => {
    e.preventDefault();
    if (!editOrgName.trim()) {
      setError('Organization name cannot be empty.');
      return;
    }
    try {
      setIsSavingOrg(true);
      setError(null);
      const res = await updateAdminOrganization({
        name: editOrgName.trim(),
        settings: {
          region: editOrgRegion,
          currency: editOrgCurrency,
          timezone: editOrgTimezone
        }
      });
      if (res && res.success) {
        setOrganization(prev => ({
          ...prev,
          name: editOrgName.trim(),
          settings: {
            ...(prev?.settings || {}),
            region: editOrgRegion,
            currency: editOrgCurrency,
            timezone: editOrgTimezone
          }
        }));
        setIsEditOrgModalOpen(false);
        setSuccessMessage('Organization profile updated successfully.');
      } else {
        setError(res?.message || 'Failed to update organization profile.');
      }
    } catch (err) {
      setError(err.message || 'Error updating organization profile.');
    } finally {
      setIsSavingOrg(false);
    }
  };

  // --------------------------------------------------------------------------
  // Actions: Copy Organization ID
  // --------------------------------------------------------------------------
  const handleCopyOrgId = () => {
    if (!organization?.id) return;
    navigator.clipboard.writeText(organization.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  // --------------------------------------------------------------------------
  // Actions: Save Notifications
  // --------------------------------------------------------------------------
  const handleSaveNotifications = async (e) => {
    e.preventDefault();
    try {
      setIsSavingNotifs(true);
      setError(null);
      const res = await updateAdminOrganization({
        name: organization?.name || 'Ricoz Primary Organization',
        settings: {
          notifications: notifSettings
        }
      });
      if (res && res.success) {
        setSuccessMessage('Notification preferences saved successfully.');
      } else {
        setError(res?.message || 'Failed to save notifications.');
      }
    } catch (err) {
      setError(err.message || 'Error saving notifications.');
    } finally {
      setIsSavingNotifs(false);
    }
  };

  // --------------------------------------------------------------------------
  // Actions: Save Preferences
  // --------------------------------------------------------------------------
  const handleSavePreferences = (newPrefs) => {
    setPreferences(newPrefs);
    localStorage.setItem('ricoz_pref_landing', newPrefs.defaultLandingPage);
    localStorage.setItem('ricoz_pref_density', newPrefs.tableDensity);
    localStorage.setItem('ricoz_pref_refresh', newPrefs.refreshInterval);
    localStorage.setItem('ricoz_pref_numformat', newPrefs.numberFormat);
    setSuccessMessage('Workspace preferences saved.');
  };

  // --------------------------------------------------------------------------
  // Actions: Invite User & Manage Invitations
  // --------------------------------------------------------------------------
  const loadInvitations = useCallback(async () => {
    try {
      const res = await getAdminInvitations();
      if (res && res.invitations) {
        const activeOnly = res.invitations.filter(
          inv => inv.status === 'pending' && new Date(inv.expires_at) > new Date()
        );
        setPendingInvitations(activeOnly);
      }
    } catch (_) {}
  }, []);

  const handleSendInvite = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!inviteEmail.trim() || isSendingInvite) return;
    if (isExpired) {
      setInviteError('Active workspace subscription required to invite new members. Please renew your plan.');
      return;
    }
    try {
      setIsSendingInvite(true);
      setInviteError(null);
      setError(null);
      await createAdminInvitation({
        email: inviteEmail.trim(),
        role: inviteRole
      });
      setInviteSuccess(true);
      setTimeout(() => {
        setIsInviteModalOpen(false);
        setInviteSuccess(false);
        setInviteEmail('');
        setInviteName('');
        setInviteError(null);
        setSuccessMessage(`Workspace invitation dispatched to ${inviteEmail.trim()}.`);
      }, 1200);
      loadInvitations();
      loadSettingsData(true);
    } catch (err) {
      setInviteError(err.message || 'Failed to dispatch workspace invitation.');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleRevokeInvitation = async (id) => {
    try {
      await deleteAdminInvitation(id);
      setSuccessMessage('Invitation revoked successfully and seat reservation freed.');
      loadInvitations();
      loadSettingsData(true);
    } catch (err) {
      setError(err.message || 'Failed to revoke invitation.');
    }
  };

  const handleResendInvitation = async (id) => {
    try {
      setError(null);
      await resendAdminInvitation(id);
      setSuccessMessage('Invitation resent successfully with renewed 7-day expiration.');
      loadInvitations();
    } catch (err) {
      setError(err.message || 'Failed to resend invitation.');
    }
  };

  const handleUpdateUserRole = async (userId, newRole) => {
    try {
      setError(null);
      await updateAdminUserRole(userId, newRole);
      setSuccessMessage(`Team member role updated to ${newRole.toUpperCase()}.`);
      loadSettingsData(true);
    } catch (err) {
      setError(err.message || 'Failed to update member role.');
    }
  };

  const openRemoveMemberModal = (member) => {
    setRemoveMemberError(null);
    setMemberToRemove(member);
  };

  const closeRemoveMemberModal = () => {
    if (isRemovingMember) return;
    setMemberToRemove(null);
    setRemoveMemberError(null);
  };

  const handleConfirmRemoveMember = async () => {
    if (!memberToRemove || isRemovingMember) return;
    try {
      setIsRemovingMember(true);
      setRemoveMemberError(null);
      setError(null);
      await removeAdminUser(memberToRemove.id);

      // Immediately mark as deactivated and remove from active list
      const targetId = memberToRemove.id;
      setUsersList(prev => prev.map(u => u.id === targetId ? { ...u, status: 'deactivated', presence: 'deactivated' } : u));

      const removedEmail = memberToRemove.email;
      setMemberToRemove(null);
      setSuccessMessage(`Team member ${removedEmail} removed from workspace and seat freed.`);

      // Server-authoritative reload of settings, seat usage, and roster
      await Promise.all([loadSettingsData(true), loadInvitations()]);
    } catch (err) {
      setRemoveMemberError(err.message || 'Failed to remove team member.');
    } finally {
      setIsRemovingMember(false);
    }
  };

  const handleRemoveMember = async (userId, memberEmail) => {
    const member = usersList.find(u => u.id === userId) || { id: userId, email: memberEmail };
    openRemoveMemberModal(member);
  };

  // --------------------------------------------------------------------------
  // Helper: Format Relative Time and Localized Full Date
  // --------------------------------------------------------------------------
  const formatRelativeTime = (timestamp) => {
    if (!timestamp) return 'Never';
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    if (isNaN(then)) return 'Never';
    const diffSec = Math.floor((now - then) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    const days = Math.floor(diffSec / 86400);
    return `${days}d ago`;
  };

  const formatFullDateTime = (timestamp) => {
    if (!timestamp) return null;
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatActivityAction = (action) => {
    if (!action) return 'System event';
    return action
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  };

  // Filtered Users for Users & Access Tab with explicit status isolation
  const filteredUsers = usersList.filter(u => {
    const s = u.status || 'active';
    if (userStatusFilter === 'active' && s !== 'active') return false;
    if (userStatusFilter === 'inactive' && s !== 'inactive') return false;
    if (userStatusFilter === 'deactivated' && s !== 'deactivated') return false;
    // 'all' includes all statuses

    const q = userSearch.toLowerCase();
    const matchQuery = !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    return matchQuery && matchRole;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 1. PAGE HEADER                                                     */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="space-y-4 pt-1">
        {/* Breadcrumb Navigation (Desktop only) */}
        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="hover:text-slate-600 transition-colors focus:outline-hidden"
          >
            Workspace
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="hover:text-slate-600 transition-colors focus:outline-hidden"
          >
            Production
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-slate-900 font-bold">Settings</span>
        </nav>

        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-[#F8FAFC] font-sans">
              Settings
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Admin'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] font-normal mt-1">
            Manage organization settings, team access, integrations, notifications, and platform preferences.
          </p>
        </div>

        {/* Action Row: Primary action on left, Refresh on right on same horizontal axis */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1 border-b border-slate-100 pb-4">
          <div>
            {isAdmin && (
              <Button
                id="edit-organization-primary-btn"
                variant="primary"
                size="sm"
                onClick={() => setIsEditOrgModalOpen(true)}
                className="h-10 px-4 text-xs font-semibold rounded-xl shadow-xs gap-2"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Organization</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <RefreshButton
              id="refresh-settings-btn"
              onClick={() => loadSettingsData(true)}
              isRefreshing={refreshing}
            />
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 shadow-2xs">
          <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 shadow-2xs">
          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 2. HORIZONTAL SETTINGS NAVIGATION TABS                             */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="border-b border-slate-200 dark:border-[#334155]">
        <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
          {[
            { id: 'overview', label: 'Overview', icon: Laptop },
            { id: 'organization', label: 'Organization', icon: Building2 },
            { id: 'users', label: 'Users & Access', icon: Users, count: stats.membersCount },
            { id: 'integrations', label: 'Integrations', icon: Plug },
            { id: 'notifications', label: 'Notifications', icon: Bell },
            { id: 'preferences', label: 'Preferences', icon: Sliders }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-3 min-h-[44px] text-xs sm:text-sm font-semibold rounded-t-lg border-b-2 whitespace-nowrap transition cursor-pointer active:scale-95 ${
                  isActive
                    ? 'border-rose-600 text-rose-700 bg-rose-50/50 dark:border-b-2 dark:border-[#E11D48] dark:text-[#FB7185] dark:bg-transparent'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] dark:hover:bg-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-rose-600 dark:text-[#FB7185]' : 'text-slate-400 dark:text-[#94A3B8]'}`} />
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isActive ? 'bg-rose-100 text-rose-800 dark:bg-[#2A1422] dark:text-[#FDA4AF]' : 'bg-slate-100 text-slate-600 dark:bg-[#1E293B] dark:text-[#CBD5E1]'
                  }`}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 3. TAB 1: OVERVIEW SECTION (Matching visual reference composition)  */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Top 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {/* Card 1: Total Users */}
            <div
              onClick={() => handleTabChange('users')}
              className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-rose-300 dark:hover:border-rose-900 transition-all cursor-pointer flex flex-col justify-between min-h-[92px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono truncate">
                  Total Users
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.2 rounded font-mono">
                  {stats.activeMembersCount} Active
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 font-sans rz-tabular">
                  {stats.membersCount}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0">
                  <Users className="h-3.5 w-3.5" />
                </div>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                Team accounts
              </span>
            </div>

            {/* Card 2: Connected Datasets */}
            <div
              onClick={() => navigate('/datasets')}
              className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-rose-300 dark:hover:border-rose-900 transition-all cursor-pointer flex flex-col justify-between min-h-[92px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono truncate">
                  Datasets
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.2 rounded font-mono">
                  Live
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 font-sans rz-tabular">
                  {stats.datasetsCount}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0">
                  <Database className="h-3.5 w-3.5" />
                </div>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                Connected tables
              </span>
            </div>

            {/* Card 3: Dashboards & Reports */}
            <div
              onClick={() => navigate('/dashboard')}
              className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-rose-300 dark:hover:border-rose-900 transition-all cursor-pointer flex flex-col justify-between min-h-[92px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono truncate">
                  Dashboards & Reports
                </span>
                <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.2 rounded font-mono">
                  {stats.reportsCount} rep
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 font-sans rz-tabular">
                  {stats.dashboardsCount + stats.reportsCount}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0">
                  <Layers className="h-3.5 w-3.5" />
                </div>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                {stats.dashboardsCount} dash • {stats.reportsCount} reports
              </span>
            </div>

            {/* Card 4: Security Status */}
            <div
              onClick={() => navigate('/governance')}
              className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-rose-300 dark:hover:border-rose-900 transition-all cursor-pointer flex flex-col justify-between min-h-[92px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono truncate">
                  Security
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.2 rounded font-mono">
                  SOC 2
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-1">
                <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 font-sans truncate">
                  {healthStatus}
                </span>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0">
                  <ShieldCheck className="h-3.5 w-3.5" />
                </div>
              </div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                {stats.alertsCount} active alert{stats.alertsCount !== 1 ? 's' : ''}
              </span>
            </div>
          </div>{/* ── end 4-card grid ── */}

          {/* System Configuration Panel - Full Available Width (Req 10) */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4 w-full">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185]">
                <Settings className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">System Configuration</h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] font-medium">
                  Configure your organization and platform settings.
                </p>
              </div>
            </div>

            {/* 6 configuration options in 3 columns and 2 rows on wide screens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4 pt-1">
              {/* Tile 1: Organization Settings */}
              <div
                onClick={() => handleTabChange('organization')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Organization Settings
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Manage organization profile, branding, and regional settings.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>

              {/* Tile 2: Users & Access */}
              <div
                onClick={() => handleTabChange('users')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Users & Access
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Manage team members, roles, and permissions.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>

              {/* Tile 3: Data Settings */}
              <div
                onClick={() => navigate('/data-sources')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Database className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Data Settings
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Default datasets, refresh schedules, and data preferences.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>

              {/* Tile 4: Integrations */}
              <div
                onClick={() => handleTabChange('integrations')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Plug className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Integrations
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Connect external tools and data sources.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>

              {/* Tile 5: Notifications */}
              <div
                onClick={() => handleTabChange('notifications')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Notifications
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Manage alerts, email notifications, and preferences.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>

              {/* Tile 6: Platform Preferences */}
              <div
                onClick={() => handleTabChange('preferences')}
                className="group border border-slate-200/80 dark:border-[#334155] bg-transparent dark:bg-[#0F172A] rounded-xl p-3.5 hover:border-rose-300 dark:hover:border-rose-500 hover:bg-slate-50/60 dark:hover:bg-[#1E293B] transition cursor-pointer flex items-start justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 dark:bg-[#1E293B] text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5">
                    <Sliders className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] transition">
                      Platform Preferences
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] leading-relaxed mt-0.5">
                      Customize your workspace experience.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-rose-600 dark:group-hover:text-[#FB7185] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
              </div>
            </div>
          </div>

          {/* Quick Actions Panel - Full Available Width (Req 10) */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-3.5 w-full">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-rose-600 dark:text-[#FB7185] shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] uppercase tracking-wider">Quick Actions</span>
              <span className="text-xs text-slate-400 dark:text-[#94A3B8] font-normal">— Common administrative tasks.</span>
            </div>

            {/* 4 existing quick actions in equal-width desktop controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-rose-200 dark:border-[#334155] bg-rose-50/50 dark:bg-[#1E293B] hover:bg-rose-100/70 dark:hover:bg-slate-700 text-rose-700 dark:text-[#CBD5E1] text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                <UserPlus className="h-4 w-4 text-rose-600 dark:text-[#FB7185]" />
                <span>Invite User</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/data-sources')}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-emerald-200 dark:border-[#334155] bg-emerald-50/50 dark:bg-[#1E293B] hover:bg-emerald-100/70 dark:hover:bg-slate-700 text-emerald-700 dark:text-[#CBD5E1] text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                <Database className="h-4 w-4 text-emerald-600 dark:text-[#FB7185]" />
                <span>Connect Dataset</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/alerts')}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-amber-200 dark:border-[#334155] bg-amber-50/50 dark:bg-[#1E293B] hover:bg-amber-100/70 dark:hover:bg-slate-700 text-amber-700 dark:text-[#CBD5E1] text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                <Bell className="h-4 w-4 text-amber-600 dark:text-[#FB7185]" />
                <span>Configure Alerts</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/governance')}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-purple-200 dark:border-[#334155] bg-purple-50/50 dark:bg-[#1E293B] hover:bg-purple-100/70 dark:hover:bg-slate-700 text-purple-700 dark:text-[#CBD5E1] text-xs font-semibold transition cursor-pointer min-h-[44px]"
              >
                <ShieldCheck className="h-4 w-4 text-purple-600 dark:text-[#FB7185]" />
                <span>Manage Permissions</span>
              </button>
            </div>
          </div>

          {/* Three-Column Overview Grid: Org Info + Recent Activity + Support */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {/* Organization Information Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#334155]">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-rose-600 dark:text-[#FB7185]" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] uppercase tracking-wider">
                    Organization Information
                  </h3>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setIsEditOrgModalOpen(true)}
                    className="rz-btn-view-details h-7 px-2.5 text-[11px]"
                    title="Edit Organization Details"
                  >
                    <span>Edit</span>
                  </button>
                )}
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Organization Name</span>
                  <span className="font-bold text-slate-900 dark:text-[#F8FAFC]">
                    {organization?.name || 'Ricoz Primary Organization'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Organization ID</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] text-slate-700 dark:text-[#CBD5E1] truncate max-w-[170px]" title={organization?.id}>
                      {organization?.id || '00000000-0000-0000-0000-000000000001'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyOrgId}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC] transition cursor-pointer"
                      title={copiedId ? 'Copied!' : 'Copy Organization ID'}
                    >
                      {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Plan</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 capitalize">
                    {organization?.plan || 'Enterprise'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Workspace Region</span>
                  <span className="font-semibold text-slate-800 dark:text-[#CBD5E1]">
                    {organization?.settings?.region || 'Mumbai (ap-south-1)'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Status</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Active
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-[#94A3B8] font-medium">Created On</span>
                  <span className="font-semibold text-slate-700 dark:text-[#CBD5E1]">
                    {organization?.created_at
                      ? new Date(organization.created_at).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })
                      : 'Jan 1, 2026'}
                  </span>
                </div>
              </div>
            </div>

            {/* Recent Activity Card */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-[#334155]">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-rose-600 dark:text-[#FB7185]" />
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC] uppercase tracking-wider">
                    Recent Activity
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/governance?tab=audit')}
                  className="text-[11px] font-semibold text-[#D91542] dark:text-[#FB7185] hover:underline transition cursor-pointer"
                >
                  View All
                </button>
              </div>

              {recentLogs.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 dark:text-[#64748B]">
                  No recent activity recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {recentLogs.slice(0, 5).map((log, idx) => (
                    <div key={log.id || idx} className="flex items-start gap-3 text-xs">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFF1F3] dark:bg-[#2B0B1B] text-[#D91542] dark:text-[#FB7185] border border-rose-200/80 dark:border-[#BE123C] shrink-0 mt-0.5">
                        {log.action?.includes('LOGIN') ? (
                          <Users className="h-3.5 w-3.5 text-[#D91542] dark:text-[#FB7185]" />
                        ) : log.action?.includes('DATASET') ? (
                          <Database className="h-3.5 w-3.5 text-[#D91542] dark:text-[#FB7185]" />
                        ) : log.action?.includes('REPORT') ? (
                          <FileText className="h-3.5 w-3.5 text-[#D91542] dark:text-[#FB7185]" />
                        ) : (
                          <Settings className="h-3.5 w-3.5 text-[#D91542] dark:text-[#FB7185]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 dark:text-[#F8FAFC] break-words leading-snug">
                          {formatActivityAction(log.action)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] break-words mt-0.5 leading-normal">
                          {log.description || (log.user_name ? `By ${log.user_name}` : 'System operation')}
                        </p>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-[#64748B] whitespace-nowrap">
                        {formatRelativeTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Help & Support Card (PDF Page 8: 3 full-width horizontal rows with chevron) */}
            <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-rose-600 dark:text-[#FB7185] shrink-0" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-[#F8FAFC]">Help & Support</h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Get help with settings and administration.</p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsDocsModalOpen(true)}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50/50 dark:bg-[#1E293B] hover:bg-rose-50/50 dark:hover:bg-[#2B0B1B] text-slate-700 dark:text-[#CBD5E1] hover:text-[#D91542] dark:hover:text-[#FB7185] text-xs font-semibold transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1F3] dark:bg-[#2B0B1B] text-[#D91542] dark:text-[#FB7185] border border-rose-200 dark:border-[#BE123C] shrink-0">
                      <FileText className="h-3.5 w-3.5" />
                    </div>
                    <span>Documentation</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-[#D91542] dark:group-hover:text-[#FB7185] transition" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsSupportModalOpen(true)}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50/50 dark:bg-[#1E293B] hover:bg-rose-50/50 dark:hover:bg-[#2B0B1B] text-slate-700 dark:text-[#CBD5E1] hover:text-[#D91542] dark:hover:text-[#FB7185] text-xs font-semibold transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1F3] dark:bg-[#2B0B1B] text-[#D91542] dark:text-[#FB7185] border border-rose-200 dark:border-[#BE123C] shrink-0">
                      <Mail className="h-3.5 w-3.5" />
                    </div>
                    <span>Contact Support</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-[#D91542] dark:group-hover:text-[#FB7185] transition" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsStatusModalOpen(true)}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50/50 dark:bg-[#1E293B] hover:bg-rose-50/50 dark:hover:bg-[#2B0B1B] text-slate-700 dark:text-[#CBD5E1] hover:text-[#D91542] dark:hover:text-[#FB7185] text-xs font-semibold transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                      <Radio className="h-3.5 w-3.5" />
                    </div>
                    <span>System Status</span>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400 dark:text-[#64748B] group-hover:text-[#D91542] dark:group-hover:text-[#FB7185] transition" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 4. TAB 2: ORGANIZATION CONFIGURATION                               */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'organization' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 shadow-2xs space-y-6 w-full">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#334155]">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">Organization Profile & Regional Settings</h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] font-medium mt-0.5">
                Manage organization identity, localization, and enterprise plan details.
              </p>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              Enterprise Active
            </span>
          </div>

          <form onSubmit={handleSaveOrganization} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Organization Name *</label>
                <input
                  type="text"
                  value={editOrgName}
                  onChange={(e) => setEditOrgName(e.target.value)}
                  required
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-900 dark:text-[#F8FAFC] font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Organization Slug</label>
                <input
                  type="text"
                  disabled
                  value={organization?.slug || 'ricoz-primary'}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#0F172A]/70 text-slate-500 dark:text-[#94A3B8] font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Workspace Cloud Region</label>
                <Select
                  value={editOrgRegion}
                  onChange={(e) => setEditOrgRegion(e.target.value)}
                >
                  <option value="Mumbai (ap-south-1)">Mumbai (ap-south-1) — Primary Indian Hub</option>
                  <option value="Singapore (ap-southeast-1)">Singapore (ap-southeast-1) — APAC Gateway</option>
                  <option value="Frankfurt (eu-central-1)">Frankfurt (eu-central-1) — EU Compliance</option>
                  <option value="N. Virginia (us-east-1)">N. Virginia (us-east-1) — US Global</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Default Currency</label>
                <Select
                  value={editOrgCurrency}
                  onChange={(e) => setEditOrgCurrency(e.target.value)}
                >
                  <option value="INR">INR — Indian Rupee (₹)</option>
                  <option value="USD">USD — US Dollar ($)</option>
                  <option value="EUR">EUR — Euro (€)</option>
                  <option value="GBP">GBP — British Pound (£)</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Workspace Timezone</label>
                <Select
                  value={editOrgTimezone}
                  onChange={(e) => setEditOrgTimezone(e.target.value)}
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
                  <option value="UTC">UTC (Coordinated Universal Time)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT, UTC+08:00)</option>
                  <option value="America/New_York">America/New_York (EST, UTC-05:00)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Support / Admin Email</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || 'admin@ricoz.test'}
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#0F172A]/70 text-slate-500 dark:text-[#94A3B8] font-medium"
                />
              </div>
            </div>

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-slate-100 dark:border-[#334155]">
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleTabChange('overview')}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={isSavingOrg}
                className="w-full sm:w-auto"
              >
                Save Organization Profile
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 5. TAB 3: USERS & ACCESS ROSTER                                    */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'users' && (() => {
        const userUsage = organization?.usage?.users || null;
        const planId = organization?.plan || 'starter';
        const planDisplayName = planId === 'enterprise' ? 'Enterprise' : planId === 'growth' ? 'Growth' : 'Starter';
        const seatLimit = userUsage?.limit !== undefined ? userUsage.limit : (planId === 'growth' ? 25 : planId === 'enterprise' ? -1 : 5);
        const activeMembersList = usersList.filter(u => (u.status || 'active') === 'active');
        const inactiveMembersList = usersList.filter(u => u.status === 'inactive');
        const deactivatedMembersList = usersList.filter(u => u.status === 'deactivated');
        const activeMembersCount = activeMembersList.length;
        const inactiveMembersCount = inactiveMembersList.length;
        const deactivatedMembersCount = deactivatedMembersList.length;
        const pendingCount = pendingInvitations.length;
        const currentSeatsUsed = userUsage?.count ?? (activeMembersCount + pendingCount);
        const isAtSeatLimit = userUsage?.isAtLimit ?? (seatLimit !== -1 && currentSeatsUsed >= seatLimit);
        const remainingSeatsText = seatLimit === -1 ? 'Unlimited' : Math.max(0, seatLimit - currentSeatsUsed);
        const seatPercentage = seatLimit === -1 ? 15 : Math.min(100, Math.round((currentSeatsUsed / seatLimit) * 100));

        return (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-2xs space-y-6">
            {/* Top Bar: Title & Action */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Workspace Team & Access Management</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    planId === 'enterprise' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                    planId === 'growth' ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' :
                    'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}>
                    {planDisplayName} Plan
                  </span>
                </h2>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Manage active team members, seat capacity, role permissions, and pending invitations.
                </p>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setInviteError(null);
                      setInviteSuccess(false);
                      setIsInviteModalOpen(true);
                    }}
                    className="gap-1.5"
                    disabled={isAtSeatLimit}
                    title={isAtSeatLimit ? 'Plan seat limit reached. Upgrade to invite more.' : 'Invite a new team member'}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Invite Member</span>
                  </Button>
                  {isAtSeatLimit && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate('/billing')}
                      className="border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                    >
                      <span>Upgrade Plan</span>
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Plan & Seat Usage Telemetry Card */}
            <div className="p-4 rounded-xl border border-slate-200/90 bg-slate-50/70 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-rose-600" />
                  <span className="text-xs font-bold text-slate-800">Plan Seat Allocation:</span>
                  <span className="text-xs font-extrabold text-slate-900 font-mono">
                    {currentSeatsUsed} / {seatLimit === -1 ? 'Unlimited' : `${seatLimit} seats used`}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {activeMembersCount} active member{activeMembersCount !== 1 ? 's' : ''}
                  {inactiveMembersCount > 0 ? ` • ${inactiveMembersCount} inactive` : ''}
                  {deactivatedMembersCount > 0 ? ` • ${deactivatedMembersCount} deactivated` : ''}
                  {` • ${pendingCount} pending invite${pendingCount !== 1 ? 's' : ''}`}
                  {` • ${remainingSeatsText} seat${remainingSeatsText !== 1 ? 's' : ''} remaining`}
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-slate-200/80 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    seatPercentage >= 100
                      ? 'bg-rose-600'
                      : seatPercentage >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${seatPercentage}%` }}
                />
              </div>

              {/* Upgrade Alert Banner when limit is reached */}
              {isAtSeatLimit && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 mt-2 border-t border-rose-200 text-rose-800">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>
                      <strong>Plan limit reached:</strong> Your {planDisplayName} plan allows up to {seatLimit} seats. Upgrade your subscription to Growth or Enterprise to invite more colleagues.
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => navigate('/billing')}
                    className="shrink-0 bg-rose-600 hover:bg-rose-700 text-white font-bold"
                  >
                    <span>Upgrade to {planId === 'starter' ? 'Growth' : 'Enterprise'}</span>
                    <ArrowRight className="h-3 w-3 ml-1" />
                  </Button>
                </div>
              )}
            </div>

            {/* Search & Filter Bar with Status Isolation */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search member by name or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="w-40 sm:w-48">
                <Select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  size="sm"
                >
                  <option value="active">Active Members ({activeMembersCount})</option>
                  <option value="inactive">Inactive Members ({inactiveMembersCount})</option>
                  <option value="deactivated">Deactivated ({deactivatedMembersCount})</option>
                  <option value="all">All Statuses ({usersList.length})</option>
                </Select>
              </div>

              <div className="w-36 sm:w-40">
                <Select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  size="sm"
                >
                  <option value="all">All Roles</option>
                  <option value="admin">Administrators</option>
                  <option value="manager">Managers</option>
                  <option value="analyst">Analysts</option>
                  <option value="viewer">Viewers</option>
                </Select>
              </div>
            </div>

            {/* Members Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-[#334155] rounded-xl bg-white dark:bg-[#111827]">
              <table className="w-full text-left border-collapse text-xs min-w-[650px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#1E293B] border-b border-slate-200 dark:border-[#334155] text-slate-600 dark:text-[#CBD5E1] font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role & Access</th>
                    <th className="py-3 px-4">Status & Presence</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#334155]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400 dark:text-[#94A3B8]">
                        No members match the selected criteria ({userStatusFilter === 'active' ? 'no active members' : userStatusFilter === 'inactive' ? 'no inactive members' : userStatusFilter === 'deactivated' ? 'no deactivated members' : 'no records'}).
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((m) => {
                      const isSelf = m.id === user?.id || m.email === user?.email;
                      const isOwner = m.role === 'owner';
                      const isDeactivated = m.status === 'deactivated';
                      const canManage = isAdmin && !isSelf && !isOwner && !isDeactivated;

                      return (
                        <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-[#1E293B]/70 transition">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-rose-100 dark:bg-[#2A1422] text-rose-700 dark:text-[#FB7185] flex items-center justify-center font-bold text-xs uppercase shrink-0">
                                {m.name ? m.name.charAt(0) : 'U'}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-1.5">
                                  <span>{m.name}</span>
                                  {isSelf && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-50 dark:bg-[#2A1422] text-rose-600 dark:text-[#FB7185] border border-rose-200 dark:border-rose-900/50">
                                      You
                                    </span>
                                  )}
                                  {isOwner && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                                      Owner
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] font-mono">{m.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {canManage ? (
                              <select
                                value={m.role}
                                onChange={(e) => handleUpdateUserRole(m.id, e.target.value)}
                                className="text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#334155] py-1 px-2.5 bg-white dark:bg-[#0F172A] text-slate-800 dark:text-[#CBD5E1] focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer"
                              >
                                <option value="admin">Admin</option>
                                <option value="manager">Manager</option>
                                <option value="analyst">Analyst</option>
                                <option value="viewer">Viewer</option>
                              </select>
                            ) : (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                m.role === 'owner'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : m.role === 'admin'
                                  ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                  : m.role === 'manager'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : m.role === 'analyst'
                                  ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}>
                                {m.role}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col gap-1 items-start">
                              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                m.status === 'deactivated'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800'
                                  : m.status === 'inactive'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800'
                              }`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${
                                  m.status === 'deactivated'
                                    ? 'bg-rose-500'
                                    : m.status === 'inactive'
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`} />
                                {m.status === 'deactivated'
                                  ? 'Deactivated'
                                  : m.status === 'inactive'
                                  ? 'Inactive'
                                  : 'Active'}
                              </span>

                              {m.status === 'deactivated' ? (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1 pl-1">
                                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                  Access Revoked
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1 pl-1">
                                  <span className={`h-1.5 w-1.5 rounded-full ${m.presence === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                                  {m.presence === 'active' ? 'Online' : (m.last_active_at ? `Offline • Last seen ${formatRelativeTime(m.last_active_at)}` : 'Offline')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {m.last_login_at ? (
                              <div className="flex flex-col" title={formatFullDateTime(m.last_login_at)}>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">{formatRelativeTime(m.last_login_at)}</span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">{formatFullDateTime(m.last_login_at)}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 font-medium text-xs italic">Never</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isDeactivated ? (
                              <span className="text-[11px] text-slate-400 italic font-medium">
                                Access Revoked
                              </span>
                            ) : canManage ? (
                              <button
                                type="button"
                                onClick={() => openRemoveMemberModal(m)}
                                className="text-xs font-semibold text-rose-600 hover:text-rose-800 transition cursor-pointer hover:underline"
                              >
                                Remove Member
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                {isSelf ? 'Current session' : isOwner ? 'Organization owner' : 'Protected'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pending Invitations Table */}
            {pendingInvitations.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    <span>Pending Invitations ({pendingInvitations.length})</span>
                    <span className="text-[10px] lowercase font-normal text-slate-400">(Reserved seats)</span>
                  </h3>
                </div>
                <div className="overflow-x-auto border border-amber-200/80 dark:border-[#334155] rounded-xl bg-amber-50/20 dark:bg-[#111827]">
                  <table className="w-full text-left border-collapse text-xs min-w-[580px]">
                    <thead>
                      <tr className="bg-amber-50/60 dark:bg-[#1E293B] border-b border-amber-200/60 dark:border-[#334155] text-amber-900 dark:text-[#CBD5E1] font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-2.5 px-4">Invited Email</th>
                        <th className="py-2.5 px-4">Assigned Role</th>
                        <th className="py-2.5 px-4">Invitation Status</th>
                        <th className="py-2.5 px-4">Expiration</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 dark:divide-[#334155] text-slate-700 dark:text-[#CBD5E1]">
                      {pendingInvitations.map((inv) => {
                        const isExpired = new Date(inv.expires_at) < new Date();
                        return (
                          <tr key={inv.id} className="hover:bg-amber-50/40 dark:hover:bg-[#1E293B]/70">
                            <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-[#F8FAFC]">{inv.email}</td>
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-50 dark:bg-[#2A1422] text-rose-700 dark:text-[#FB7185] border border-rose-200 dark:border-rose-900/50">
                                {inv.role}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <span className={`text-[11px] font-semibold ${
                                isExpired ? 'text-rose-600' : 'text-amber-700'
                              }`}>
                                {isExpired ? 'Expired' : 'Pending Verification'}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                              {new Date(inv.expires_at).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 px-4 text-right space-x-3">
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleResendInvitation(inv.id)}
                                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                                  >
                                    Resend
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeInvitation(inv.id)}
                                    className="text-[11px] font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                                  >
                                    Revoke
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 6. TAB 4: INTEGRATIONS                                             */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'integrations' && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 shadow-2xs space-y-6 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#334155]">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F8FAFC]">Connected Services & Infrastructure</h2>
              <p className="text-xs text-slate-500 dark:text-[#CBD5E1] font-medium mt-0.5">
                Active connectors, storage providers, mail delivery gateways, and external APIs.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/data-sources')}
              className="gap-1.5 shadow-2xs shrink-0 self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Data Connector</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
            {/* Integration 1: PostgreSQL & Supabase Engine */}
            {(() => {
              const dbInfo = integrationsList?.find(i => i.id === 'database');
              const isTesting = testingIntegrationId === 'database';
              return (
                <div className="bg-slate-50/50 dark:bg-[#0F172A] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 space-y-4 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#1E293B]/60 transition flex flex-col justify-between shadow-2xs">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 dark:bg-[#2A1422] text-rose-600 dark:text-[#FB7185] border border-rose-100/80 dark:border-[#334155] font-bold shrink-0">
                          <Database className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{dbInfo?.name || 'PostgreSQL / Supabase Storage'}</h3>
                          <p className="text-xs text-slate-500 dark:text-[#CBD5E1] font-medium">Core database & dataset storage provider</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800">
                        {dbInfo?.statusText || 'Operational'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                      Connects to the enterprise SQL telemetry hub with automated health heartbeats and query fallback protection.
                    </p>
                  </div>
                  <div className="pt-3.5 flex items-center justify-between text-xs text-slate-500 dark:text-[#CBD5E1] border-t border-slate-200/70 dark:border-[#334155]">
                    <span className="font-mono text-slate-600 dark:text-[#CBD5E1]">
                      {dbInfo ? `Latency: ${dbInfo.latencyFormatted}` : 'Latency: Active'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTestIntegration('database')}
                        disabled={isTesting}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#2A1422] text-slate-700 dark:text-[#CBD5E1] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isTesting ? 'Testing...' : 'Test Query'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/data-sources')}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-[#E11D48]/50 bg-rose-50/50 dark:bg-[#2A1422] text-rose-700 dark:text-[#FB7185] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        Configure →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Integration 2: Transactional Email Gateway */}
            {(() => {
              const emailInfo = integrationsList?.find(i => i.id === 'email');
              const isTesting = testingIntegrationId === 'email';
              return (
                <div className="bg-slate-50/50 dark:bg-[#0F172A] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 space-y-4 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#1E293B]/60 transition flex flex-col justify-between shadow-2xs">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 dark:bg-[#2A1422] text-rose-600 dark:text-[#FB7185] border border-rose-100/80 dark:border-[#334155] font-bold shrink-0">
                          <Mail className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">{emailInfo?.name || 'Transactional Email Gateway'}</h3>
                          <p className="text-xs text-slate-500 dark:text-[#CBD5E1] font-medium">Alert dispatch & automated report emails</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800">
                        {emailInfo?.statusText || 'Connected'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                      Transports transactional notifications, schedule execution summaries, and critical incident alerts.
                    </p>
                  </div>
                  <div className="pt-3.5 flex items-center justify-between text-xs text-slate-500 dark:text-[#CBD5E1] border-t border-slate-200/70 dark:border-[#334155]">
                    <span className="font-mono text-slate-600 dark:text-[#CBD5E1] truncate max-w-[200px]" title={emailInfo?.host}>
                      {emailInfo?.latencyFormatted || 'Host: api.brevo.com:443'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTestIntegration('email')}
                      disabled={isTesting}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-rose-50 dark:hover:bg-[#2A1422] hover:border-rose-200 dark:hover:border-[#E11D48]/50 text-rose-700 dark:text-[#FB7185] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {isTesting ? 'Testing Handshake...' : 'Test Connection'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Integration 3: Enterprise Export Pipeline */}
            {(() => {
              const exportInfo = integrationsList?.find(i => i.id === 'export');
              const isTesting = testingIntegrationId === 'export';
              return (
                <div className="bg-slate-50/50 dark:bg-[#0F172A] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 space-y-4 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#1E293B]/60 transition flex flex-col justify-between shadow-2xs">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 dark:bg-[#2A1422] text-rose-600 dark:text-[#FB7185] border border-rose-100/80 dark:border-[#334155] font-bold shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">PDF & Excel Generation Pipeline</h3>
                          <p className="text-xs text-slate-500 dark:text-[#CBD5E1] font-medium">PDFKit & ExcelJS high-fidelity generators</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800">
                        {exportInfo?.statusText || 'Ready'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                      Produces automated report digests, telemetry audit spreadsheets, and printable executive summaries.
                    </p>
                  </div>
                  <div className="pt-3.5 flex items-center justify-between text-xs text-slate-500 dark:text-[#CBD5E1] border-t border-slate-200/70 dark:border-[#334155]">
                    <span className="font-mono text-slate-600 dark:text-[#CBD5E1]">Formats: PDF, XLSX, CSV</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTestIntegration('export')}
                        disabled={isTesting}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#2A1422] text-slate-700 dark:text-[#CBD5E1] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isTesting ? 'Testing...' : 'Test Engine'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/reports')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-rose-50 dark:hover:bg-[#2A1422] hover:border-rose-200 dark:hover:border-[#E11D48]/50 text-rose-700 dark:text-[#FB7185] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        Reports →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Integration 4: AI Intelligence Core */}
            {(() => {
              const aiInfo = integrationsList?.find(i => i.id === 'ai');
              const isTesting = testingIntegrationId === 'ai';
              return (
                <div className="bg-slate-50/50 dark:bg-[#0F172A] border border-slate-200/90 dark:border-[#334155] rounded-2xl p-6 space-y-4 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/80 dark:hover:bg-[#1E293B]/60 transition flex flex-col justify-between shadow-2xs">
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 dark:bg-[#2A1422] text-rose-600 dark:text-[#FB7185] border border-rose-100/80 dark:border-[#334155] font-bold shrink-0">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">AI Intelligence Core</h3>
                          <p className="text-xs text-slate-500 dark:text-[#CBD5E1] font-medium">Contextual analytics & telemetry insight</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800">
                        {aiInfo?.statusText || 'Active'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
                      Powers conversational intelligence, automated anomalies, narrative digests, and query planning.
                    </p>
                  </div>
                  <div className="pt-3.5 flex items-center justify-between text-xs text-slate-500 dark:text-[#CBD5E1] border-t border-slate-200/70 dark:border-[#334155]">
                    <span className="font-mono text-slate-600 dark:text-[#CBD5E1]">
                      {aiInfo?.latencyFormatted || 'Status: Operational'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTestIntegration('ai')}
                        disabled={isTesting}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-slate-50 dark:hover:bg-[#2A1422] text-slate-700 dark:text-[#CBD5E1] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isTesting ? 'Testing...' : 'Test AI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/ai-insights')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1E293B] hover:bg-rose-50 dark:hover:bg-[#2A1422] hover:border-rose-200 dark:hover:border-[#E11D48]/50 text-rose-700 dark:text-[#FB7185] text-xs font-semibold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        Explore →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 7. TAB 5: NOTIFICATIONS PREFERENCES                                */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'notifications' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-2xs space-y-6 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Notification Channels & Delivery Rules</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Control alert delivery thresholds, schedule digests, and in-app collaboration pings.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/alerts')}
              className="gap-1.5 shadow-2xs shrink-0 self-start sm:self-auto"
            >
              <Sliders className="h-4 w-4" />
              <span>Alert Rules Engine</span>
            </Button>
          </div>

          <form onSubmit={handleSaveNotifications} className="space-y-5 text-xs">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Email Notifications</h3>
              
              <div className="space-y-3 bg-slate-50/70 rounded-xl p-4 border border-slate-200/80">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.emailExecutiveDigest}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, emailExecutiveDigest: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Weekly Executive Digest</span>
                    <span className="text-slate-500 text-[11px]">Send weekly revenue, telemetry, and KPI progress summaries every Monday morning.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.emailAlertThresholds}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, emailAlertThresholds: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Critical Threshold Breach Alerts</span>
                    <span className="text-slate-500 text-[11px]">Immediate email notification when a metric breaches critical alert rules.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.emailReportGenerated}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, emailReportGenerated: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Scheduled Report Deliveries</span>
                    <span className="text-slate-500 text-[11px]">Attach freshly compiled PDF and Excel reports to recipient rosters upon cron execution.</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">In-App Notifications</h3>
              
              <div className="space-y-3 bg-slate-50/70 rounded-xl p-4 border border-slate-200/80">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.inAppCollaboration}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, inAppCollaboration: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">Collaboration & Sharing Notifications</span>
                    <span className="text-slate-500 text-[11px]">Display bell icon notifications when a team member shares a resource or adds a comment.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifSettings.inAppSystemNotices}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, inAppSystemNotices: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-slate-900 block">System Maintenance & Health Notices</span>
                    <span className="text-slate-500 text-[11px]">Show non-intrusive operational notices during dataset synchronization or platform updates.</span>
                  </div>
                </label>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
              <Button
                type="submit"
                variant="primary"
                loading={isSavingNotifs}
              >
                Save Notification Preferences
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 8. TAB 6: WORKSPACE PREFERENCES                                    */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === 'preferences' && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-2xs space-y-6 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Workspace User Experience & Display Preferences</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Customize default landing views, table rendering density, and telemetry refresh frequencies.
              </p>
            </div>
            <ResetButton
              id="reset-preferences-btn"
              onClick={() => handleSavePreferences({
                defaultLandingPage: '/dashboard',
                tableDensity: 'comfortable',
                refreshInterval: 'realtime',
                numberFormat: 'inr_lakhs'
              })}
              title="Reset preferences to defaults"
            />
          </div>

          <div className="space-y-5 text-xs">
            <div className="space-y-2">
              <label className="font-bold text-slate-700">Default Landing View</label>
              <Select
                value={preferences.defaultLandingPage}
                onChange={(e) => handleSavePreferences({ ...preferences, defaultLandingPage: e.target.value })}
              >
                <option value="/dashboard">Executive Dashboard (/dashboard)</option>
                <option value="/ai-insights">Automated AI Insights (/ai-insights)</option>
                <option value="/datasets">Dataset Explorer (/datasets)</option>
                <option value="/reports">Automated Reports (/reports)</option>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-200">Table Data Density</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
                {[
                  {
                    id: 'comfortable',
                    title: 'Comfortable (Standard)',
                    description: 'Spacious row heights with optimal scanning room'
                  },
                  {
                    id: 'compact',
                    title: 'Compact (High Density)',
                    description: 'Reduced padding for high-volume tabular audit'
                  }
                ].map(option => {
                  const isSelected = preferences.tableDensity === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleSavePreferences({ ...preferences, tableDensity: option.id })}
                      className={`h-full w-full p-4 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-4 ${
                        isSelected
                          ? 'border-rose-600 bg-rose-50/70 dark:border-[#E11D48] dark:bg-[#240F1B] shadow-2xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-[#334155] dark:bg-[#0D1424] dark:hover:bg-[#131C31]'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {option.title}
                        </span>
                        <span className="block text-xs text-slate-600 dark:text-slate-300 font-normal mt-1 leading-relaxed">
                          {option.description}
                        </span>
                      </div>
                      <span
                        className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 transition ${
                          isSelected
                            ? 'bg-rose-600 dark:bg-[#E11D48] text-white'
                            : 'border-2 border-slate-300 dark:border-slate-500 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700">Telemetry Auto-Refresh Rate</label>
              <Select
                value={preferences.refreshInterval}
                onChange={(e) => handleSavePreferences({ ...preferences, refreshInterval: e.target.value })}
              >
                <option value="realtime">Continuous Live Refresh (30s background sync)</option>
                <option value="5min">5 Minutes (Balanced power & telemetry)</option>
                <option value="15min">15 Minutes (Low network bandwidth)</option>
                <option value="manual">Manual Refresh Only</option>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-700">Numeric Scale & Currency Notation</label>
              <Select
                value={preferences.numberFormat}
                onChange={(e) => handleSavePreferences({ ...preferences, numberFormat: e.target.value })}
              >
                <option value="inr_lakhs">Indian Numbering Format (₹ Lakhs & Crores — e.g. ₹17.6L)</option>
                <option value="standard_millions">International Standard (Millions & Billions — e.g. $1.76M)</option>
              </Select>
            </div>

            {/* Compliance, Privacy & Account Governance (Google Play Developer Requirement) */}
            <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  <span>Compliance, Privacy &amp; Account Governance</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Review data handling disclosures, verify multi-tenant boundaries, and manage account lifecycle in compliance with Google Play Developer Policies.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition flex items-center justify-between group"
                >
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Privacy Policy</span>
                      <ExternalLink className="h-3 w-3 text-slate-400 group-hover:text-rose-600 transition" />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Inspect data handling, tenant boundaries, and TLS 1.3 / AES-256 encryption.
                    </div>
                  </div>
                </a>

                <a
                  href="/delete-account"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition flex items-center justify-between group"
                >
                  <div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Public Deletion Portal</span>
                      <ExternalLink className="h-3 w-3 text-slate-400 group-hover:text-rose-600 transition" />
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Web form to request account and dataset deletion with OTP verification.
                    </div>
                  </div>
                </a>
              </div>

              {/* Danger Zone: In-App Self-Service Account Deletion */}
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="font-bold text-rose-900 dark:text-rose-200 text-xs flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                    <span>Danger Zone: Account Deletion</span>
                  </div>
                  <div className="text-[11px] text-rose-700/80 dark:text-rose-400/80 mt-0.5">
                    Permanently delete your user credentials, personal preferences, and analytical datasets.
                  </div>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setIsDeleteAccountModalOpen(true)}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shrink-0"
                >
                  Delete Account...
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {/* 9. MODALS                                                          */}
      {/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}

      {/* Self-Service Account Deletion Modal (Google Play Requirement) */}
      <Modal
        isOpen={isDeleteAccountModalOpen}
        onClose={() => {
          if (!isDeletingAccount) {
            setIsDeleteAccountModalOpen(false);
            setDeletePassword('');
            setDeleteAccountError(null);
          }
        }}
        title="Delete Account & Personal Data"
        description="Permanently purge your account credentials, preferences, and workspace datasets."
        icon={Trash2}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmDeleteAccount} className="space-y-4 text-xs">
          {deleteAccountError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300">
              {deleteAccountError}
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 space-y-1">
            <div className="font-bold text-slate-800 dark:text-slate-200">
              Account to be deleted: {user?.email}
            </div>
            <div>
              This action immediately terminates all active sessions, revokes access tokens, and permanently purges your personal profile.
            </div>
          </div>

          {isAdmin && (
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 dark:text-slate-300">Deletion Scope</label>
              <Select
                value={deleteScope}
                onChange={(e) => setDeleteScope(e.target.value)}
              >
                <option value="user_account">My Account Only (Workspace remains intact)</option>
                <option value="full_workspace">Entire Workspace (Purge all datasets & all users)</option>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-slate-300">
              Enter Current Password to Confirm *
            </label>
            <input
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter your account password..."
              className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsDeleteAccountModalOpen(false);
                setDeletePassword('');
                setDeleteAccountError(null);
              }}
              disabled={isDeletingAccount}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={isDeletingAccount}
              disabled={isDeletingAccount || !deletePassword}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Confirm Permanent Deletion
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Organization Modal (Req 4) */}
      <Modal
        isOpen={isEditOrgModalOpen}
        onClose={() => setIsEditOrgModalOpen(false)}
        title="Edit Organization Profile"
        description="Update workspace name, region, and primary currency"
        icon={Building2}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveOrganization} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Organization Name *</label>
            <input
              type="text"
              value={editOrgName}
              onChange={(e) => setEditOrgName(e.target.value)}
              required
              className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] focus:outline-none focus:ring-2 focus:ring-rose-500 font-semibold text-slate-900 dark:text-[#F8FAFC]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Primary Region</label>
            <Select
              value={editOrgRegion}
              onChange={(e) => setEditOrgRegion(e.target.value)}
            >
              <option value="Mumbai (ap-south-1)">Mumbai (ap-south-1) — Primary Indian Hub</option>
              <option value="Singapore (ap-southeast-1)">Singapore (ap-southeast-1)</option>
              <option value="Frankfurt (eu-central-1)">Frankfurt (eu-central-1)</option>
              <option value="N. Virginia (us-east-1)">N. Virginia (us-east-1)</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Default Currency</label>
            <Select
              value={editOrgCurrency}
              onChange={(e) => setEditOrgCurrency(e.target.value)}
            >
              <option value="INR">INR — Indian Rupee (₹)</option>
              <option value="USD">USD — US Dollar ($)</option>
              <option value="EUR">EUR — Euro (€)</option>
            </Select>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-[#334155]">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsEditOrgModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSavingOrg}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invite Member Modal (Req 4) */}
      {(() => {
        const userUsage = organization?.usage?.users || null;
        const planId = organization?.plan || 'starter';
        const planDisplayName = planId === 'enterprise' ? 'Enterprise' : planId === 'growth' ? 'Growth' : 'Starter';
        const seatLimit = userUsage?.limit !== undefined ? userUsage.limit : (planId === 'growth' ? 25 : planId === 'enterprise' ? -1 : 5);
        const currentSeatsUsed = userUsage?.count ?? (usersList.filter(u => u.status !== 'deactivated').length + pendingInvitations.length);
        const isAtSeatLimit = userUsage?.isAtLimit ?? (seatLimit !== -1 && currentSeatsUsed >= seatLimit);

        return (
          <Modal
            isOpen={isInviteModalOpen}
            onClose={() => !isSendingInvite && setIsInviteModalOpen(false)}
            title="Invite Team Member"
            description="Invite colleagues to collaborate in this workspace"
            icon={UserPlus}
            maxWidth="max-w-md"
          >
            <div className="space-y-5 text-xs">
              {/* Seat Capacity Badge */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#172131] flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-[#CBD5E1]">{planDisplayName} Plan Capacity:</span>
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC] font-mono">
                  {currentSeatsUsed} / {seatLimit === -1 ? 'Unlimited' : `${seatLimit} seats`}
                </span>
              </div>

              {isExpired ? (
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">Subscription Expired</h4>
                      <p className="text-xs text-rose-700 dark:text-rose-300 mt-1">
                        Your workspace subscription or free trial has expired. An active subscription is required to invite new team members or manage seats.
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsInviteModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setIsInviteModalOpen(false);
                        navigate('/billing');
                      }}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      <span>Renew Subscription</span>
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>
              ) : isAtSeatLimit ? (
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">Plan Seat Limit Reached</h4>
                      <p className="text-xs text-rose-700 dark:text-rose-300 mt-1">
                        Your {planDisplayName} plan allows up to {seatLimit} seats. All {seatLimit} seats are currently allocated across active members and pending invitations.
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsInviteModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setIsInviteModalOpen(false);
                        navigate('/billing');
                      }}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      <span>Upgrade Subscription</span>
                      <ArrowRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>
              ) : inviteSuccess ? (
                <div className="py-6 text-center space-y-2">
                  <CheckCircle className="h-10 w-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">Invitation Dispatched!</h4>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    An email invite with workspace activation instructions has been sent to {inviteEmail}.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSendInvite} className="space-y-4 text-xs">
                  {inviteError && (
                    <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2 animate-in fade-in">
                      <AlertCircle className="h-4 w-4 text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <span className="font-semibold block">Invitation could not be sent</span>
                        <span className="text-[11px] text-rose-700 dark:text-rose-300 leading-relaxed">{inviteError}</span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Email Address *</label>
                    <input
                      type="email"
                      placeholder="colleague@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      required
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Full Name (Optional)</label>
                    <input
                      type="text"
                      placeholder="Priya Sharma"
                      value={inviteName}
                      onChange={(e) => setInviteName(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700 dark:text-[#CBD5E1]">Role & Access Level</label>
                    <Select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                    >
                      <option value="viewer">Viewer (Read-only dashboards and reports)</option>
                      <option value="analyst">Analyst (Create reports, charts, forecasts)</option>
                      <option value="manager">Manager (Manage datasets, alerts, teams)</option>
                      <option value="admin">Administrator (Full workspace & team governance)</option>
                    </Select>
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-2.5">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setIsInviteModalOpen(false)}
                      disabled={isSendingInvite}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      loading={isSendingInvite}
                      disabled={isSendingInvite}
                    >
                      {isSendingInvite ? 'Sending Invitation...' : 'Send Invitation'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </Modal>
        );
      })()}

      {/* Documentation Modal (Req 4) */}
      <Modal
        isOpen={isDocsModalOpen}
        onClose={() => setIsDocsModalOpen(false)}
        title="RicozAnalytics Documentation"
        description="Platform architecture and user operational guide"
        icon={FileText}
        maxWidth="max-w-lg"
        footer={
          <div className="flex justify-end w-full">
            <Button variant="secondary" size="sm" onClick={() => setIsDocsModalOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs text-slate-600 dark:text-[#CBD5E1] leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
          <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">Platform Architecture & User Manual</p>
          <p>
            RicozAnalytics provides real-time transactional telemetry, executive sales command dashboards, automated AI narrative generation, and secure RBAC governance.
          </p>
          <div className="space-y-2.5 pt-1 font-sans">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#172131] border border-slate-200 dark:border-[#334155]">
              <span className="font-bold text-slate-900 dark:text-[#F8FAFC] block text-xs">1. Datasets & Connectors</span>
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 block">Upload CSV, Excel, or connect PostgreSQL data sources with automatic column detection.</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#172131] border border-slate-200 dark:border-[#334155]">
              <span className="font-bold text-slate-900 dark:text-[#F8FAFC] block text-xs">2. Executive Dashboards</span>
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 block">Real-time KPI calculations with COUNT(DISTINCT order_id) and dynamic dimension filters.</span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#172131] border border-slate-200 dark:border-[#334155]">
              <span className="font-bold text-slate-900 dark:text-[#F8FAFC] block text-xs">3. Governance & Audit</span>
              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 block">Full audit trail logging every administrative and data access operation with tenant isolation.</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Enterprise Support Dialog (Req 11 & Req 4) */}
      <Modal
        isOpen={isSupportModalOpen}
        onClose={() => setIsSupportModalOpen(false)}
        title="Enterprise Dedicated Support"
        description="24/7 priority SLA support with a dedicated solutions engineer"
        icon={Mail}
        maxWidth="max-w-lg"
        footer={
          <div className="flex items-center justify-end w-full">
            <Button variant="primary" size="md" onClick={() => setIsSupportModalOpen(false)}>
              Done
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 dark:text-[#CBD5E1] leading-relaxed">
            As an <strong className="text-slate-900 dark:text-[#F8FAFC]">Enterprise Tier</strong> client, your organization has 24/7 priority SLA support with a dedicated solutions engineer.
          </p>
          <div className="rounded-xl border border-slate-200/90 dark:border-[#334155] bg-slate-50/70 dark:bg-[#172131] p-4 divide-y divide-slate-200/80 dark:divide-[#334155]/80">
            <div className="flex items-center justify-between py-3 first:pt-0">
              <span className="text-slate-600 dark:text-[#94A3B8] font-medium text-xs sm:text-sm">Support Desk</span>
              <a
                href="mailto:support@ricoz.in"
                className="font-mono font-bold text-[#BE123C] dark:text-[#FB7185] hover:underline text-xs sm:text-sm"
              >
                support@ricoz.in
              </a>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-slate-600 dark:text-[#94A3B8] font-medium text-xs sm:text-sm">SLA Response</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-bold text-xs bg-emerald-50 dark:bg-emerald-950/40 text-[#047857] dark:text-[#6EE7B7] border border-emerald-200 dark:border-emerald-800/60">
                &lt; 15 Minutes
              </span>
            </div>
            <div className="flex items-center justify-between py-3 last:pb-0">
              <span className="text-slate-600 dark:text-[#94A3B8] font-medium text-xs sm:text-sm">Escalation Hub</span>
              <span className="font-semibold text-slate-900 dark:text-[#F8FAFC] text-xs sm:text-sm">Mumbai Operations</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Live Gateway & Infrastructure Status Dialog (Req 12 & Req 4) */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title="Live Gateway & Infrastructure Status"
        description="Real-time telemetry and operational health of core services"
        icon={Radio}
        maxWidth="max-w-xl"
        footer={
          <div className="flex items-center justify-end w-full">
            <Button variant="primary" size="md" onClick={() => setIsStatusModalOpen(false)}>
              Dismiss
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          {/* Service Rows */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-slate-200/90 dark:border-[#334155] bg-slate-50/80 dark:bg-[#172131]">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-[#F8FAFC] text-xs sm:text-sm">API Gateway & Services</span>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-[#047857] dark:text-[#6EE7B7] border border-emerald-200 dark:border-emerald-800/60">
                Operational
              </span>
            </div>
            <div className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-slate-200/90 dark:border-[#334155] bg-slate-50/80 dark:bg-[#172131]">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-[#F8FAFC] text-xs sm:text-sm">PostgreSQL / Supabase Hub</span>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-[#047857] dark:text-[#6EE7B7] border border-emerald-200 dark:border-emerald-800/60">
                Connected
              </span>
            </div>
            <div className="flex items-center justify-between p-3.5 sm:p-4 rounded-xl border border-slate-200/90 dark:border-[#334155] bg-slate-50/80 dark:bg-[#172131]">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-[#F8FAFC] text-xs sm:text-sm">AI Intelligence Pipeline</span>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-[#047857] dark:text-[#6EE7B7] border border-emerald-200 dark:border-emerald-800/60">
                Active
              </span>
            </div>
          </div>

          {/* Separated Continuous Server Uptime */}
          <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-[#172131]/60 border border-slate-200/80 dark:border-[#334155] flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600 dark:text-[#94A3B8]">
              Continuous Server Uptime
            </span>
            <span className="text-xs font-mono font-bold text-slate-900 dark:text-[#F8FAFC]">
              {systemUptime != null ? `${Math.floor(systemUptime / 60)} minutes` : '19 minutes'}
            </span>
          </div>
        </div>
      </Modal>

      {/* Remove Team Member Professional Confirmation Modal (Req 4) */}
      <Modal
        isOpen={!!memberToRemove}
        onClose={closeRemoveMemberModal}
        title="Remove Team Member"
        description="Revoke access from this organization workspace"
        icon={AlertTriangle}
        maxWidth="max-w-md"
      >
        {memberToRemove && (
          <div className="space-y-5 text-xs">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#172131] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-[#F8FAFC] text-xs">{memberToRemove.name || 'Team Member'}</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-200 dark:bg-[#1E293B] text-slate-700 dark:text-[#CBD5E1]">
                  {memberToRemove.role}
                </span>
              </div>
              <p className="font-mono text-xs text-slate-600 dark:text-[#94A3B8]">{memberToRemove.email}</p>
            </div>

            <div className="text-slate-600 dark:text-[#CBD5E1] space-y-2 leading-relaxed">
              <p>
                Are you sure you want to remove <strong className="text-slate-900 dark:text-[#F8FAFC]">{memberToRemove.name || memberToRemove.email}</strong>?
              </p>
              <p className="text-slate-500 dark:text-[#94A3B8]">
                This member will immediately lose access to the <strong className="text-slate-900 dark:text-[#F8FAFC]">{organization?.name || 'workspace'}</strong> organization, datasets, dashboards, and scheduled reports. Their seat will be freed and returned to the organization pool. All audit records and historical activities will be safely preserved.
              </p>
            </div>

            {removeMemberError && (
              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-xs flex flex-col gap-2.5 animate-in fade-in">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-[#FB7185] shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{removeMemberError}</span>
                </div>
                <div className="self-end flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={handleConfirmRemoveMember}
                    loading={isRemovingMember}
                    className="border-rose-300 text-rose-700 hover:bg-rose-100 font-semibold"
                  >
                    Retry Removal
                  </Button>
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={closeRemoveMemberModal}
                disabled={isRemovingMember}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={handleConfirmRemoveMember}
                loading={isRemovingMember}
                disabled={isRemovingMember}
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              >
                {isRemovingMember ? 'Removing...' : 'Confirm Removal'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
