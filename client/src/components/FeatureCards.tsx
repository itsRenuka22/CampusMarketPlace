import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Image, MessageSquare, ShieldCheck, UserCheck } from "lucide-react";

const features = [
  {
    icon: Image,
    title: "Listings with Photos",
    description: "High-quality images to showcase your items and make informed buying decisions.",
  },
  {
    icon: MessageSquare,
    title: "Real-Time Chat",
    description: "Connect instantly with buyers and sellers through our integrated messaging system.",
  },
  {
    icon: ShieldCheck,
    title: "Verified SJSU Accounts",
    description: "Trade safely with verified student accounts using official SJSU email addresses.",
  },
  {
    icon: UserCheck,
    title: "Admin Moderation",
    description: "Our team ensures a safe marketplace by reviewing listings and user reports.",
  },
];

export default function FeatureCards() {
  return (
    <section className="py-20 px-4 bg-background">
      <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-4xl font-semibold text-center mb-12" data-testid="text-features-heading">
          Why Choose Campus Marketplace?
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, index) => (
            <Card key={index} className="hover-elevate transition-all duration-200" data-testid={`card-feature-${index}`}>
              <CardHeader>
                <feature.icon className="w-12 h-12 text-primary mb-4" />
                <CardTitle className="text-xl">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm">{feature.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
