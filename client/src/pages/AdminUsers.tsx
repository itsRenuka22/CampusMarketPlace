import React, { useEffect, useState, useCallback, useMemo } from "react";
import Navigation from "@/components/Navigation";
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'wouter';
import { apiService, User } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export default function AdminUsers() {
  const { isAdmin, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [processingIds, setProcessingIds] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<'active' | 'suspended' | 'deleted'>('active');

  const loadUsers = async () => {
    setLoading(true);
    try {
      // use the admin endpoint to ensure we get full list for management
      const res = await apiService.getAllUsersForAdmin();
      // defensive: ensure we have an array
      setUsers(Array.isArray(res) ? res : (res ? [res as unknown as User] : []));
    } catch (error: any) {
      console.error('Failed to load users', error);
      toast({ title: 'Failed to load users', description: error?.message || 'Unable to fetch users', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const setProcessing = (id: string, v: boolean) => {
    setProcessingIds(prev => ({ ...prev, [id]: v }));
  };

  const handleSuspendToggle = async (targetId: string, currentlySuspended?: boolean) => {
    if (targetId === currentUser?.id) {
      toast({ title: 'Action blocked', description: 'You cannot suspend yourself', variant: 'destructive' });
      return;
    }

    setProcessing(targetId, true);
    try {
      const suspended = !Boolean(currentlySuspended);
      // Use the new PATCH status endpoint for clarity
      await apiService.updateUserStatus(targetId, suspended);
      if (suspended) {
        toast({ title: '✅ User has been suspended successfully.' });
      } else {
        // For unsuspend, show the exact requested message
        toast({ title: '✅ User has been unsuspended successfully.' });
      }
      await loadUsers();
      // switch tab back to active when we unsuspend someone so admin sees them move
      if (!suspended) setTab('active');
    } catch (e: any) {
      console.error('suspend failed', e);
      // Friendly handling for authorization errors
      // Network-level failures (e.g., CORS/preflight blocked, server unreachable) often surface
      // as a TypeError with message 'Failed to fetch' in browsers. Detect that and show a
      // friendly message.
      const status = (e && (e as any).status) || null;
      const msg = e?.message || String(e);

      if (status === 403) {
        toast({ title: 'Permission denied', description: 'You are not authorized to perform this action.', variant: 'destructive' });
      } else if (status === 500) {
        toast({ title: 'Server error', description: 'An unexpected error occurred. Please try again later.', variant: 'destructive' });
      } else if (msg && msg.toLowerCase().includes('failed to fetch')) {
        // Friendly network error message
        toast({ title: '❌ Unable to connect to the server', description: 'Please check your network or try again later.', variant: 'destructive' });
      } else if (e instanceof TypeError) {
        // Generic client-side fetch error
        toast({ title: '❌ Unable to connect to the server', description: 'Please check your network or try again later.', variant: 'destructive' });
      } else {
        toast({ title: 'Failed', description: e?.message || 'Could not change suspend state', variant: 'destructive' });
      }
    } finally {
      setProcessing(targetId, false);
    }
  };

  const handleDeleteUser = async (targetId: string) => {
    if (targetId === currentUser?.id) {
      toast({ title: 'Action blocked', description: 'You cannot delete your own admin account', variant: 'destructive' });
      return;
    }

  const ok = window.confirm('Are you sure you want to delete this user? This will mark the account as deleted and remove it from active lists.');
  if (!ok) return;

    setProcessing(targetId, true);
    try {
      await apiService.deleteUserAsAdmin(targetId);
      toast({ title: 'User deleted successfully!' });
      await loadUsers();
    } catch (e: any) {
      console.error('delete failed', e);
      if (e && (e as any).status === 403) {
        toast({ title: 'Permission denied', description: 'You are not authorized to perform this action.', variant: 'destructive' });
      } else {
        toast({ title: 'Delete failed', description: e?.message || 'Could not delete user', variant: 'destructive' });
      }
    } finally {
      setProcessing(targetId, false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const safeLoad = async () => {
      if (!isLoading && isAdmin) {
        try {
          await loadUsers();
        } catch (e) {
          if (mounted) console.error('loadUsers error', e);
        }
      }
    };

    safeLoad();
    return () => { mounted = false; };
  }, [isAdmin, isLoading]);

  // Filter users by selected tab and search text
  const displayedUsers = useMemo(() => {
    const q = search.trim().toLowerCase();

    const byTab = users.filter(u => {
      if (tab === 'active') return !u.suspended && !u.deleted;
      if (tab === 'suspended') return Boolean(u.suspended) && !u.deleted;
      if (tab === 'deleted') return Boolean(u.deleted);
      return true;
    });

    if (!q) return byTab;

    return byTab.filter(u => {
      return (
        String(u.id).toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, tab]);

  const handleCopy = useCallback(async (text: string, label?: string) => {
    try {
      if (!text) throw new Error('Nothing to copy');
      await navigator.clipboard.writeText(text);
      toast({ title: `${label || 'Copied'}`, description: text });
    } catch (e: any) {
      console.error('copy failed', e);
      toast({ title: 'Copy failed', description: e?.message || 'Could not copy to clipboard', variant: 'destructive' });
    }
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardHeader>
              <CardTitle>All Users</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg bg-muted p-1">
                      <button className={`px-3 py-1 rounded ${tab === 'active' ? 'bg-white shadow' : 'text-muted-foreground'}`} onClick={() => setTab('active')}>Active</button>
                      <button className={`px-3 py-1 rounded ${tab === 'suspended' ? 'bg-white shadow' : 'text-muted-foreground'}`} onClick={() => setTab('suspended')}>Suspended</button>
                      <button className={`px-3 py-1 rounded ${tab === 'deleted' ? 'bg-white shadow' : 'text-muted-foreground'}`} onClick={() => setTab('deleted')}>Deleted</button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Search users"
                      placeholder="Search by name or email"
                      className="input input-bordered w-full max-w-sm"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <Button size="sm" onClick={() => loadUsers()}>Refresh</Button>
                  </div>
                </div>

                {loading ? (
                  <p>Loading users...</p>
                ) : (
                  <div className="overflow-x-auto">
                    {displayedUsers.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground">
                        {tab === 'active' && 'No active users found.'}
                        {tab === 'suspended' && 'No suspended users found.'}
                        {tab === 'deleted' && 'No deleted users found.'}
                      </div>
                    ) : (
                      <table className="w-full table-auto text-sm">
                        <thead>
                          <tr className="text-left">
                            <th className="px-4 py-2">Name</th>
                            <th className="px-4 py-2">Email</th>
                            <th className="px-4 py-2">Role</th>
                            <th className="px-4 py-2">Status</th>
                            <th className="px-4 py-2">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayedUsers.map((u) => (
                            <tr key={u.id} className="border-t">
                              <td className="px-4 py-2">{u.fullName || u.username}</td>
                              <td className="px-4 py-2">{u.email}</td>
                              <td className="px-4 py-2">{u.role || 'USER'}</td>
                              <td className="px-4 py-2">{u.deleted ? 'Deleted' : (u.suspended ? 'Suspended' : 'Active')}</td>
                              <td className="px-4 py-2">
                                <div className="flex gap-2 flex-wrap">
                                  <Button size="sm" variant="outline" onClick={() => handleCopy(String(u.id), 'ID copied')}>Copy ID</Button>
                                  <Button size="sm" variant="ghost" onClick={() => handleCopy(u.email || '', 'Email copied')}>Copy Email</Button>
                                  {!u.deleted && (
                                    <>
                                      <Button size="sm" variant={u.suspended ? "destructive" : "ghost"} onClick={() => handleSuspendToggle(u.id, u.suspended)} disabled={!!processingIds[u.id]}>
                                        {u.suspended ? 'Unsuspend' : 'Suspend'}
                                      </Button>
                                      <Button size="sm" variant="destructive" onClick={() => handleDeleteUser(u.id)} disabled={!!processingIds[u.id]}>Delete</Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
