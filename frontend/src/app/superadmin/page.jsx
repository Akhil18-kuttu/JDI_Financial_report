"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Users,
  UserPlus,
  Trash2,
  Activity,
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Search,
  KeyRound,
  Shield,
  X,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import {
  getAuthSession,
  logout,
  fetchAllUsers,
  createNewUser,
  deleteUser,
  fetchUserLogs,
} from "@/lib/services/authService";
import { formatDate } from "@/lib/utils/formatters";

export default function SuperAdminPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("users"); // 'users' | 'logs'

  // Users state
  const [users, setUsers] = useState([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState("");

  // Create User Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("ADMIN");
  const [createError, setCreateError] = useState("");
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [createSuccessMsg, setCreateSuccessMsg] = useState("");

  // Logs state
  const [logs, setLogs] = useState([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logFilter, setLogFilter] = useState("ALL");

  // Notifications
  const [bannerNotice, setBannerNotice] = useState(null);

  // Authentication check
  useEffect(() => {
    let mounted = true;
    getAuthSession().then((session) => {
      if (!mounted) return;
      if (!session) {
        router.replace("/adminlogin");
        return;
      }
      if (session.role !== "SUPER_ADMIN") {
        // Non-superadmin redirected to regular admin page
        router.replace("/admin");
        return;
      }
      setCurrentUser(session.user);
      loadUsers();
    });

    return () => {
      mounted = false;
    };
  }, [router]);

  const loadUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const data = await fetchAllUsers();
      setUsers(data);
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const loadLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const data = await fetchUserLogs(100);
      setLogs(data);
    } catch (err) {
      console.error("Failed to load logs:", err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === "logs") {
      loadLogs();
    } else {
      loadUsers();
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateSuccessMsg("");
    setIsSubmittingUser(true);

    try {
      const res = await createNewUser({
        username: newUsername.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      });

      setCreateSuccessMsg(`User ${res.username} successfully created!`);
      setNewUsername("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("ADMIN");
      await loadUsers();
      setTimeout(() => {
        setShowCreateModal(false);
        setCreateSuccessMsg("");
      }, 1200);
    } catch (err) {
      setCreateError(err.message || "Failed to create user.");
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleDeleteUser = async (user) => {
    if (user.role === "SUPER_ADMIN") {
      alert("Super Admin accounts cannot be deleted.");
      return;
    }

    const confirm = window.confirm(
      `Are you sure you want to permanently remove user: "${user.username}" (${user.role})?`
    );
    if (!confirm) return;

    try {
      await deleteUser(user.id);
      setBannerNotice(`User "${user.username}" successfully deleted.`);
      setTimeout(() => setBannerNotice(null), 4000);
      loadUsers();
    } catch (err) {
      alert(err.message || "Failed to delete user.");
    }
  };

  const handleLogout = async () => {
    await logout();
    window.location.href = "/adminlogin";
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Filtered lists
  const filteredUsers = users.filter(
    (u) =>
      u.username?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.role?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredLogs = logs.filter((log) => {
    if (logFilter === "ALL") return true;
    if (logFilter === "SUCCESS") return log.status === "SUCCESS";
    if (logFilter === "FAILED") return log.status === "FAILED";
    return true;
  });

  const adminCount = users.filter((u) => u.role === "ADMIN").length;
  const staffCount = users.filter(
    (u) => u.role === "STAFF" || u.role === "PLANNER"
  ).length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-slate-900 border-b border-purple-950/60 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative h-8 w-28 brightness-110">
              <Image
                src="/jdi-logo.png"
                alt="JDI Wealth"
                fill
                sizes="120px"
                className="object-contain"
                priority
              />
            </div>
            <span className="hidden sm:inline text-purple-400 font-mono text-xs px-2 py-0.5 rounded border border-purple-800 bg-purple-950/50">
              SUPER_ADMIN CONSOLE
            </span>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            {/* Link to Advisor Admin Dashboard */}
            <button
              onClick={() => router.push("/admin")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 transition-colors cursor-pointer"
            >
              <span>Advisor Admin Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            {/* User Profile Badge */}
            <div className="hidden md:flex items-center gap-2 pl-3 border-l border-slate-800">
              <div className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                SA
              </div>
              <div className="text-left text-xs">
                <div className="font-semibold text-slate-200">
                  {currentUser.username}
                </div>
                <div className="text-[10px] text-purple-400 font-mono">
                  {currentUser.role}
                </div>
              </div>
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Banner Notice */}
        {bannerNotice && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-800 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{bannerNotice}</span>
          </div>
        )}

        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-950/80 text-purple-400 flex items-center justify-center border border-purple-800/40">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Total Users</div>
              <div className="text-xl font-bold text-slate-100">{users.length}</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-950/80 text-blue-400 flex items-center justify-center border border-blue-800/40">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Active Admins</div>
              <div className="text-xl font-bold text-blue-300">{adminCount}</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-950/80 text-emerald-400 flex items-center justify-center border border-emerald-800/40">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Staff & Planners</div>
              <div className="text-xl font-bold text-emerald-300">{staffCount}</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-950/80 text-amber-400 flex items-center justify-center border border-amber-800/40">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-slate-400 font-medium">Security Audits</div>
              <div className="text-xl font-bold text-amber-300">Live</div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-slate-800 flex items-center justify-between">
          <nav className="flex space-x-6">
            <button
              onClick={() => handleTabChange("users")}
              className={`pb-3 text-sm font-semibold border-b-2 flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === "users"
                  ? "border-purple-500 text-purple-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>User Management</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {users.length}
              </span>
            </button>

            <button
              onClick={() => handleTabChange("logs")}
              className={`pb-3 text-sm font-semibold border-b-2 flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === "logs"
                  ? "border-purple-500 text-purple-400"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>User & Login Activity Logs</span>
            </button>
          </nav>

          {activeTab === "users" && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create New User / Admin</span>
            </button>
          )}

          {activeTab === "logs" && (
            <button
              onClick={loadLogs}
              disabled={isLoadingLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingLogs ? "animate-spin" : ""}`}
              />
              <span>Refresh Logs</span>
            </button>
          )}
        </div>

        {/* TAB 1: USERS */}
        {activeTab === "users" && (
          <div className="space-y-4">
            {/* Search Filter */}
            <div className="flex items-center justify-between gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by username, email or role..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="text-xs text-slate-500">
                SUPER_ADMIN has privilege to create/manage ADMIN and STAFF accounts
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-4">Created Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {isLoadingUsers ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading user records from MongoDB...
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No user accounts found matching your query.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSuper = u.role === "SUPER_ADMIN";
                      const isSelf = u.id === currentUser.id;

                      return (
                        <tr key={u.id} className="hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-200">
                              {u.username}
                              {isSelf && (
                                <span className="ml-2 text-[10px] bg-purple-950 text-purple-300 px-1.5 py-0.5 rounded border border-purple-800">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {u.email}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                                u.role === "SUPER_ADMIN"
                                  ? "bg-purple-950 text-purple-300 border border-purple-800"
                                  : u.role === "ADMIN"
                                  ? "bg-blue-950 text-blue-300 border border-blue-800"
                                  : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400">
                            {u.lastLoginAt
                              ? new Date(u.lastLoginAt).toLocaleString("en-IN", {
                                  dateStyle: "short",
                                  timeStyle: "short",
                                })
                              : "Never logged in"}
                          </td>
                          <td className="py-3 px-4 text-slate-400">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isSuper || isSelf ? (
                              <span className="text-[10px] text-slate-600 italic">
                                Protected
                              </span>
                            ) : (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded transition-colors cursor-pointer"
                                title="Remove User"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: AUDIT & LOGIN LOGS */}
        {activeTab === "logs" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Status Filter:</span>
                <div className="flex rounded-lg border border-slate-800 overflow-hidden text-xs">
                  {["ALL", "SUCCESS", "FAILED"].map((f) => (
                    <button
                      key={f}
                      onClick={() => setLogFilter(f)}
                      className={`px-3 py-1 font-semibold cursor-pointer ${
                        logFilter === f
                          ? "bg-purple-600 text-white"
                          : "bg-slate-900 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-xs text-slate-500">
                Audit trail stores all login events, attempts, and account creations
              </div>
            </div>

            {/* Logs Table */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950/80 text-slate-400 font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">IP Address</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {isLoadingLogs ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 font-sans">
                        <div className="w-5 h-5 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading activity logs from MongoDB...
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500 font-sans">
                        No activity logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/40 text-[11px]">
                        <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString("en-IN", {
                            dateStyle: "short",
                            timeStyle: "medium",
                          })}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-200">
                          {log.username}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-purple-300">{log.action}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              log.status === "SUCCESS"
                                ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                                : "bg-rose-950 text-rose-400 border border-rose-800"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-400">
                          {log.ipAddress}
                        </td>
                        <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                          {JSON.stringify(log.details)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal: Create User */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-purple-400" />
                <h3 className="font-bold text-sm text-slate-100">
                  Create New Account
                </h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-500 hover:text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3 bg-rose-950/80 border border-rose-800 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            {createSuccessMsg && (
              <div className="p-3 bg-emerald-950/80 border border-emerald-800 rounded-lg text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{createSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">
                  Role
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-purple-500 font-semibold"
                >
                  <option value="ADMIN">ADMIN (Can access admin dashboard)</option>
                  <option value="PLANNER">PLANNER (Financial Planner)</option>
                  <option value="STAFF">STAFF (Support Staff)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">
                  Username
                </label>
                <input
                  type="text"
                  placeholder="e.g. planner.rahul"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="e.g. rahul@jdiwealth.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">
                  Password (Will be bcrypt-hashed in MongoDB)
                </label>
                <input
                  type="password"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
                  required
                  minLength={6}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUser}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingUser ? "Creating in DB..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
