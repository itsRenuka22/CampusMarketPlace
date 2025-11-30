import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MessageCircle, Share2 } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { apiService } from "@/services/api";
import { toast } from "@/hooks/use-toast";

interface ListingCardProps {
  id: string;
  title: string;
  price: number;
  category: string;
  image?: string;
  imageUrls?: string[];
  seller: {
    id?: string;
    name?: string;
    fullName?: string;
    avatar?: string;
  };
  status: "active" | "sold" | "ACTIVE" | "SOLD";
  postedTime?: string;
  createdAt?: string;
}

export default function ListingCard({ id, title, price, category, image, imageUrls, seller, status, postedTime, createdAt }: ListingCardProps) {
  const { user } = useAuth();
  const [isSharing, setIsSharing] = useState(false);
  
  // Determine the image to display
  const displayImage = image || (imageUrls && imageUrls[0]);
  
  // Determine seller name
  const sellerName = seller.name || seller.fullName || "Unknown";
  
  // Determine status
  const isActive = status === "active" || status === "ACTIVE";
  
  // Check if current user is the seller
  const isMyListing = seller.id === user?.id || seller.name === user?.fullName;
  
  // Handle message seller
  const handleMessageSeller = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to message sellers",
        variant: "destructive"
      });
      return;
    }
    
    if (isMyListing) {
      toast({
        title: "Cannot Message Yourself",
        description: "You cannot message yourself about your own listing",
        variant: "destructive"
      });
      return;
    }

    // Validate seller ID exists
    if (!seller.id) {
      toast({
        title: "Error",
        description: "Unable to send message - seller information is missing",
        variant: "destructive"
      });
      return;
    }

    try {
      // Start a conversation with the seller
      await apiService.sendMessage(
        seller.id,
        `Hi! I'm interested in your listing "${title}". Is it still available?`,
        id
      );

      toast({
        title: "Message Sent",
        description: "Your message has been sent to the seller. Check the Messages tab.",
      });
    } catch (error) {
      console.error('Failed to send message:', error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Robust share functionality
  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    setIsSharing(true);

    const shareData = {
      title: title,
      text: `Check out this ${category.toLowerCase()}: ${title} - $${price === 0 ? "FREE" : price.toFixed(2)}`,
      url: `${window.location.origin}/listing/${id}`
    };

    console.log('Attempting to share from card:', shareData);

    try {
      // Check if Web Share API is available and can share the data
      if (navigator.share && typeof navigator.canShare === 'function' && navigator.canShare(shareData)) {
        console.log('Using Web Share API from card');
        await navigator.share(shareData);
        toast({
          title: "Shared Successfully",
          description: "The listing has been shared.",
        });
        return;
      }
    } catch (shareError) {
      console.log('Web Share API failed from card:', shareError);
      // Continue to clipboard fallback
    }

    // Fallback: Copy to clipboard
    try {
      console.log('Using clipboard fallback from card');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        toast({
          title: "Link Copied",
          description: "The listing link has been copied to your clipboard.",
        });
      } else {
        // Final fallback: Create a temporary textarea for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = shareData.url;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
          document.execCommand('copy');
          toast({
            title: "Link Copied",
            description: "The listing link has been copied to your clipboard.",
          });
        } catch (execError) {
          console.error('execCommand failed:', execError);
          throw new Error('Copy failed');
        } finally {
          document.body.removeChild(textArea);
        }
      }
    } catch (clipboardError) {
      console.error('Clipboard error from card:', clipboardError);
      toast({
        title: "Share Failed",
        description: "Unable to share or copy the link. Please try again or copy manually: " + shareData.url,
        variant: "destructive",
      });
    } finally {
      setIsSharing(false);
    }
  };
  
  // Calculate time ago
  const getTimeAgo = () => {
    if (postedTime) return postedTime;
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
      return "Recently";
    }
    
    const now = new Date();
    const diffInMs = now.getTime() - created.getTime();
    
    // If negative (future date), return "Just now" (shouldn't happen but handle gracefully)
    if (diffInMs < 0) {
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


  return (
    <Link href={`/listing/${id}`}>
      <Card className="hover-elevate transition-all duration-200 cursor-pointer overflow-hidden" data-testid={`card-listing-${id}`}>
        <div className="aspect-[4/3] bg-muted relative overflow-hidden">
          {displayImage ? (
            <img 
              src={displayImage} 
              alt={title} 
              className="w-full h-full object-cover"
              onError={(e) => {
                // Fallback to placeholder if image fails to load
                e.currentTarget.style.display = 'none';
                e.currentTarget.nextElementSibling?.classList.remove('hidden');
              }}
            />
          ) : null}
          <div className={`w-full h-full flex items-center justify-center text-muted-foreground ${displayImage ? 'hidden' : ''}`}>
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-2 bg-muted-foreground/20 rounded-lg flex items-center justify-center">
                <span className="text-2xl">📦</span>
              </div>
              <p className="text-sm">No Image</p>
            </div>
          </div>
          <Badge 
            variant={isActive ? "default" : "secondary"} 
            className="absolute top-2 right-2"
            data-testid={`badge-status-${id}`}
          >
            {isActive ? "ACTIVE" : "SOLD"}
          </Badge>
        </div>
        
        <CardContent className="p-4 space-y-3">
          <h3 className="font-semibold line-clamp-2 min-h-[3rem]" data-testid={`text-title-${id}`}>
            {title}
          </h3>
          <p className="text-2xl font-bold text-primary" data-testid={`text-price-${id}`}>
            {price === 0 ? "FREE" : `$${price.toFixed(2)}`}
          </p>
          <Badge variant="secondary" className="rounded-full" data-testid={`badge-category-${id}`}>
            {category}
          </Badge>
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <Avatar className="w-6 h-6">
                <AvatarImage src={seller.avatar} />
                <AvatarFallback>{sellerName[0]}</AvatarFallback>
              </Avatar>
              <span className="text-sm text-muted-foreground">{sellerName}</span>
            </div>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={handleShare}
                className="h-8 px-2"
                data-testid={`button-share-${id}`}
                title="Share listing"
                disabled={isSharing}
              >
                <Share2 className="w-4 h-4" />
              </Button>
              {!isMyListing && user && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleMessageSeller}
                  className="h-8 px-3"
                  data-testid={`button-message-${id}`}
                >
                  <MessageCircle className="w-4 h-4 mr-1" />
                  Message
                </Button>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground" data-testid={`text-time-${id}`}>{getTimeAgo()}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
