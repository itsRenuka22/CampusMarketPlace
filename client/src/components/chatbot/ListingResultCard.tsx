import React from 'react';
import { useLocation } from 'wouter';
import { ListingSearchResult } from '../../lib/chatbot-api';
import { cn } from '../../lib/utils';

interface ListingResultCardProps {
  listing: ListingSearchResult;
  onClick?: () => void;
  onTrackClick?: (listingId: string) => void;
  className?: string;
}

export function ListingResultCard({
  listing,
  onClick,
  onTrackClick,
  className
}: ListingResultCardProps) {
  const [, setLocation] = useLocation();

  const handleClick = () => {
    // Track click for analytics
    if (onClick) {
      onClick();
    }
    if (onTrackClick) {
      onTrackClick(listing.id);
    }

    // Navigate to listing detail page
    setLocation(`/listing/${listing.id}`);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(price);
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case 'NEW':
        return 'bg-green-100 text-green-800';
      case 'LIKE_NEW':
        return 'bg-blue-100 text-blue-800';
      case 'GOOD':
        return 'bg-yellow-100 text-yellow-800';
      case 'FAIR':
        return 'bg-orange-100 text-orange-800';
      case 'POOR':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div
      onClick={handleClick}
      className={cn(
        'border border-card-border rounded-lg p-3 cursor-pointer',
        'hover:shadow-md transition-shadow duration-200',
        'bg-card hover-elevate',
        className
      )}
    >
      <div className="flex gap-3">
        {/* Image */}
        <div className="w-16 h-16 bg-muted rounded-lg flex-shrink-0 overflow-hidden">
          {listing.imageUrl ? (
            <img
              src={listing.imageUrl}
              alt={listing.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
        </div>
        
        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between">
            <h3 className="font-medium text-card-foreground truncate">
              {listing.title}
            </h3>
            <span className="text-lg font-semibold text-card-foreground ml-2">
              {formatPrice(listing.price)}
            </span>
          </div>
          
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
            {listing.description}
          </p>
          
          <div className="flex items-center gap-2 mt-2">
            <span className={cn(
              'px-2 py-1 text-xs font-medium rounded-full',
              getConditionColor(listing.condition)
            )}>
              {listing.condition.replace('_', ' ')}
            </span>
            
            <span className="text-xs text-muted-foreground">
              {listing.category}
            </span>
          </div>
          
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-muted-foreground">
              by {listing.seller.fullName}
            </span>
            {listing.seller.isVerified && (
              <span className="text-xs text-primary font-medium">
                ✓ Verified
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


