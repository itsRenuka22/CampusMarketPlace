import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export default function Hero() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();

  const handleStartBrowsing = () => {
    if (isAuthenticated) {
      setLocation("/marketplace");
    } else {
      setLocation("/login");
    }
  };

  return (
    <section className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-accent/30 px-4">
      <div className="max-w-4xl 2xl:max-w-5xl 3xl:max-w-6xl 4xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
        <div className="space-y-4">
          <h1 className="text-5xl md:text-6xl font-bold text-foreground" data-testid="text-hero-title">
            Campus Marketplace
          </h1>
          <h2 className="text-3xl md:text-4xl font-semibold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent" data-testid="text-hero-tagline">
            Buy & Sell. SJSU-Only.
          </h2>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto" data-testid="text-hero-subtitle">
            Fast, safe, student-verified trading with chat and moderation.
          </p>
        </div>

        <Button
          size="lg"
          className="text-lg px-12 py-6 h-auto rounded-full"
          onClick={handleStartBrowsing}
          data-testid="button-start-browsing"
        >
          Start Browsing
          <ArrowRight className="ml-2 w-5 h-5" />
        </Button>
      </div>
    </section>
  );
}
