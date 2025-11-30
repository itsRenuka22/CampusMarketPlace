import React from "react";
import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import apiService, { User, Listing } from '@/services/api';
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, Package, MessageSquare, Settings, Shield, AlertTriangle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";

export default function Admin() {
  const { user, isAdmin, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  // Redirect non-admin users using effect to avoid side-effects during render
  React.useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  // Fetch real dashboard stats from API
  const { data: dashboardStats, isLoading: loadingStats, error: statsError } = useQuery<{
    totalUsers?: number;
    activeListings?: number;
    messagesToday?: number;
    systemStatus?: string;
  }>({
    queryKey: ['adminDashboardStats'],
    queryFn: () => apiService.getDashboardStats(),
    refetchInterval: 30_000, // refresh every 30s
  });

  // Separate query for accurate user count
  const { data: userCountData } = useQuery<{ totalUsers: number }>({
    queryKey: ['adminUserCount'],
    queryFn: () => apiService.getUserCount(),
    refetchInterval: 30_000,
  });

  // Format stats for display
  const stats = [
    { 
      title: "Total Users", 
      value: userCountData?.totalUsers ?? dashboardStats?.totalUsers ?? 0, 
      icon: Users, 
      color: "text-blue-600",
      isLoading: loadingStats
    },
    { 
      title: "Active Listings", 
      value: dashboardStats?.activeListings ?? 0, 
      icon: Package, 
      color: "text-green-600",
      isLoading: loadingStats
    },
    { 
      title: "Messages Today", 
      value: dashboardStats?.messagesToday ?? 0, 
      icon: MessageSquare, 
      color: "text-purple-600",
      isLoading: loadingStats
    },
    { 
      title: "System Status", 
      value: dashboardStats?.systemStatus ?? "Loading...", 
      icon: Settings, 
      color: "text-emerald-600",
      isLoading: loadingStats
    }
  ];

  // Fetch recent users and listings from API
  const { data: recentUsers, isLoading: loadingUsers } = useQuery<User[]>(
    {
      queryKey: ['adminRecentUsers'],
      queryFn: () => apiService.getRecentUsers(5),
      refetchInterval: 60_000,
    }
  );

  const { data: recentListings, isLoading: loadingListings } = useQuery<any[]>(
    {
      queryKey: ['adminRecentListings'],
      queryFn: () => apiService.getRecentListings(5),
      refetchInterval: 60_000,
    }
  );

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-8">
            <Shield className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold">Admin Dashboard</h1>
              <p className="text-muted-foreground">Manage your campus marketplace</p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {stats.map((stat, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
                      {stat.isLoading ? (
                        <div className="h-8 w-20 bg-slate-200 rounded animate-pulse mt-1" />
                      ) : (
                        <p className="text-2xl font-bold">
                          {typeof stat.value === 'number' 
                            ? new Intl.NumberFormat().format(stat.value)
                            : stat.value
                          }
                        </p>
                      )}
                    </div>
                    <stat.icon className={`w-8 h-8 ${stat.color}`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Users */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Users</CardTitle>
                <CardDescription>New user registrations</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {loadingUsers ? (
                    // simple skeleton rows
                    <div className="space-y-3">
                      {[1,2,3,4,5].map(i => (
                        <div key={i} className="flex items-center justify-between animate-pulse">
                          <div className="h-4 w-40 bg-slate-200 rounded" />
                          <div className="h-4 w-24 bg-slate-200 rounded" />
                        </div>
                      ))}
                    </div>
                  ) : (recentUsers && recentUsers.length > 0 ? (
                    (recentUsers ?? []).map((user: User) => (
                      <div key={user.id} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{user.fullName}</p>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                        </div>
                        <div className="text-right">
                          <Badge variant="secondary">{user.role || 'USER'}</Badge>
                          <p className="text-xs text-muted-foreground mt-1">{formatDistanceToNow(new Date(user.createdAt), { addSuffix: true })}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-muted-foreground">No recent users found</div>
                  ))}
                </div>
                <Button variant="outline" className="w-full mt-4" onClick={() => setLocation('/admin/users')}>
                  View All Users
                </Button>
              </CardContent>
            </Card>

            {/* Recent Listings */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Listings</CardTitle>
                <CardDescription>Latest marketplace activity</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {loadingListings ? (
                    <div className="space-y-3">
                      {[1,2,3,4,5].map(i => (
                        <div key={i} className="flex items-center justify-between animate-pulse">
                          <div className="h-4 w-40 bg-slate-200 rounded" />
                          <div className="h-4 w-24 bg-slate-200 rounded" />
                        </div>
                      ))}
                    </div>
                  ) : (recentListings && recentListings.length > 0 ? (
                    (recentListings ?? []).map((listing: Listing) => (
                      <div key={listing.id} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{listing.title}</p>
                          <p className="text-sm text-muted-foreground">by {listing.seller?.fullName ?? listing.seller?.username ?? 'Unknown'}</p>
                        </div>
                        <div className="text-right">
                          <Badge 
                            variant={listing.status?.toLowerCase() === "active" ? "default" : 
                                    listing.status?.toLowerCase() === "sold" ? "secondary" : "outline"}
                          >
                            {listing.status}
                          </Badge>
                          <p className="text-xs text-muted-foreground mt-1">{formatDistanceToNow(new Date(listing.createdAt), { addSuffix: true })}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-muted-foreground">No recent listings found</div>
                  ))}
                </div>
                <Button variant="outline" className="w-full mt-4" onClick={() => setLocation('/admin/listings')}>
                  View All Listings
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Admin Actions */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Admin Actions</CardTitle>
              <CardDescription>Manage system settings and content</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Button 
                  variant="outline" 
                  className="h-20 flex-col gap-2"
                  onClick={() => setLocation('/admin/reports')}
                >
                  <AlertTriangle className="w-6 h-6" />
                  Reports & Moderation
                </Button>
                <Button variant="outline" className="h-20 flex-col gap-2" onClick={() => setLocation('/admin/users')}>
                  <Users className="w-6 h-6" />
                  Manage Users
                </Button>
                <Button variant="outline" className="h-20 flex-col gap-2" onClick={() => setLocation('/admin/listings')}>
                  <Package className="w-6 h-6" />
                  Moderate Listings
                </Button>
                <Button variant="outline" className="h-20 flex-col gap-2" onClick={() => setLocation('/admin/settings')}>
                  <Settings className="w-6 h-6" />
                  System Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
