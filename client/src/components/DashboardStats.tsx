import React from 'react';
import { useQuery } from '@tanstack/react-query';
import apiService from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

function NumberFmt({ value }: { value: number }) {
  return <span>{new Intl.NumberFormat().format(value)}</span>;
}

export default function DashboardStats() {
  const { isAdmin } = useAuth();

  // Only query admin stats for admin users. Regular users should not trigger
  // requests to /api/admin/stats (would cause 403 responses).
  if (!isAdmin) return null;
  const { data, isLoading, error } = useQuery<{
    totalUsers: number;
    activeListings: number;
    messagesToday: number;
    systemStatus: string;
  }>({
    queryKey: ['dashboardStats'],
    queryFn: () => apiService.getDashboardStats(),
    refetchInterval: 60_000, // refresh every 60s
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => (
          <div key={i} className="p-6 bg-white rounded-lg shadow-sm animate-pulse h-28" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return <div className="text-sm text-muted-foreground">Unable to load stats</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
      <div className="p-6 bg-white rounded-lg shadow-sm">
        <div className="text-sm text-muted-foreground">Total Users</div>
        <div className="text-2xl font-bold"><NumberFmt value={data.totalUsers} /></div>
      </div>

      <div className="p-6 bg-white rounded-lg shadow-sm">
        <div className="text-sm text-muted-foreground">Active Listings</div>
        <div className="text-2xl font-bold"><NumberFmt value={data.activeListings} /></div>
      </div>

      <div className="p-6 bg-white rounded-lg shadow-sm">
        <div className="text-sm text-muted-foreground">Messages Today</div>
        <div className="text-2xl font-bold"><NumberFmt value={data.messagesToday} /></div>
      </div>

      <div className="p-6 bg-white rounded-lg shadow-sm">
        <div className="text-sm text-muted-foreground">System Status</div>
        <div className="text-2xl font-bold">{data.systemStatus}</div>
      </div>
    </div>
  );
}
