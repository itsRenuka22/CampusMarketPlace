import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MessageSquare, Flag, Share2, Eye, MapPin, Calendar, ShieldCheck, CheckCircle, Edit, RotateCcw } from "lucide-react";
import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import ListingCard from "@/components/ListingCard";
import ReportForm from "@/components/ReportForm";
import { apiService, Listing } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { convertImageUrls } from "@/lib/utils";

export default function ListingDetail() {
  const [selectedImage, setSelectedImage] = useState(0);
  const [listing, setListing] = useState<Listing | null>(null);
  const [relatedListings, setRelatedListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [, params] = useRoute("/listing/:id");
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const listingId = params?.id;

  // Handle chat with seller
  const handleChatWithSeller = async () => {
    console.log('=== HANDLE CHAT WITH SELLER DEBUG ===');
    console.log('User:', user);
    console.log('Listing:', listing);
    console.log('Listing seller:', listing?.seller);
    
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to message sellers",
        variant: "destructive"
      });
      return;
    }

    if (!listing) {
      toast({
        title: "Error",
        description: "Listing information not available",
        variant: "destructive"
      });
      return;
    }

    if (!listing.seller?.id) {
      toast({
        title: "Error",
        description: "Seller information not available",
        variant: "destructive"
      });
      return;
    }

    // Check if user is trying to message themselves
    if (listing.seller.id === user.id) {
      toast({
        title: "Cannot Message Yourself",
        description: "You cannot message yourself about your own listing",
        variant: "destructive"
      });
      return;
    }

    try {

      // Send message via API (this will handle both persistence and WebSocket delivery)
      await apiService.sendMessage(
        listing.seller.id,
        `Hi! I'm interested in your listing "${listing.title}". Is it still available?`,
        listing.id
      );

      toast({
        title: "Message Sent!",
        description: "Your message has been sent to the seller. Check the Messages tab.",
      });

      // Navigate to messages page
      setLocation('/messages');
    } catch (error) {
      console.error('Failed to send message:', error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive"
      });
    }
  };


  // Fetch listing data
  useEffect(() => {
    const fetchListing = async () => {
      if (!listingId) return;
      
      try {
        setIsLoading(true);
        setError(null);
        
        // Fetch the main listing
        const listingData = await apiService.getListingById(listingId);
        setListing(listingData);
        
        // Record view (this will increment count if user hasn't viewed before)
        try {
          const updatedListing = await apiService.recordListingView(listingId);
          // Update listing with latest view count
          setListing(updatedListing);
        } catch (viewError) {
          // If view recording fails, continue with original listing data
          console.warn('Failed to record view:', viewError);
        }
        
        // Fetch related listings from the same category
        const relatedData = await apiService.getListingsByCategory(listingData.category, 0, 4);
        const relatedListingsArray = relatedData.content || relatedData;
        // Filter out the current listing from related listings
        const filteredRelated = relatedListingsArray.filter((item: Listing) => item.id !== listingId);
        setRelatedListings(filteredRelated);
        
      } catch (err) {
        console.error('Failed to fetch listing:', err);
        setError('Failed to load listing details');
      } finally {
        setIsLoading(false);
      }
    };

    fetchListing();
  }, [listingId]);

  // Get images from the listing
  const images = listing ? convertImageUrls(listing.imageUrls || null) : [];

  // Compute a safe "Member since" label. Prefer seller.createdAt, fall back to listing.createdAt.
  const memberSinceLabel = (() => {
    const raw = listing?.seller?.createdAt || listing?.createdAt;
    if (!raw) return null;
    const d = new Date(raw as string);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  })();

  // Helper function to get time ago
  const getTimeAgo = (createdAt: string | any) => {
    if (!createdAt) return "Recently";
    
    let created: Date;
    
    // Handle different date formats from backend
    if (Array.isArray(createdAt)) {
      // Spring Boot LocalDateTime serialized as array [year, month, day, hour, minute, second]
      // Note: month is 0-indexed in JavaScript Date, but 1-indexed in Java, so we subtract 1
      created = new Date(createdAt[0], createdAt[1] - 1, createdAt[2], createdAt[3] || 0, createdAt[4] || 0, createdAt[5] || 0);
    } else if (typeof createdAt === 'string') {
      // Parse ISO string format: "2025-11-30T17:38:38.774244"
      // Spring Boot LocalDateTime has no timezone, but server typically uses UTC
      // Extract date and time parts manually and treat as UTC
      const match = createdAt.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?/);
      if (match) {
        // Create date using UTC time components (month is 0-indexed in JS)
        const year = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1; // Convert to 0-indexed
        const day = parseInt(match[3], 10);
        const hour = parseInt(match[4], 10);
        const minute = parseInt(match[5], 10);
        const second = parseInt(match[6], 10);
        // Use Date.UTC to create date in UTC, then convert to local Date object
        created = new Date(Date.UTC(year, month, day, hour, minute, second));
      } else {
        // Fallback: try appending 'Z' to treat as UTC, or parse as-is
        const dateStr = createdAt.endsWith('Z') || createdAt.includes('+') || createdAt.includes('-', 10) 
          ? createdAt 
          : createdAt + 'Z';
        created = new Date(dateStr);
      }
    } else if (createdAt && typeof createdAt === 'object' && createdAt.year) {
      // Handle object format {year, month, day, etc}
      created = new Date(createdAt.year, (createdAt.month || 1) - 1, createdAt.day || 1, createdAt.hour || 0, createdAt.minute || 0, createdAt.second || 0);
    } else {
      return "Recently";
    }
    
    // Check if date is valid
    if (isNaN(created.getTime())) {
      console.warn('Invalid date:', createdAt);
      return "Recently";
    }
    
    const now = new Date();
    const diffInMs = now.getTime() - created.getTime();
    
    // If negative (future date), return "Just now" (shouldn't happen but handle gracefully)
    if (diffInMs < 0) {
      console.warn('Future date detected:', createdAt, 'Current:', now, 'Diff:', diffInMs);
      return "Just now";
    }
    
    const diffInSeconds = Math.floor(diffInMs / 1000);
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);
    const diffInWeeks = Math.floor(diffInDays / 7);
    const diffInMonths = Math.floor(diffInDays / 30);
    const diffInYears = Math.floor(diffInDays / 365);
    
    if (diffInSeconds < 60) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    if (diffInWeeks < 4) return `${diffInWeeks} week${diffInWeeks > 1 ? 's' : ''} ago`;
    if (diffInMonths < 12) return `${diffInMonths} month${diffInMonths > 1 ? 's' : ''} ago`;
    return `${diffInYears} year${diffInYears > 1 ? 's' : ''} ago`;
  };

  // Check if current user is the seller
  const isMyListing = listing?.seller?.id === user?.id;

  // Handle mark as sold
  const handleMarkAsSold = async () => {
    if (!listing) return;

    try {
      await apiService.markAsSold(listing.id);
      toast({
        title: "Success!",
        description: "Listing marked as sold",
      });
      
      // Refresh listing data
      const listingData = await apiService.getListingById(listing.id);
      setListing(listingData);
    } catch (error) {
      console.error('Failed to mark listing as sold:', error);
      toast({
        title: "Error",
        description: "Failed to mark listing as sold. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle mark as active
  const handleMarkAsActive = async () => {
    if (!listing) return;

    try {
      await apiService.markAsActive(listing.id);
      toast({
        title: "Success!",
        description: "Listing marked as active",
      });
      
      // Refresh listing data
      const listingData = await apiService.getListingById(listing.id);
      setListing(listingData);
    } catch (error) {
      console.error('Failed to mark listing as active:', error);
      toast({
        title: "Error",
        description: "Failed to mark listing as active. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handle share listing
  const handleShare = async () => {
    if (!listing) return;

    const shareUrl = `${window.location.origin}/listing/${listing.id}`;
    const shareText = `Check out "${listing.title}" - $${listing.price.toFixed(2)} on Campus Marketplace`;
    const shareTitle = listing.title;

    const shareData: ShareData = {
      title: shareTitle,
      text: shareText,
      url: shareUrl
    };

    try {
      // Check if Web Share API is available (mobile devices, some browsers)
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData);
        toast({
          title: "Shared Successfully",
          description: "The listing has been shared.",
        });
        return;
      }
    } catch (shareError: any) {
      // User cancelled or error occurred, fall through to clipboard
      if (shareError.name !== 'AbortError') {
        console.log('Web Share API error:', shareError);
      }
    }

    // Fallback: Copy URL to clipboard
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link Copied!",
        description: "Listing URL has been copied to your clipboard. You can now share it anywhere.",
      });
    } catch (clipboardError) {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = shareUrl;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        toast({
          title: "Link Copied!",
          description: "Listing URL has been copied to your clipboard.",
        });
      } catch (execError) {
        toast({
          title: "Share Failed",
          description: `Please copy this URL manually: ${shareUrl}`,
          variant: "destructive",
        });
      } finally {
        document.body.removeChild(textArea);
      }
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="pt-24 pb-12 px-4">
          <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-center items-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading listing details...</p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Error state
  if (error || !listing) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="pt-24 pb-12 px-4">
          <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-center items-center py-12">
              <div className="text-center">
                <p className="text-destructive text-lg mb-4">{error || 'Listing not found'}</p>
                <Button onClick={() => window.history.back()}>Go Back</Button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            <div className="lg:col-span-3 space-y-4">
              <div className="aspect-[4/3] bg-muted rounded-lg overflow-hidden">
                {images.length === 0 ? (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <div className="w-24 h-24 bg-white rounded-md shadow-sm mb-3" />
                      <div>No image available</div>
                    </div>
                  </div>
                ) : (
                  <img
                    src={images[selectedImage]}
                    alt="Listing"
                    className="w-full h-full object-cover"
                    data-testid="img-main"
                    onError={(e) => {
                      // fallback to a lightweight inline SVG placeholder if image fails to load
                      (e.currentTarget as HTMLImageElement).src = `data:image/svg+xml;utf8,${encodeURIComponent(
                        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><rect fill='%23e5e7eb' width='100%' height='100%'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-family='Arial' font-size='20'>No image</text></svg>"
                      )}`;
                    }}
                  />
                )}
              </div>
              
              <div className="flex gap-2 overflow-x-auto">
                {images.length === 0 ? (
                  <div className="flex-shrink-0 w-24 h-24 rounded-md bg-white border border-dashed flex items-center justify-center text-sm text-muted-foreground">No thumbnails</div>
                ) : (
                  images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(idx)}
                      className={`flex-shrink-0 w-24 h-24 rounded-md overflow-hidden border-2 transition-colors ${
                        selectedImage === idx ? "border-primary" : "border-transparent"
                      }`}
                      data-testid={`button-thumbnail-${idx}`}
                    >
                      <img src={img} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).src = `data:image/svg+xml;utf8,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 150'><rect fill='%23ffffff' width='100%' height='100%'/><rect x='10' y='10' width='180' height='130' fill='%23f3f4f6' stroke='%23e5e7eb' rx='6'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-family='Arial' font-size='12'>No image</text></svg>")}`; }} />
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-4">
                <Badge variant="secondary" data-testid="badge-category">{listing.category}</Badge>
                <h1 className="text-3xl font-bold" data-testid="text-title">
                  {listing.title}
                </h1>
                <p className="text-4xl font-bold text-primary" data-testid="text-price">${listing.price.toFixed(2)}</p>
              </div>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <Avatar>
                      <AvatarFallback>{listing.seller.fullName.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold" data-testid="text-seller-name">{listing.seller.fullName}</p>
                        {listing.seller.isVerified && (
                          <>
                            <ShieldCheck className="w-4 h-4 text-primary" />
                            <span className="text-xs text-primary">SJSU Verified</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{memberSinceLabel ? `Member since ${memberSinceLabel}` : 'Member since —'}</p>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => setLocation(`/profile/${listing.seller.id}`)}
                    data-testid="button-view-profile"
                  >
                    View Profile
                  </Button>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <h2 className="font-semibold text-lg">Description</h2>
                <p className="text-muted-foreground" data-testid="text-description">
                  {listing.description}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Badge>{listing.condition}</Badge>
                  <span className="text-muted-foreground" data-testid="badge-condition">Condition</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  <span data-testid="text-location">{listing.location}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span data-testid="text-posted">Posted {getTimeAgo(listing.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Eye className="w-4 h-4" />
                  <span data-testid="text-views">{listing.viewCount || 0} views</span>
                </div>
              </div>

              <div className="space-y-3">
                {isMyListing ? (
                  <>
                    {listing.status === "ACTIVE" ? (
                      <Button 
                        className="w-full" 
                        size="lg" 
                        onClick={handleMarkAsSold}
                        data-testid="button-mark-sold"
                        variant="outline"
                      >
                        <CheckCircle className="mr-2 w-5 h-5" />
                        Mark as Sold
                      </Button>
                    ) : (
                      <Button 
                        className="w-full" 
                        size="lg" 
                        onClick={handleMarkAsActive}
                        data-testid="button-mark-active"
                        variant="outline"
                      >
                        <RotateCcw className="mr-2 w-5 h-5" />
                        Mark as Active
                      </Button>
                    )}
                    <Button 
                      className="w-full" 
                      size="lg" 
                      onClick={() => setLocation(`/dashboard?edit=${listing.id}`)}
                      data-testid="button-edit-listing"
                      variant="outline"
                    >
                      <Edit className="mr-2 w-5 h-5" />
                      Edit Listing
                    </Button>
                  </>
                ) : (
                  <>
                    <Button 
                      className="w-full" 
                      size="lg" 
                      onClick={handleChatWithSeller}
                      data-testid="button-chat"
                    >
                      <MessageSquare className="mr-2 w-5 h-5" />
                      Chat with Seller
                    </Button>
                    <div className="grid grid-cols-2 gap-3">
                      <ReportForm 
                        listingId={listing.id} 
                        listingTitle={listing.title}
                        trigger={
                          <Button variant="outline" data-testid="button-report">
                            <Flag className="mr-2 w-4 h-4" />
                            Report
                          </Button>
                        }
                      />
                      <Button 
                        variant="outline" 
                        data-testid="button-share"
                        onClick={handleShare}
                      >
                        <Share2 className="mr-2 w-4 h-4" />
                        Share
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="mt-16">
            <h2 className="text-2xl font-semibold mb-6" data-testid="text-related-heading">Similar Listings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedListings.map((listing) => (
                <ListingCard 
                  key={listing.id} 
                  id={listing.id}
                  title={listing.title}
                  price={listing.price}
                  category={listing.category}
                  image={convertImageUrls(listing.imageUrls || null)[0]}
                  imageUrls={convertImageUrls(listing.imageUrls || null)}
                  seller={{
                    name: listing.seller.fullName,
                    fullName: listing.seller.fullName,
                    avatar: listing.seller.profileImageUrl
                  }}
                  status={listing.status === "ACTIVE" ? "active" : "sold"}
                  postedTime={getTimeAgo(listing.createdAt)}
                  createdAt={listing.createdAt}
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
