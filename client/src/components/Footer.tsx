import { Link } from "wouter";

export default function Footer() {
  return (
    <footer className="bg-foreground text-background py-12 px-4">
      <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <h3 className="font-semibold text-lg mb-4" data-testid="text-footer-brand">Campus Marketplace</h3>
            <p className="text-sm opacity-80">Your trusted SJSU student marketplace</p>
          </div>
          
          <div>
            <h4 className="font-medium mb-4">Quick Links</h4>
            <div className="space-y-2 text-sm opacity-80">
              <Link href="/about" className="block hover:opacity-100" data-testid="link-about">About</Link>
              <Link href="/terms" className="block hover:opacity-100" data-testid="link-terms">Terms of Service</Link>
              <Link href="/privacy" className="block hover:opacity-100" data-testid="link-privacy">Privacy Policy</Link>
              <Link href="/contact" className="block hover:opacity-100" data-testid="link-contact">Contact</Link>
            </div>
          </div>
          
          <div>
            <h4 className="font-medium mb-4">Connect</h4>
            <p className="text-sm opacity-80">support@sjsumarketplace.edu</p>
          </div>
        </div>
        
        <div className="border-t border-background/20 pt-8 text-center text-sm opacity-80">
          <p data-testid="text-copyright">© 2025 SJSU Campus Marketplace. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
