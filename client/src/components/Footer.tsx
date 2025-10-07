import { Link } from "wouter";

export default function Footer() {
  return (
    <footer className="bg-foreground text-background py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <h3 className="font-semibold text-lg mb-4" data-testid="text-footer-brand">Campus Marketplace</h3>
            <p className="text-sm opacity-80">Your trusted SJSU student marketplace</p>
          </div>
          
          <div>
            <h4 className="font-medium mb-4">Quick Links</h4>
            <div className="space-y-2 text-sm opacity-80">
              <Link href="/about"><a data-testid="link-about" className="block hover:opacity-100">About</a></Link>
              <Link href="/terms"><a data-testid="link-terms" className="block hover:opacity-100">Terms of Service</a></Link>
              <Link href="/privacy"><a data-testid="link-privacy" className="block hover:opacity-100">Privacy Policy</a></Link>
              <Link href="/contact"><a data-testid="link-contact" className="block hover:opacity-100">Contact</a></Link>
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
