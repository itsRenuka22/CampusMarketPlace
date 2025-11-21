import Navigation from "@/components/Navigation";
import MarketplaceSidebar from "@/components/MarketplaceSidebar";
import ListingCard from "@/components/ListingCard";
import AIAssistant from "@/components/AIAssistant";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { apiService, Listing } from "@/services/api";

export default function Marketplace() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [hideSold, setHideSold] = useState(false);
  const [showFreeOnly, setShowFreeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [minPrice, setMinPrice] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const handlePriceRangeChange = (min: number | null, max: number | null) => {
    setMinPrice(min);
    setMaxPrice(max);
  };

  // Helper function to convert image URLs to full URLs
  const convertImageUrls = (imageUrls: string[] | null): string[] => {
    if (!imageUrls) return [];
    
    return imageUrls.map(url => {
      // If it's already a full URL or data URL, return as is
      if (url.startsWith('http') || url.startsWith('data:')) {
        return url;
      }
      // If it's a file path, convert to full API URL
      if (url.startsWith('/uploads/')) {
        const filename = url.split('/uploads/')[1];
        return `http://localhost:8080/api/listings/images/${filename}`;
      }
      return url;
    });
  };

  // Fetch listings from API or localStorage
  useEffect(() => {
    const fetchListings = async () => {
      try {
        setIsLoading(true);
        const fetchedListings = await apiService.getAllListings();
        console.log('Fetched listings from API:', fetchedListings);
        // API returns {content: [], totalElements: number, ...} so we need to extract content
        const listingsArray = fetchedListings.content || fetchedListings;
        setListings(listingsArray);
      } catch (error) {
        console.error('Failed to fetch listings from API:', error);
        setListings([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchListings();
  }, []);

  const sortedListings = useMemo(() => {
    // Ensure listings is an array before spreading
    const listingsArray = Array.isArray(listings) ? listings : [];
    let filtered = [...listingsArray];

    // Filter by search query
    if (searchQuery.trim()) {
      filtered = filtered.filter(listing => 
        listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        listing.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        listing.seller.fullName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by category
    if (selectedCategory) {
      filtered = filtered.filter(listing => 
        listing.category.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    // Filter out sold items if hideSold is true
    if (hideSold) {
      filtered = filtered.filter(listing => listing.status === "ACTIVE");
    }

    // Filter for free items only if showFreeOnly is true
    if (showFreeOnly) {
      filtered = filtered.filter(listing => listing.price === 0);
    }

    // Filter by price range
    if (minPrice !== null || maxPrice !== null) {
      filtered = filtered.filter(listing => {
        const price = listing.price;
        const meetsMinPrice = minPrice === null || price >= minPrice;
        const meetsMaxPrice = maxPrice === null || price <= maxPrice;
        return meetsMinPrice && meetsMaxPrice;
      });
    }

    // Sort the listings
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'price-low':
          return a.price - b.price;
        case 'price-high':
          return b.price - a.price;
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    return filtered;
  }, [listings, selectedCategory, sortBy, hideSold, showFreeOnly, searchQuery, minPrice, maxPrice]);

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="pt-16 flex">
        <div className="hidden md:block">
          <MarketplaceSidebar 
            onCategorySelect={setSelectedCategory}
            selectedCategory={selectedCategory}
            onSortChange={setSortBy}
            sortBy={sortBy}
            onHideSoldChange={setHideSold}
            hideSold={hideSold}
            onShowFreeOnlyChange={setShowFreeOnly}
            showFreeOnly={showFreeOnly}
            onPriceRangeChange={handlePriceRangeChange}
            minPrice={minPrice}
            maxPrice={maxPrice}
          />
        </div>
        
        <main className="flex-1 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
            <Input
              placeholder="Search for textbooks, electronics, and more..."
              className="pl-10 pr-10 h-12"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && setSearchQuery(e.currentTarget.value)}
              data-testid="input-search"
            />
            {searchQuery && (
              <button
                type="button"
                className="absolute right-3 top-1/2 transform -translate-y-1/2 h-6 w-6 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
                onClick={() => setSearchQuery("")}
                data-testid="button-clear-search"
              >
                <X className="h-4 w-4 text-gray-500 hover:text-gray-700" />
              </button>
            )}
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading listings...</p>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground" data-testid="text-results-count">
                {sortedListings.length} items found
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sortedListings.map((listing) => (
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
                    postedTime={new Date(listing.createdAt).toLocaleDateString()}
                    createdAt={listing.createdAt}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        </main>
      </div>

      <AIAssistant />
    </div>
  );
}
