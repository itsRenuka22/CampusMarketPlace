import React, { useEffect, useState } from "react";
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'wouter';
import Navigation from "@/components/Navigation";
import { apiService, Listing } from "@/services/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

export default function AdminListings() {
  const { isAdmin, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  const loadListings = async () => {
    setLoading(true);
    try {
      const res = await apiService.getAllListingsForAdmin(0, 50);
      // ApiService returns { content, totalElements, totalPages }
      const items = (res && (res as any).content) || [];
      setListings(items as Listing[]);
    } catch (error) {
      console.error('Failed to load listings', error);
      toast({ title: 'Failed to load listings', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const safeLoad = async () => {
      if (!isLoading && isAdmin) {
        try {
          await loadListings();
        } catch (e) {
          console.error('loadListings error', e);
        }
      }
    };

    safeLoad();
    return () => { mounted = false; };
  }, [isAdmin, isLoading]);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <Card>
            <CardHeader>
              <CardTitle>All Listings</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p>Loading listings...</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full table-auto text-sm">
                    <thead>
                      <tr className="text-left">
                        <th className="px-4 py-2">#</th>
                        <th className="px-4 py-2">Title</th>
                        <th className="px-4 py-2">Price</th>
                        <th className="px-4 py-2">Seller</th>
                        <th className="px-4 py-2">Status</th>
                        <th className="px-4 py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listings.map((l, index) => (
                        <tr key={l.id} className="border-t">
                          <td className="px-4 py-2">{index + 1}</td>
                          <td className="px-4 py-2">{l.title}</td>
                          <td className="px-4 py-2">{l.price === 0 ? 'FREE' : `$${l.price.toFixed(2)}`}</td>
                          <td className="px-4 py-2">{l.seller?.fullName || l.seller?.username || 'Unknown'}</td>
                          <td className="px-4 py-2">{l.status}</td>
                          <td className="px-4 py-2">
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(l.id || '')}>Copy ID</Button>
                              <Button size="sm" variant="default" onClick={() => { window.open(`/listing/${l.id}`, '_blank'); }}>Open</Button>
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
