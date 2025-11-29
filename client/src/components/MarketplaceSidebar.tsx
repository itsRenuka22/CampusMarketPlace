import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Book, Laptop, Armchair, ShoppingBag, Gamepad2, Dumbbell, Package } from "lucide-react";
import { useState } from "react";

const categories = [
  { id: "all", name: "All Items", icon: Package },
  { id: "textbooks", name: "Textbooks", icon: Book },
  { id: "electronics", name: "Electronics", icon: Laptop },
  { id: "furniture", name: "Furniture", icon: Armchair },
  { id: "clothing", name: "Clothing", icon: ShoppingBag },
  { id: "entertainment", name: "Entertainment", icon: Gamepad2 },
  { id: "sports", name: "Sports & Outdoors", icon: Dumbbell },
];

interface MarketplaceSidebarProps {
  onCategorySelect?: (category: string | null) => void;
  selectedCategory?: string | null;
  onSortChange?: (sortBy: string) => void;
  sortBy?: string;
  onShowSoldChange?: (showSold: boolean) => void;
  showSold?: boolean;
  onShowFreeOnlyChange?: (showFreeOnly: boolean) => void;
  showFreeOnly?: boolean;
  onPriceRangeChange?: (minPrice: number | null, maxPrice: number | null) => void;
  minPrice?: number | null;
  maxPrice?: number | null;
}

export default function MarketplaceSidebar({ 
  onCategorySelect, 
  selectedCategory, 
  onSortChange, 
  sortBy, 
  onShowSoldChange, 
  showSold,
  onShowFreeOnlyChange,
  showFreeOnly,
  onPriceRangeChange,
  minPrice: propMinPrice,
  maxPrice: propMaxPrice
}: MarketplaceSidebarProps) {
  const [minPrice, setMinPrice] = useState(propMinPrice?.toString() || "");
  const [maxPrice, setMaxPrice] = useState(propMaxPrice?.toString() || "");

  const handleCategorySelect = (categoryId: string) => {
    const category = categoryId === "all" ? null : categoryId;
    onCategorySelect?.(category);
  };

  const handleApplyPriceRange = () => {
    const min = minPrice ? parseFloat(minPrice) : null;
    const max = maxPrice ? parseFloat(maxPrice) : null;
    onPriceRangeChange?.(min, max);
  };

  return (
    <div className="w-full md:w-80 bg-muted/30 p-6 space-y-6">
      <div>
        <h3 className="font-semibold mb-4" data-testid="text-categories-heading">Categories</h3>
        <div className="space-y-1">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => handleCategorySelect(category.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md transition-colors hover-elevate ${
                (category.id === "all" && !selectedCategory) || selectedCategory === category.id
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground"
              }`}
              data-testid={`button-category-${category.id}`}
            >
              <category.icon className="w-5 h-5" />
              <span>{category.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-semibold" data-testid="text-price-heading">Price Range</h3>
        <div className="flex gap-2">
          <Input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            data-testid="input-min-price"
          />
          <Input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            data-testid="input-max-price"
          />
        </div>
        <Button 
          className="w-full" 
          onClick={handleApplyPriceRange}
          data-testid="button-apply-price"
        >
          Apply
        </Button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Label htmlFor="show-sold" data-testid="label-show-sold">Show sold items</Label>
          <Switch
            id="show-sold"
            checked={showSold !== undefined ? showSold : true}
            onCheckedChange={onShowSoldChange}
            data-testid="switch-show-sold"
          />
        </div>

        <div className="flex items-center justify-between">
          <Label htmlFor="show-free-only" data-testid="label-show-free-only">Show free items only</Label>
          <Switch
            id="show-free-only"
            checked={showFreeOnly || false}
            onCheckedChange={onShowFreeOnlyChange}
            data-testid="switch-show-free-only"
          />
        </div>

        <div>
          <Label data-testid="label-sort-by">Sort by</Label>
          <Select value={sortBy || "newest"} onValueChange={onSortChange}>
            <SelectTrigger data-testid="select-sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="oldest">Oldest First</SelectItem>
              <SelectItem value="price-low">Price: Low to High</SelectItem>
              <SelectItem value="price-high">Price: High to Low</SelectItem>
              <SelectItem value="views">Most Viewed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
