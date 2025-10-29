import React, { useEffect, useState } from "react";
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

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiService.getAllUsers();
      setUsers(res || []);
    } catch (error) {
      console.error('Failed to load users', error);
      toast({ title: 'Failed to load users', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="pt-24 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>All Users</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p>Loading users...</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-auto text-sm">
                    <thead>
                      <tr className="text-left">
                        <th className="px-4 py-2">ID</th>
                        <th className="px-4 py-2">Username</th>
                        <th className="px-4 py-2">Email</th>
                        <th className="px-4 py-2">Full Name</th>
                        <th className="px-4 py-2">Verified</th>
                        <th className="px-4 py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id} className="border-t">
                          <td className="px-4 py-2">{u.id}</td>
                          <td className="px-4 py-2">{u.username}</td>
                          <td className="px-4 py-2">{u.email}</td>
                          <td className="px-4 py-2">{u.fullName}</td>
                          <td className="px-4 py-2">{u.isVerified ? 'Yes' : 'No'}</td>
                          <td className="px-4 py-2">
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(u.id || '')}>Copy ID</Button>
                              <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(u.email || ''); toast({ title: 'Email copied' }); }}>Copy Email</Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
