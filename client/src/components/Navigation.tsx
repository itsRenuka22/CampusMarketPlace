import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { GraduationCap, Menu, X, LogOut, User, Settings } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function Navigation() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout, isAuthenticated, isAdmin } = useAuth();
  
  // Debug authentication state
  console.log('Navigation - user:', user);
  console.log('Navigation - isAuthenticated:', isAuthenticated);


  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background border-b border-border">
      <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/">
            <span className="flex items-center gap-2 hover-elevate px-3 py-2 rounded-md transition-colors" data-testid="link-home">
              <GraduationCap className="w-6 h-6 text-primary" />
              <span className="text-lg font-semibold">Campus Marketplace</span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-4">
            {!isAuthenticated ? (
              <>
                <Link href="/login">
                  <Button variant="outline" data-testid="button-login">Login</Button>
                </Link>
                <Link href="/signup">
                  <Button data-testid="button-signup">Sign Up</Button>
                </Link>
              </>
            ) : (
              <>
                <Link href="/marketplace">
                  <Button variant="ghost" data-testid="button-browse">Browse</Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="ghost" data-testid="button-dashboard">My Listings</Button>
                </Link>
                <Link href="/messages">
                  <Button variant="ghost" data-testid="button-messages">Messages</Button>
                </Link>
                <Link href="/dashboard">
                  <Button data-testid="button-create">Create Listing</Button>
                </Link>
                {isAdmin && (
                  <Link href="/admin">
                    <Button variant="outline" data-testid="button-admin">
                      <Settings className="w-4 h-4 mr-2" />
                      Admin
                    </Button>
                  </Link>
                )}
                <div className="flex items-center gap-2 pl-4 border-l border-border">
                  <Link href={`/profile/${user?.id}`}>
                    <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity px-2 py-1 rounded-md">
                      <User className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">{user?.fullName}</span>
                    </div>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={logout} data-testid="button-logout">
                    <LogOut className="w-4 h-4" />
                  </Button>
                </div>
              </>
            )}
          </div>

          <button
            className="md:hidden p-2 hover-elevate rounded-md"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            data-testid="button-menu-toggle"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-background">
          <div className="px-4 py-4 space-y-2">
            {!isAuthenticated ? (
              <>
                <Link href="/login">
                  <Button variant="outline" className="w-full" data-testid="button-login-mobile">Login</Button>
                </Link>
                <Link href="/signup">
                  <Button className="w-full" data-testid="button-signup-mobile">Sign Up</Button>
                </Link>
              </>
            ) : (
              <>
                <Link href="/marketplace">
                  <Button variant="ghost" className="w-full justify-start" data-testid="button-browse-mobile">Browse</Button>
                </Link>
                <Link href="/dashboard">
                  <Button variant="ghost" className="w-full justify-start" data-testid="button-dashboard-mobile">My Listings</Button>
                </Link>
                <Link href="/messages">
                  <Button variant="ghost" className="w-full justify-start" data-testid="button-messages-mobile">Messages</Button>
                </Link>
                <Link href="/dashboard">
                  <Button className="w-full" data-testid="button-create-mobile">Create Listing</Button>
                </Link>
                {isAdmin && (
                  <Link href="/admin">
                    <Button variant="outline" className="w-full" data-testid="button-admin-mobile">
                      <Settings className="w-4 h-4 mr-2" />
                      Admin Panel
                    </Button>
                  </Link>
                )}
                <div className="pt-4 border-t border-border">
                  <Link href={`/profile/${user?.id}`}>
                    <div className="flex items-center gap-2 mb-2 cursor-pointer hover:opacity-80 transition-opacity px-2 py-1 rounded-md">
                      <User className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">{user?.fullName}</span>
                    </div>
                  </Link>
                  <Button variant="ghost" className="w-full justify-start" onClick={logout} data-testid="button-logout-mobile">
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
