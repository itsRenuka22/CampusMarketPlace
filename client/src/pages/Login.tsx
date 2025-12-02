import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, Mail, Eye, EyeOff } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { login } = useAuth();
  const [, setLocation] = useLocation();

  const validateEmail = (email: string) => {
    if (!email.includes("@")) {
      setEmailError("");
      return;
    }
    // Allow both @sjsu.edu and @email.sjsu.edu domains
    if (!email.endsWith("@sjsu.edu") && !email.endsWith("@email.sjsu.edu")) {
      setEmailError("Please use your SJSU email (must end with @sjsu.edu or @email.sjsu.edu)");
    } else {
      setEmailError("");
    }
  };

  // Clear email error when email is valid
  useEffect(() => {
    if (email && !emailError) {
      setEmailError("");
    }
  }, [email, emailError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      toast({
        title: "Missing Information",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }

    // Check if email is valid SJSU email
    if (!email.endsWith("@sjsu.edu") && !email.endsWith("@email.sjsu.edu")) {
      toast({
        title: "Invalid Email",
        description: "Please use a valid SJSU email address",
        variant: "destructive",
      });
      return;
    }

    console.log('Form submission:', { email, password, emailError });
    setIsSubmitting(true);
    
    try {
      const success = await login(email, password);
      
      if (success) {
        toast({
          title: "Login Successful",
          description: "Welcome back!",
        });
        setLocation("/dashboard");
      } else {
        toast({
          title: "Login Failed",
          description: "Invalid email or password. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Login Error",
        description: "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-accent/30 px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-primary" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-login-title">Welcome Back</CardTitle>
          <CardDescription data-testid="text-login-subtitle">Sign in to your SJSU account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" data-testid="label-email">SJSU Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="username@sjsu.edu"
                  className="pl-10"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    validateEmail(e.target.value);
                  }}
                  data-testid="input-email"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Use your @sjsu.edu or @email.sjsu.edu address
              </p>
              {emailError && (
                <p className="text-xs text-destructive" data-testid="text-email-error">{emailError}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" data-testid="label-password">Password</Label>
                <Link href="/forgot-password">
                  <span className="text-sm text-primary hover:underline" data-testid="link-forgot-password">
                    Forgot password?
                  </span>
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="input-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-muted-foreground"
                  data-testid="button-toggle-password"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button 
              type="submit" 
              className="w-full h-12" 
              disabled={isSubmitting}
              data-testid="button-signin"
            >
              {isSubmitting ? "Signing In..." : "Sign In"}
            </Button>
          </form>

          <p className="text-center text-sm">
            Don't have an account?{" "}
            <Link href="/signup">
              <span className="text-primary hover:underline font-medium" data-testid="link-signup">
                Sign up
              </span>
            </Link>
          </p>
        </CardContent>
      </Card>
      <Toaster />
    </div>
  );
}
