import Navigation from "@/components/Navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Calendar, Mail, ArrowLeft } from "lucide-react";
import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import ListingCard from "@/components/ListingCard";
import { apiService, User, Listing } from "@/services/api";

export default function Profile() {
  const [user, setUser] = useState<User | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [, params] = useRoute("/profile/:id");
  const [, setLocation] = useLocation();
  const userId = params?.id;

  useEffect(() => {
    const fetchProfile = async () => {
      if (!userId) return;

      try {
        setIsLoading(true);
        setError(null);

        // Fetch user details
        const userData = await apiService.getUserById(userId);
        setUser(userData);

        // Fetch user's listings (don't fail the whole page if this fails)
        try {
          const listingsData = await apiService.getListingsBySeller(userId, 0, 20);
          const listingsArray = listingsData.content || listingsData;
          setListings(listingsArray);
        } catch (listingsError) {
          console.warn('Failed to fetch listings, but profile still loaded:', listingsError);
          // Set empty listings array but don't fail the whole page
          setListings([]);
        }
      } catch (err) {
        console.error('Failed to fetch profile:', err);
        setError('Failed to load profile');
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [userId]);

  // Helper function to convert image URLs
  const convertImageUrls = (imageUrls: string[] | null): string[] => {
    if (!imageUrls) return [];
    return imageUrls.map(url => {
      if (url.startsWith('http') || url.startsWith('data:')) return url;
      if (url.startsWith('/uploads/')) {
        const filename = url.split('/uploads/')[1];
        return `http://localhost:8080/api/listings/images/${filename}`;
      }
      return url;
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="pt-20 flex justify-center items-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="pt-20 flex justify-center items-center">
          <Card className="w-full max-w-md">
            <CardContent className="pt-6 text-center">
              <p className="text-destructive mb-4">{error || 'User not found'}</p>
              <Button onClick={() => setLocation('/marketplace')}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Marketplace
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const activeListings = listings.filter(l => l.status === 'ACTIVE');
  const soldListings = listings.filter(l => l.status === 'SOLD');

  // Helper function to format date
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Determine user status
  const getUserStatus = () => {
    if (user.deleted) {
      return {
        label: 'DELETED',
        variant: 'destructive' as const,
        date: user.deletedAt ? formatDate(user.deletedAt) : '',
      };
    }
    if (user.suspended) {
      return {
        label: 'SUSPENDED',
        variant: 'destructive' as const,
        date: user.suspendedAt ? formatDate(user.suspendedAt) : '',
      };
    }
    return {
      label: 'ACTIVE',
      variant: 'default' as const,
      date: user.createdAt ? formatDate(user.createdAt) : '',
    };
  };

  const userStatus = getUserStatus();

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="pt-20 pb-12 px-4">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Back Button */}
          <Button variant="ghost" onClick={() => window.history.back()}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>

          {/* Profile Header */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
                <Avatar className="w-24 h-24">
                  <AvatarFallback className="text-3xl bg-primary/10">
                    {user.fullName?.charAt(0) || user.username?.charAt(0) || '?'}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 text-center md:text-left space-y-3">
                  <div>
                    <h1 className="text-2xl font-bold flex items-center justify-center md:justify-start gap-2">
                      {user.fullName || user.username}
                      {user.isVerified && (
                        <ShieldCheck className="w-5 h-5 text-primary" />
                      )}
                    </h1>
                    <p className="text-muted-foreground">@{user.username}</p>
                  </div>

                  {/* User Status Badge */}
                  <div className="flex justify-center md:justify-start">
                    <Badge variant={userStatus.variant} className="text-xs">
                      {userStatus.label}
                      {userStatus.date && ` since ${userStatus.date}`}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap justify-center md:justify-start gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      <span>Member since {new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
                    </div>
                    {user.email && (
                      <div className="flex items-center gap-1">
                        <Mail className="w-4 h-4" />
                        <span>{user.email}</span>
                      </div>
                    )}
                  </div>

                  {user.bio && (
                    <p className="text-sm">{user.bio}</p>
                  )}

                  <div className="flex flex-wrap justify-center md:justify-start gap-2">
                    <Badge variant="secondary">{activeListings.length} Active Listings</Badge>
                    <Badge variant="outline">{soldListings.length} Sold</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* User's Listings */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">
              Listings by {user.fullName || user.username}
            </h2>

            {listings.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">This user has no listings yet.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    id={listing.id}
                    title={listing.title}
                    price={listing.price}
                    category={listing.category}
                    image={convertImageUrls(listing.imageUrls || null)[0]}
                    imageUrls={convertImageUrls(listing.imageUrls || null)}
                    seller={{
                      id: listing.seller?.id,
                      name: listing.seller?.fullName || listing.seller?.username,
                      fullName: listing.seller?.fullName,
                      avatar: listing.seller?.profileImageUrl
                    }}
                    status={listing.status === "ACTIVE" ? "active" : "sold"}
                    createdAt={listing.createdAt}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
