import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { GraduationCap, Mail, Eye, EyeOff, Check, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";

export default function Signup() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  
  const { signup } = useAuth();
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

  const getPasswordStrength = () => {
    if (password.length < 8) return { strength: "weak", color: "text-destructive" };
    const hasUpper = /[A-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[^A-Za-z0-9]/.test(password);
    
    if (hasUpper && hasNumber && hasSpecial) return { strength: "strong", color: "text-primary" };
    if (hasUpper || hasNumber) return { strength: "medium", color: "text-yellow-600" };
    return { strength: "weak", color: "text-destructive" };
  };

  const passwordsMatch = password === confirmPassword && confirmPassword !== "";
  const isFormValid = () => {
    if (!fullName) return false;
    if (!email) return false;
    if (emailError) return false;
    if (!studentId) return false;
    if (password.length < 8) return false;
    if (!passwordsMatch) return false;
    if (!agreedToTerms) return false;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!isFormValid()) {
      toast({
        title: "Invalid or missing fields",
        description: "Please complete the form correctly before continuing.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const success = await signup(email, password, fullName, studentId);

      if (success) {
        toast({
          title: "Account Created!",
          description: "Welcome to the SJSU marketplace community!",
        });
        setLocation("/dashboard");
        return;
      }

      setServerError('Account creation failed. The email may already be registered.');
      toast({
        title: "Account Creation Failed",
        description: "Email already exists or something went wrong. Please try again.",
        variant: "destructive",
      });
    } catch (error: any) {
      const message = error?.message || 'Something went wrong. Please try again.';
      setServerError(message);
      toast({
        title: "Signup Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-accent/30 px-4 py-8">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
            <GraduationCap className="w-6 h-6 text-primary" />
          </div>
          <CardTitle className="text-2xl" data-testid="text-signup-title">Create Account</CardTitle>
          <CardDescription data-testid="text-signup-subtitle">Join the SJSU marketplace community</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName" data-testid="label-full-name">Full Name</Label>
              <Input
                id="fullName"
                type="text"
                placeholder="John Doe"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                data-testid="input-full-name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="studentId" data-testid="label-student-id">Student ID</Label>
              <Input
                id="studentId"
                type="text"
                placeholder="SJSU123456"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                data-testid="input-student-id"
              />
            </div>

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
              <Label htmlFor="password" data-testid="label-password">Password</Label>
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
              {password && (
                <div className="space-y-1">
                  <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${getPasswordStrength().strength === "strong" ? "bg-primary w-full" : getPasswordStrength().strength === "medium" ? "bg-yellow-600 w-2/3" : "bg-destructive w-1/3"}`} />
                  </div>
                  <p className={`text-xs ${getPasswordStrength().color}`} data-testid="text-password-strength">
                    Strength: {getPasswordStrength().strength}
                  </p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>✓ At least 8 characters</li>
                    <li>✓ Uppercase letter</li>
                    <li>✓ Number</li>
                    <li>✓ Special character</li>
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" data-testid="label-confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  data-testid="input-confirm-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-3 text-muted-foreground"
                  data-testid="button-toggle-confirm-password"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && (
                <div className="flex items-center gap-2">
                  {passwordsMatch ? (
                    <>
                      <Check className="w-4 h-4 text-primary" />
                      <p className="text-xs text-primary" data-testid="text-passwords-match">Passwords match</p>
                    </>
                  ) : (
                    <>
                      <X className="w-4 h-4 text-destructive" />
                      <p className="text-xs text-destructive" data-testid="text-passwords-no-match">Passwords don't match</p>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="terms"
                checked={agreedToTerms}
                onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
                data-testid="checkbox-terms"
              />
              <label htmlFor="terms" className="text-sm leading-none">
                I agree to the{" "}
                <Link href="/terms">
                  <span className="text-primary hover:underline">Terms of Service</span>
                </Link>
                {" "}and{" "}
                <Link href="/privacy">
                  <span className="text-primary hover:underline">Privacy Policy</span>
                </Link>
              </label>
            </div>

            <Button 
              type="submit" 
              className="w-full h-12" 
              disabled={!isFormValid() || isSubmitting}
              data-testid="button-create-account"
            >
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>
          </form>

          {serverError && (
            <p className="text-sm text-destructive mt-2" data-testid="text-server-error">{serverError}</p>
          )}

          <p className="text-center text-sm">
            Already have an account?{" "}
            <Link href="/login">
              <span className="text-primary hover:underline font-medium" data-testid="link-login">
                Log in
              </span>
            </Link>
          </p>
        </CardContent>
      </Card>
      <Toaster />
    </div>
  );
}
