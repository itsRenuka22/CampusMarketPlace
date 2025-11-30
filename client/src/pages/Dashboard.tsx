import Navigation from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Upload, X, Edit, CheckCircle, RotateCcw } from "lucide-react";
import { useState, useEffect } from "react";
import ListingCard from "@/components/ListingCard";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import { apiService, Listing } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import DashboardStats from '@/components/DashboardStats';
import { Switch } from "@/components/ui/switch";
import { convertImageUrls } from "@/lib/utils";

export default function Dashboard() {
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState("good");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState("my-listings");

  const { user } = useAuth();

  const [myListings, setMyListings] = useState<any[]>([]);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [showSold, setShowSold] = useState(true);

  // Debug user data
  console.log('Dashboard - Current user:', user);
  console.log('Dashboard - localStorage currentUser:', localStorage.getItem('currentUser'));
  console.log('Dashboard - isAuthenticated:', !!user);



  // Load user's listings from API or localStorage
  useEffect(() => {
    const loadUserListings = async () => {
      try {
        console.log('Loading listings for user:', user);

        if (!user?.id) {
          console.log('No user ID available, cannot fetch listings');
          setMyListings([]);
          return;
        }

        // Use the proper API endpoint for user listings
        const userListingsResponse = await apiService.getListingsBySeller(user.id);
        const userListings = userListingsResponse.content || userListingsResponse;

        console.log('User listings from API:', userListings);

            // Convert to the format expected by the component
            const formattedListings = userListings
              .filter((listing: any) => listing.status !== "DELETED") // Filter out deleted listings
              .map((listing: any) => {
                const convertedImageUrls = convertImageUrls(listing.imageUrls);
                return {
                  id: listing.id,
                  title: listing.title,
                  description: listing.description,
                  price: listing.price,
                  category: listing.category,
                  condition: listing.condition,
                  location: listing.location,
                  image: convertedImageUrls[0] || listing.image,
                  imageUrls: convertedImageUrls,
                  seller: {
                    name: "You" // Since these are user's own listings
                  },
                  status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                  postedTime: getTimeAgo(listing.createdAt),
                  createdAt: listing.createdAt,
                  updatedAt: listing.updatedAt
                };
              });

        console.log('Formatted user listings:', formattedListings);
        setMyListings(formattedListings);

        // Check for edit parameter after listings are loaded
        const params = new URLSearchParams(window.location.search);
        const editId = params.get('edit');
        if (editId && formattedListings.length > 0) {
          const listingToEdit = formattedListings.find((l: any) => l.id === editId);
          if (listingToEdit) {
            // Set edit mode
            setEditingListingId(listingToEdit.id);
            setTitle(listingToEdit.title);
            setPrice(listingToEdit.price.toString());
            setCategory(listingToEdit.category);
            setCondition(listingToEdit.condition);
            setDescription(listingToEdit.description);
            setLocation(listingToEdit.location);
            if (listingToEdit.imageUrls && listingToEdit.imageUrls.length > 0) {
              setImagePreviews(listingToEdit.imageUrls);
              setUploadedImages([]);
            } else {
              setImagePreviews([]);
              setUploadedImages([]);
            }
            setActiveTab("create");
            // Clean the URL
            window.history.replaceState({}, '', '/dashboard');
          }
        }
      } catch (error) {
        console.error('Failed to fetch user listings from API:', error);
        setMyListings([]);
      }
    };

    loadUserListings();
  }, [user]); // Depend on user to reload listings when user changes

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

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = "Title is required";
    } else if (title.length < 10) {
      newErrors.title = "Title must be at least 10 characters";
    }

    if (!price.trim()) {
      newErrors.price = "Price is required";
    } else if (isNaN(Number(price)) || Number(price) < 0) {
      newErrors.price = "Please enter a valid price";
    }

    if (!category) {
      newErrors.category = "Category is required";
    }

    if (!description.trim()) {
      newErrors.description = "Description is required";
    } else if (description.length < 50) {
      newErrors.description = "Description must be at least 50 characters";
    }

    if (!location) {
      newErrors.location = "Location is required";
    }

    // Only require images for new listings, not when editing
    if (!editingListingId && uploadedImages.length === 0 && imagePreviews.length === 0) {
      newErrors.images = "At least one photo is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const newFiles: File[] = [];
      const newPreviews: string[] = [];

      Array.from(files).forEach((file) => {
        if (file.size > 5 * 1024 * 1024) {
          toast({
            title: "File too large",
            description: `${file.name} is larger than 5MB`,
            variant: "destructive",
          });
          return;
        }
        newFiles.push(file);
        newPreviews.push(URL.createObjectURL(file));
      });

      setUploadedImages([...uploadedImages, ...newFiles].slice(0, 5));
      setImagePreviews([...imagePreviews, ...newPreviews].slice(0, 5));
    }
  };

  const handleSubmit = async (isDraft = false) => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before submitting",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const listingData = {
        title: title.trim(),
        description: description.trim(),
        price: parseFloat(price),
        category: category,
        condition: condition,
        location: location,
        status: isDraft ? "DRAFT" : "ACTIVE",
        sellerId: user?.id, // Pass the current user's ID
        imageUrls: [] // Will be handled by the file upload endpoint
      };

      // Try to create listing via API with file upload, fallback to localStorage if API fails
      let listingCreated = false;
      try {
        if (uploadedImages.length > 0) {
          // Use the new file upload endpoint
          await apiService.createListingWithImages(
            title.trim(),
            description.trim(),
            parseFloat(price),
            category,
            condition,
            location,
            uploadedImages
          );
        } else {
          // Fallback to regular API call if no images
          await apiService.createListing(listingData);
        }
        listingCreated = true;
        toast({
          title: "Success!",
          description: isDraft ? "Listing saved as draft" : "Listing published successfully",
        });
      } catch (apiError: any) {
        // Check if the error is due to suspension or deletion
        if (apiError.message && (apiError.message.includes('suspended') || apiError.message.includes('deleted'))) {
          toast({
            title: "Cannot Create Listing",
            description: apiError.message,
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }

        // If API fails, add to localStorage for demonstration
        console.warn("API failed, adding to localStorage:", apiError);

        // Add to localStorage for persistence across page reloads
        const newListing = {
          id: `listing-${Date.now()}`,
          ...listingData,
          seller: user || {
            id: "current-user",
            username: "currentuser",
            email: "user@example.com",
            fullName: "Current User",
            studentId: "12345",
            isVerified: true,
            createdAt: new Date().toISOString(),
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        // Store in localStorage
        const existingListings = JSON.parse(localStorage.getItem('sharedListings') || '[]');
        existingListings.unshift(newListing);
        localStorage.setItem('sharedListings', JSON.stringify(existingListings));

        toast({
          title: "Success!",
          description: isDraft ? "Listing saved as draft (offline mode)" : "Listing published successfully (offline mode)",
        });
      }

      // Reset form
      handleCancelEdit();

             // Refresh the listings to show the new one
             const loadUserListings = async () => {
               try {
                 // Try to fetch from API first
                 const allListingsResponse = await apiService.getAllListings();
                 const allListings = allListingsResponse.content || allListingsResponse;

                 // Filter listings to show only current user's listings
                 const userListings = allListings.filter((listing: any) => {
                   return listing.seller?.id === user?.id ||
                          listing.seller?.email === user?.email ||
                          listing.seller?.fullName === user?.fullName;
                 });

                 const formattedListings = userListings.map((listing: any) => ({
                   id: listing.id,
                   title: listing.title,
                   price: listing.price,
                   category: listing.category,
                   image: convertImageUrls(listing.imageUrls)[0] || listing.image,
                   imageUrls: convertImageUrls(listing.imageUrls),
                   seller: {
                     name: "You" // Since these are user's own listings
                   },
                   status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                   postedTime: getTimeAgo(listing.createdAt),
                   createdAt: listing.createdAt
                 }));

                 setMyListings(formattedListings);
               } catch (error) {
                 // If API fails, load from localStorage
                 console.warn('API failed, loading from localStorage:', error);

                 const storedListings = JSON.parse(localStorage.getItem('sharedListings') || '[]');
                 const allListings = [...storedListings];

                 // Filter to show only current user's listings
                 const userListings = allListings.filter((listing: any) => {
                   return listing.seller?.id === user?.id ||
                          listing.seller?.email === user?.email ||
                          listing.seller?.fullName === user?.fullName;
                 });

                 const formattedListings = userListings.map((listing: any) => ({
                   id: listing.id,
                   title: listing.title,
                   price: listing.price,
                   category: listing.category,
                   image: convertImageUrls(listing.imageUrls)[0] || listing.image,
                   imageUrls: convertImageUrls(listing.imageUrls),
                   seller: {
                     name: "You" // Since these are user's own listings
                   },
                   status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                   postedTime: getTimeAgo(listing.createdAt),
                   createdAt: listing.createdAt
                 }));

                 setMyListings(formattedListings);
               }
             };

             await loadUserListings();

      // Switch back to My Listings tab to show the new listing
      setActiveTab("my-listings");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save listing. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    try {
      await apiService.deleteListing(listingId);
      toast({
        title: "Success!",
        description: "Listing deleted successfully",
      });

      // Refresh the listings to show the updated list
      const loadUserListings = async () => {
        try {
          if (!user?.id) {
            setMyListings([]);
            return;
          }

          const userListingsResponse = await apiService.getListingsBySeller(user.id);
          const userListings = userListingsResponse.content || userListingsResponse;

          const formattedListings = userListings
            .filter((listing: any) => listing.status !== "DELETED") // Filter out deleted listings
            .map((listing: any) => {
              const convertedImageUrls = convertImageUrls(listing.imageUrls);
              return {
                id: listing.id,
                title: listing.title,
                description: listing.description,
                price: listing.price,
                category: listing.category,
                condition: listing.condition,
                location: listing.location,
                image: convertedImageUrls[0] || listing.image,
                imageUrls: convertedImageUrls,
                seller: {
                  name: "You"
                },
                status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                postedTime: getTimeAgo(listing.createdAt),
                createdAt: listing.createdAt,
                updatedAt: listing.updatedAt
              };
            });

          setMyListings(formattedListings);
        } catch (error) {
          console.error('Failed to fetch user listings after delete:', error);
        }
      };

      loadUserListings();
    } catch (error) {
      console.error('Failed to delete listing:', error);
      toast({
        title: "Error",
        description: "Failed to delete listing. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleEditListing = (listing: any) => {
    setEditingListingId(listing.id);
    setTitle(listing.title);
    setPrice(listing.price.toString());
    setCategory(listing.category);
    setCondition(listing.condition);
    setDescription(listing.description);
    setLocation(listing.location);
    // Set existing images as previews
    if (listing.imageUrls && listing.imageUrls.length > 0) {
      setImagePreviews(listing.imageUrls);
      setUploadedImages([]); // Clear uploaded files since we're using existing images
    } else {
      setImagePreviews([]);
      setUploadedImages([]);
    }
    setActiveTab("create");
  };

  const handleCancelEdit = () => {
    setEditingListingId(null);
    setTitle("");
    setPrice("");
    setCategory("");
    setCondition("good");
    setDescription("");
    setLocation("");
    setUploadedImages([]);
    setImagePreviews([]);
    setErrors({});
  };

  const handleUpdateListing = async () => {
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before submitting",
        variant: "destructive",
      });
      return;
    }

    if (!editingListingId) return;

    setIsSubmitting(true);

    try {
      const listingData = {
        title: title.trim(),
        description: description.trim(),
        price: parseFloat(price),
        category: category,
        condition: condition,
        location: location,
      };

      await apiService.updateListing(editingListingId, listingData);

      toast({
        title: "Success!",
        description: "Listing updated successfully",
      });

      // Reset form
      handleCancelEdit();

      // Refresh listings
      const loadUserListings = async () => {
        try {
          if (!user?.id) {
            setMyListings([]);
            return;
          }

          const userListingsResponse = await apiService.getListingsBySeller(user.id);
          const userListings = userListingsResponse.content || userListingsResponse;

          const formattedListings = userListings
            .filter((listing: any) => listing.status !== "DELETED")
            .map((listing: any) => {
              const convertedImageUrls = convertImageUrls(listing.imageUrls);
              return {
                id: listing.id,
                title: listing.title,
                description: listing.description,
                price: listing.price,
                category: listing.category,
                condition: listing.condition,
                location: listing.location,
                image: convertedImageUrls[0] || listing.image,
                imageUrls: convertedImageUrls,
                seller: {
                  name: "You"
                },
                status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                postedTime: getTimeAgo(listing.createdAt),
                createdAt: listing.createdAt,
                updatedAt: listing.updatedAt
              };
            });

          setMyListings(formattedListings);
        } catch (error) {
          console.error('Failed to fetch user listings after update:', error);
        }
      };

      await loadUserListings();
      setActiveTab("my-listings");
    } catch (error) {
      console.error('Failed to update listing:', error);
      toast({
        title: "Error",
        description: "Failed to update listing. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsSold = async (listingId: string) => {
    try {
      await apiService.markAsSold(listingId);
      toast({
        title: "Success!",
        description: "Listing marked as sold",
      });

      // Refresh listings
      const loadUserListings = async () => {
        try {
          if (!user?.id) {
            setMyListings([]);
            return;
          }

          const userListingsResponse = await apiService.getListingsBySeller(user.id);
          const userListings = userListingsResponse.content || userListingsResponse;

          const formattedListings = userListings
            .filter((listing: any) => listing.status !== "DELETED")
            .map((listing: any) => {
              const convertedImageUrls = convertImageUrls(listing.imageUrls);
              return {
                id: listing.id,
                title: listing.title,
                description: listing.description,
                price: listing.price,
                category: listing.category,
                condition: listing.condition,
                location: listing.location,
                image: convertedImageUrls[0] || listing.image,
                imageUrls: convertedImageUrls,
                seller: {
                  name: "You"
                },
                status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                postedTime: getTimeAgo(listing.createdAt),
                createdAt: listing.createdAt,
                updatedAt: listing.updatedAt
              };
            });

          setMyListings(formattedListings);
        } catch (error) {
          console.error('Failed to fetch user listings after mark as sold:', error);
        }
      };

      loadUserListings();
    } catch (error) {
      console.error('Failed to mark listing as sold:', error);
      toast({
        title: "Error",
        description: "Failed to mark listing as sold. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleMarkAsActive = async (listingId: string) => {
    try {
      await apiService.markAsActive(listingId);
      toast({
        title: "Success!",
        description: "Listing marked as active",
      });

      // Refresh listings
      const loadUserListings = async () => {
        try {
          if (!user?.id) {
            setMyListings([]);
            return;
          }

          const userListingsResponse = await apiService.getListingsBySeller(user.id);
          const userListings = userListingsResponse.content || userListingsResponse;

          const formattedListings = userListings
            .filter((listing: any) => listing.status !== "DELETED")
            .map((listing: any) => {
              const convertedImageUrls = convertImageUrls(listing.imageUrls);
              return {
                id: listing.id,
                title: listing.title,
                description: listing.description,
                price: listing.price,
                category: listing.category,
                condition: listing.condition,
                location: listing.location,
                image: convertedImageUrls[0] || listing.image,
                imageUrls: convertedImageUrls,
                seller: {
                  name: "You"
                },
                status: (listing.status === "ACTIVE" ? "active" : "sold") as "active" | "sold",
                postedTime: getTimeAgo(listing.createdAt),
                createdAt: listing.createdAt,
                updatedAt: listing.updatedAt
              };
            });

          setMyListings(formattedListings);
        } catch (error) {
          console.error('Failed to fetch user listings after mark as active:', error);
        }
      };

      loadUserListings();
    } catch (error) {
      console.error('Failed to mark listing as active:', error);
      toast({
        title: "Error",
        description: "Failed to mark listing as active. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Filter listings based on showSold
  const filteredListings = showSold
    ? myListings
    : myListings.filter(listing => listing.status === "active");

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold mb-8" data-testid="text-dashboard-title">Seller Dashboard</h1>
    {/* Admin / site-wide metrics (only visible to admins) */}
    { /* DashboardStats now guards by isAdmin internally, so rendering unconditionally is safe, but
      keep this explicit check to avoid rendering null fragments unnecessarily. */ }
    {user && user.email === 'admin@sjsu.edu' || user && user.username === 'admin' ? <DashboardStats /> : null}

                 {(user?.suspended || user?.deleted) && (
                   <div className="mb-4 p-4 bg-destructive/10 rounded-lg border border-destructive/20">
                     <p className="text-sm font-medium text-destructive">
                       {user?.suspended
                         ? "Your account has been suspended. You cannot create new listings until your account is unsuspended."
                         : "Your account has been deleted. You cannot create new listings."}
                     </p>
                   </div>
                 )}

                 <Tabs value={activeTab} onValueChange={(val) => {
                   // Prevent switching to create tab if suspended
                   if (val === 'create' && (user?.suspended || user?.deleted)) {
                     return;
                   }
                   setActiveTab(val);
                 }}>
                      <TabsList className="mb-6">
                        <TabsTrigger value="my-listings" data-testid="tab-my-listings">My Listings</TabsTrigger>
                        {!(user?.suspended || user?.deleted) && (
                          <TabsTrigger
                            value="create"
                            data-testid="tab-create"
                          >
                            Create Listing
                          </TabsTrigger>
                        )}
                      </TabsList>

            <TabsContent value="my-listings" className="space-y-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-muted-foreground" data-testid="text-my-listings-count">
                          {filteredListings.length} listing{filteredListings.length !== 1 ? 's' : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          User ID: {user?.id || 'Not logged in'}
                        </p>
                      </div>
                <div className="flex gap-2 items-center">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="show-sold-dashboard">Show sold items</Label>
                    <Switch
                      id="show-sold-dashboard"
                      checked={showSold}
                      onCheckedChange={setShowSold}
                    />
                  </div>
                  {!(user?.suspended || user?.deleted) && (
                    <Button
                      data-testid="button-create-new"
                      onClick={() => {
                        handleCancelEdit();
                        setActiveTab("create");
                      }}
                    >
                      Create New Listing
                    </Button>
                  )}
                </div>
              </div>

              {filteredListings.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-muted-foreground mb-4">
                    <p className="text-lg font-medium">No listings yet</p>
                    <p className="text-sm">You haven't created any listings. Start by creating your first listing!</p>
                  </div>
                  {!(user?.suspended || user?.deleted) && (
                    <Button
                      onClick={() => {
                        handleCancelEdit();
                        setActiveTab("create");
                      }}
                      className="mt-4"
                    >
                      Create Your First Listing
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredListings.map((listing) => (
                    <Card key={listing.id} className="group relative">
                      <CardContent className="p-0">
                        <div className="relative">
                          {listing.image ? (
                            <img
                              src={listing.image}
                              alt={listing.title}
                              className="w-full h-48 object-cover rounded-t-lg"
                            />
                          ) : (
                            <div className="w-full h-48 bg-muted flex items-center justify-center rounded-t-lg">
                              <span className="text-muted-foreground">No Image</span>
                            </div>
                          )}
                          <div className="absolute top-2 right-2">
                            <Badge variant={listing.status === "active" ? "default" : "secondary"}>
                              {listing.status === "active" ? "Active" : "Sold"}
                            </Badge>
                          </div>
                          <div className="absolute top-2 left-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setDeleteConfirmId(listing.id)}
                              className="p-1 bg-destructive text-destructive-foreground rounded-full"
                              title="Delete listing"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="p-4">
                          <h3 className="font-semibold text-lg mb-2 line-clamp-2">{listing.title}</h3>
                          <p className="text-2xl font-bold text-primary mb-2">
                            ${listing.price.toFixed(2)}
                          </p>
                          <div className="flex items-center justify-between text-sm text-muted-foreground mb-3">
                            <span>{listing.category}</span>
                            <span>{listing.postedTime}</span>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => handleEditListing(listing)}
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              Edit
                            </Button>
                            {listing.status === "active" ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => handleMarkAsSold(listing.id)}
                              >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Mark as Sold
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => handleMarkAsActive(listing.id)}
                              >
                                <RotateCcw className="h-4 w-4 mr-2" />
                                Mark as Active
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="create">
              <Card>
                <CardContent className="p-6 max-w-3xl 2xl:max-w-4xl 3xl:max-w-5xl mx-auto space-y-6">
                  {(user?.suspended || user?.deleted) && !editingListingId && (
                    <div className="mb-4 p-4 bg-destructive/10 rounded-lg border border-destructive/20">
                      <p className="text-sm font-medium text-destructive">
                        {user?.suspended
                          ? "Your account has been suspended. You cannot create new listings until your account is restored."
                          : "Your account has been deleted. You cannot create new listings."}
                      </p>
                    </div>
                  )}
                  {editingListingId && (
                    <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                        Editing listing: {title || "Untitled"}
                      </p>
                    </div>
                  )}
                  <div className="space-y-4">
                    <Label data-testid="label-photos">Photos (Max 5)</Label>
                    <div
                      className={`border-2 border-dashed rounded-lg p-8 text-center hover-elevate transition-colors cursor-pointer ${
                        errors.images ? 'border-red-500' : 'border-border'
                      }`}
                      onClick={() => document.getElementById('file-upload')?.click()}
                    >
                      <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground mb-2">
                        Drag photos here or click to upload
                      </p>
                      <p className="text-xs text-muted-foreground">Max 5 photos, 5MB each</p>
                      <Input
                        id="file-upload"
                        type="file"
                        className="hidden"
                        accept="image/*"
                        multiple
                        onChange={handleImageUpload}
                        data-testid="input-file-upload"
                      />
                    </div>
                    {errors.images && (
                      <p className="text-sm text-red-500">{errors.images}</p>
                    )}

                    {imagePreviews.length > 0 && (
                      <div className="grid grid-cols-5 gap-2">
                        {imagePreviews.map((img, idx) => (
                          <div key={idx} className="relative aspect-square rounded-md overflow-hidden">
                            <img src={img} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                              className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full"
                              onClick={() => {
                                setUploadedImages(uploadedImages.filter((_, i) => i !== idx));
                                setImagePreviews(imagePreviews.filter((_, i) => i !== idx));
                              }}
                              data-testid={`button-remove-image-${idx}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                            {idx === 0 && (
                              <Badge className="absolute bottom-1 left-1 text-xs">Cover</Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="title" data-testid="label-title">Title</Label>
                    <Input
                      id="title"
                      placeholder="E.g., Physics Textbook - 5th Edition (Like New)"
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className={errors.title ? 'border-red-500' : ''}
                      data-testid="input-title"
                    />
                    <div className="flex justify-between">
                      {errors.title && (
                        <p className="text-sm text-red-500">{errors.title}</p>
                      )}
                      <p className="text-xs text-muted-foreground text-right">
                        {title.length}/100 characters
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label data-testid="label-category">Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger
                        data-testid="select-category"
                        className={errors.category ? 'border-red-500' : ''}
                      >
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="textbooks">📚 Textbooks</SelectItem>
                        <SelectItem value="electronics">💻 Electronics</SelectItem>
                        <SelectItem value="furniture">🪑 Furniture</SelectItem>
                        <SelectItem value="clothing">👕 Clothing</SelectItem>
                        <SelectItem value="entertainment">🎮 Entertainment</SelectItem>
                        <SelectItem value="sports">🏃 Sports & Outdoors</SelectItem>
                        <SelectItem value="other">📦 Other</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.category && (
                      <p className="text-sm text-red-500">{errors.category}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="price" data-testid="label-price">Price</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-3 text-muted-foreground">$</span>
                      <Input
                        id="price"
                        type="number"
                        placeholder="0.00"
                        className={`pl-7 ${errors.price ? 'border-red-500' : ''}`}
                        step="0.01"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        data-testid="input-price"
                      />
                    </div>
                    {errors.price && (
                      <p className="text-sm text-red-500">{errors.price}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label data-testid="label-condition">Condition</Label>
                    <RadioGroup value={condition} onValueChange={setCondition}>
                      <div className="space-y-3">
                        <div className="flex items-start space-x-2">
                          <RadioGroupItem value="new" id="new" data-testid="radio-new" />
                          <div className="flex-1">
                            <Label htmlFor="new" className="font-medium">New</Label>
                            <p className="text-xs text-muted-foreground">Never used, with tags</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-2">
                          <RadioGroupItem value="like-new" id="like-new" data-testid="radio-like-new" />
                          <div className="flex-1">
                            <Label htmlFor="like-new" className="font-medium">Like New</Label>
                            <p className="text-xs text-muted-foreground">Used once or twice</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-2">
                          <RadioGroupItem value="good" id="good" data-testid="radio-good" />
                          <div className="flex-1">
                            <Label htmlFor="good" className="font-medium">Good</Label>
                            <p className="text-xs text-muted-foreground">Used but well maintained</p>
                          </div>
                        </div>
                        <div className="flex items-start space-x-2">
                          <RadioGroupItem value="fair" id="fair" data-testid="radio-fair" />
                          <div className="flex-1">
                            <Label htmlFor="fair" className="font-medium">Fair</Label>
                            <p className="text-xs text-muted-foreground">Shows wear, fully functional</p>
                          </div>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description" data-testid="label-description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Describe your item in detail..."
                      rows={6}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className={errors.description ? 'border-red-500' : ''}
                      data-testid="textarea-description"
                    />
                    <div className="flex justify-between">
                      {errors.description && (
                        <p className="text-sm text-red-500">{errors.description}</p>
                      )}
                      <p className="text-xs text-muted-foreground">Minimum 50 characters</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label data-testid="label-location">Location</Label>
                    <Select value={location} onValueChange={setLocation}>
                      <SelectTrigger
                        data-testid="select-location"
                        className={errors.location ? 'border-red-500' : ''}
                      >
                        <SelectValue placeholder="Select pickup location" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="student-union">Student Union</SelectItem>
                        <SelectItem value="library">King Library</SelectItem>
                        <SelectItem value="engineering">Engineering Building</SelectItem>
                        <SelectItem value="business">Business Building</SelectItem>
                        <SelectItem value="campus">On Campus (Other)</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.location && (
                      <p className="text-sm text-red-500">{errors.location}</p>
                    )}
                  </div>

                  <div className="flex gap-4">
                    {editingListingId ? (
                      <>
                        <Button
                          className="flex-1"
                          size="lg"
                          onClick={handleUpdateListing}
                          disabled={isSubmitting}
                          data-testid="button-update"
                        >
                          {isSubmitting ? "Updating..." : "Update Listing"}
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1"
                          size="lg"
                          onClick={handleCancelEdit}
                          disabled={isSubmitting}
                          data-testid="button-cancel-edit"
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          className="flex-1"
                          size="lg"
                          onClick={() => handleSubmit(false)}
                          disabled={isSubmitting || user?.suspended || user?.deleted}
                          data-testid="button-publish"
                        >
                          {isSubmitting ? "Publishing..." : "Publish Listing"}
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1"
                          size="lg"
                          onClick={() => handleSubmit(true)}
                          disabled={isSubmitting || user?.suspended || user?.deleted}
                          data-testid="button-save-draft"
                        >
                          {isSubmitting ? "Saving..." : "Save as Draft"}
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
          <Toaster />

          {/* Delete Confirmation Dialog */}
          {deleteConfirmId && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                <h3 className="text-lg font-semibold mb-4">Delete Listing</h3>
                <p className="text-muted-foreground mb-6">
                  Are you sure you want to delete this listing? This action cannot be undone.
                </p>
                <div className="flex gap-3 justify-end">
                  <Button
                    variant="outline"
                    onClick={() => setDeleteConfirmId(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      handleDeleteListing(deleteConfirmId);
                      setDeleteConfirmId(null);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }
