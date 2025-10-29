import React from "react";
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

  // Mock admin data
  const stats = [
    { title: "Total Users", value: "1,234", icon: Users, color: "text-blue-600" },
    { title: "Active Listings", value: "456", icon: Package, color: "text-green-600" },
    { title: "Messages Today", value: "89", icon: MessageSquare, color: "text-purple-600" },
    { title: "System Status", value: "Healthy", icon: Settings, color: "text-emerald-600" }
  ];

  const recentUsers = [
    { id: "1", name: "John Doe", email: "john.doe@sjsu.edu", role: "user", joined: "2 hours ago" },
    { id: "2", name: "Jane Smith", email: "jane.smith@sjsu.edu", role: "user", joined: "5 hours ago" },
    { id: "3", name: "Mike Johnson", email: "mike.johnson@sjsu.edu", role: "user", joined: "1 day ago" }
  ];

  const recentListings = [
    { id: "1", title: "Calculus Textbook", seller: "John Doe", status: "active", created: "1 hour ago" },
    { id: "2", title: "MacBook Pro", seller: "Jane Smith", status: "pending", created: "3 hours ago" },
    { id: "3", title: "Study Desk", seller: "Mike Johnson", status: "sold", created: "1 day ago" }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="pt-24 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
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
                      <p className="text-2xl font-bold">{stat.value}</p>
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
                  {recentUsers.map((user) => (
                    <div key={user.id} className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{user.name}</p>
                        <p className="text-sm text-muted-foreground">{user.email}</p>
                      </div>
                      <div className="text-right">
                        <Badge variant="secondary">{user.role}</Badge>
                        <p className="text-xs text-muted-foreground mt-1">{user.joined}</p>
                      </div>
                    </div>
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
                  {recentListings.map((listing) => (
                    <div key={listing.id} className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{listing.title}</p>
                        <p className="text-sm text-muted-foreground">by {listing.seller}</p>
                      </div>
                      <div className="text-right">
                        <Badge 
                          variant={listing.status === "active" ? "default" : 
                                  listing.status === "sold" ? "secondary" : "outline"}
                        >
                          {listing.status}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">{listing.created}</p>
                      </div>
                    </div>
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
