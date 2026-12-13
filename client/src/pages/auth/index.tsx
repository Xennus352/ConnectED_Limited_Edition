import { useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { useNavigate } from "react-router-dom";
import useSignIn from "react-auth-kit/hooks/useSignIn";
import { FiArrowRight, FiEye, FiEyeOff, FiLock, FiMail, FiUsers, FiAward, FiShield, FiTruck, FiUserCheck, FiStar, FiMonitor, FiMail as FiMailIcon } from "react-icons/fi";
import { login } from "@/services/auth";
import Theme from "@/components/constants/theme";
import { useIsland } from "@/components/ui/notifications";
import { LanguageToggle } from "@/components/ui/glass/navbar/LanguageToggle";
import { LiquidBackground } from "@/components/ui/glass/LiquidBackground";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

const validationSchema = Yup.object({
  email: Yup.string().email("Enter a valid email address").required("Email is required"),
  password: Yup.string().required("Password is required"),
});

interface DemoAccount {
  role: string;
  label: string;
  email: string;
  password: string;
  icon: React.ReactNode;
  color: string;
  description: string;
}

const demoAccounts: DemoAccount[] = [
  {
    role: "super-admin",
    label: "Super Admin",
    email: "kyithar@taungooedu.edu.mm",
    password: "SuperAdmin@123",
    icon: <FiShield className="size-5" />,
    color: "from-amber-500 to-orange-500",
    description: "Full system access & management"
  },
  {
    role: "admin",
    label: "Admin",
    email: "khinayemu@taungooedu.edu.mm",
    password: "Admin@123",
    icon: <FiUsers className="size-5" />,
    color: "from-blue-500 to-cyan-500",
    description: "School administration & oversight"
  },
  {
    role: "teacher",
    label: "Teacher",
    email: "aungthura@taungooedu.edu.mm",
    password: "Teacher@123",
    icon: <FiAward className="size-5" />,
    color: "from-emerald-500 to-teal-500",
    description: "Classroom & academic management"
  },
  {
    role: "student",
    label: "Student",
    email: "student@student.taungooedu.edu.mm",
    password: "Student@123",
    icon: <FiUserCheck className="size-5" />,
    color: "from-violet-500 to-purple-500",
    description: "Learning portal & grades"
  },
  {
    role: "parent",
    label: "Parent",
    email: "parent@gmail.com",
    password: "Parent@123",
    icon: <FiMonitor className="size-5" />,
    color: "from-rose-500 to-pink-500",
    description: "Child progress & transport tracking"
  },
  {
    role: "driver",
    label: "Driver",
    email: "driver@taungooedu.edu.mm",
    password: "Driver@123",
    icon: <FiTruck className="size-5" />,
    color: "from-indigo-500 to-blue-600",
    description: "Route & trip management"
  },
];

export default function AuthPage() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const { showSuccess, showError, showInfo, showLoading, dismiss } = useIsland();
  const [showPassword, setShowPassword] = useState(false);
  const [showDemoPanel, setShowDemoPanel] = useState(false);

  const formik = useFormik({
    initialValues: { email: "", password: "", rememberMe: false },
    validationSchema,
    onSubmit: async (values, { setErrors }) => {
      const loadingId = showLoading("Signing in", "Checking your school account", { persistent: true });
      try {
        const response = await login({
          email: values.email,
          password: values.password,
          rememberMe: values.rememberMe,
        });
        if (!response.success) throw new Error(response.message || "Invalid email or password");
        const started = signIn({
          auth: { token: response.data.token, type: "Bearer" },
          userState: response.data.user,
        });
        if (!started) throw new Error("Could not start your session. Please try again.");
        dismiss(loadingId);
        showSuccess("Welcome back", response.data.user.fullName);
        window.setTimeout(() => navigate("/"), 350);
      } catch (error: any) {
        dismiss(loadingId);
        const message =
          error.response?.data?.message ||
          error.message ||
          "Unable to sign in. Check your details and try again.";
        setErrors({ email: message });
        showError("Sign in failed", message);
      }
    },
  });

  const handleDemoLogin = async (account: DemoAccount) => {
    const loadingId = showLoading("Signing in", `Logging in as ${account.label}...`, { persistent: true });
    try {
      const response = await login({
        email: account.email,
        password: account.password,
        rememberMe: false,
      });
      if (!response.success) throw new Error(response.message || "Invalid credentials");
      const started = signIn({
        auth: { token: response.data.token, type: "Bearer" },
        userState: response.data.user,
      });
      if (!started) throw new Error("Could not start session");
      dismiss(loadingId);
      showSuccess("Welcome back", response.data.user.fullName);
      window.setTimeout(() => navigate("/"), 350);
    } catch (error: any) {
      dismiss(loadingId);
      showError("Demo login failed", error.message || "Try again");
    }
  };

  return (
    <main className="auth-shell">
      <LiquidBackground forcePalette="admin" />
      
      {/* Floating decorative orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-gradient-to-br from-emerald-500/20 to-teal-500/10 blur-3xl animate-float-soft" />
        <div className="absolute -bottom-40 -left-40 w-60 h-60 rounded-full bg-gradient-to-br from-violet-500/20 to-purple-500/10 blur-3xl animate-float-soft" style={{ animationDelay: '-2s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-gradient-to-r from-emerald-500/5 to-transparent blur-3xl animate-breathe" />
      </div>

      <div className="auth-shell-inner">
        {/* Top utilities bar - desktop only */}
        <div className="hidden lg:flex lg:justify-end lg:pr-8 lg:pt-4">
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <Theme />
          </div>
        </div>
        {/* Left Brand Panel - Hidden on mobile, shown on desktop */}
        <aside className="hidden lg:flex lg:w-1/2 auth-brand-panel relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/30 via-teal-900/20 to-transparent" />
          <div className="absolute inset-0 bg-[url('/grid-pattern.svg')] opacity-5" />
          
          <div className="relative z-10 flex flex-col h-full p-12 lg:p-20 justify-between">
            {/* Top brand */}
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="size-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                  <FiAward className="size-6 text-white" />
                </div>
                <div className="absolute -bottom-2 -right-2 size-5 rounded-full bg-amber-400 border-2 border-white shadow-md animate-bounce" />
              </div>
              <span className="text-2xl font-bold tracking-tight text-white">ConnectED</span>
            </div>

            {/* Center content */}
            <div className="flex-1 flex flex-col justify-center max-w-xl mx-auto text-center">
              <h1 className="text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight mb-6">
                School Management
                <br />
                <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-200 bg-clip-text text-transparent">
                  Redefined
                </span>
              </h1>
              <p className="text-lg lg:text-xl text-emerald-100/80 leading-relaxed mb-10 max-w-lg mx-auto">
                A premium platform for modern education. Streamline academics, transport, and communication with elegant design and powerful features.
              </p>

              {/* Feature highlights */}
              <div className="grid grid-cols-2 gap-4 mb-12">
                <div className="glass-subtle p-4 rounded-xl border border-white/10 backdrop-blur-sm text-left group hover:border-emerald-400/30 transition-colors">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    <FiUsers className="size-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-white">User Management</h3>
                  <p className="text-sm text-emerald-100/60 mt-1">Admins, teachers, students, parents & drivers</p>
                </div>
                <div className="glass-subtle p-4 rounded-xl border border-white/10 backdrop-blur-sm text-left group hover:border-emerald-400/30 transition-colors">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    <FiAward className="size-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-white">Academics</h3>
                  <p className="text-sm text-emerald-100/60 mt-1">Lessons, exams, assignments & results</p>
                </div>
                <div className="glass-subtle p-4 rounded-xl border border-white/10 backdrop-blur-sm text-left group hover:border-emerald-400/30 transition-colors">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    <FiTruck className="size-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-white">Transport</h3>
                  <p className="text-sm text-emerald-100/60 mt-1">Live bus tracking & route management</p>
                </div>
                <div className="glass-subtle p-4 rounded-xl border border-white/10 backdrop-blur-sm text-left group hover:border-emerald-400/30 transition-colors">
                  <div className="size-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                    <FiShield className="size-5 text-white" />
                  </div>
                  <h3 className="font-semibold text-white">Security</h3>
                  <p className="text-sm text-emerald-100/60 mt-1">Role-based access & audit trails</p>
                </div>
              </div>

              {/* Stats */}
              <div className="flex flex-wrap justify-center gap-8 text-center">
                <div>
                  <div className="text-3xl lg:text-4xl font-bold text-white">500+</div>
                  <div className="text-sm text-emerald-100/60">Active Users</div>
                </div>
                <div>
                  <div className="text-3xl lg:text-4xl font-bold text-white">50+</div>
                  <div className="text-sm text-emerald-100/60">Classrooms</div>
                </div>
                <div>
                  <div className="text-3xl lg:text-4xl font-bold text-white">99.9%</div>
                  <div className="text-sm text-emerald-100/60">Uptime</div>
                </div>
              </div>
            </div>

            {/* Bottom attribution */}
            <div className="text-center text-emerald-100/40 text-sm">
              <p>Taungoo Education Complex · Bago Region, Myanmar</p>
              <p className="mt-1">Built with care for modern education</p>
            </div>
          </div>
        </aside>

        {/* Right Form Panel */}
        <div className="w-full lg:w-1/2 auth-form-side flex items-center justify-center p-6 lg:p-12 min-h-[100dvh]">
          <div className="w-full max-w-md">
            {/* Mobile brand header */}
            <div className="lg:hidden flex items-center justify-between mb-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                    <FiAward className="size-5 text-white" />
                  </div>
                  <span className="text-xl font-bold tracking-tight text-foreground">ConnectED</span>
                </div>
              </div>
            </div>

            {/* Desktop brand header */}
            <div className="hidden lg:flex lg:items-center lg:gap-2.5 lg:mb-8">
              <div className="size-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                <FiAward className="size-6 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-foreground">ConnectED</span>
            </div>

            <div className="mb-8 text-center">
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-foreground">
                Welcome back
              </h1>
              <p className="mt-2 text-muted-foreground">
                Sign in to access your dashboard
              </p>
            </div>

            {/* Demo Accounts Panel */}
            <div className="mb-6">
              <button
                type="button"
                onClick={() => setShowDemoPanel(!showDemoPanel)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl glass-subtle border border-white/10 backdrop-blur-sm hover:border-emerald-400/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center">
                    <FiStar className="size-4 text-white" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Quick Demo Access</p>
                    <p className="text-xs text-muted-foreground">One-click login with preset accounts</p>
                  </div>
                </div>
                <FiArrowRight className="size-4 text-muted-foreground transition-transform duration-200" 
                  style={{ transform: showDemoPanel ? 'rotate(90deg)' : 'rotate(0deg)' }} />
              </button>

              {showDemoPanel && (
                <div className="mt-4 space-y-2 animate-slide-up" style={{ animationDelay: '100ms' }}>
                  {demoAccounts.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      onClick={() => handleDemoLogin(account)}
                      className={cn(
                        "w-full flex items-center gap-3 px-4 py-3 rounded-xl glass-subtle border backdrop-blur-sm",
                        "hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-200",
                        "border-white/10 hover:border-emerald-400/30"
                      )}
                    >
                      <div className={cn(
                        "size-10 rounded-xl flex items-center justify-center flex-shrink-0",
                        `bg-gradient-to-br ${account.color}`
                      )}>
                        {account.icon}
                      </div>
                      <div className="flex-1 text-left min-w-0">
                        <p className="font-medium text-foreground truncate">{account.label}</p>
                        <p className="text-xs text-muted-foreground truncate">{account.description}</p>
                      </div>
                      <FiArrowRight className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Divider */}
            <div className="relative mb-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-[hsl(var(--glass-bg-strong))] px-4 text-muted-foreground">or sign in manually</span>
              </div>
            </div>

            {/* Login Form */}
            <form className="space-y-4" onSubmit={formik.handleSubmit} noValidate>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground" htmlFor="email">
                  School email
                </label>
                <div
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-[12px] border bg-white/5 px-4 transition-all duration-200",
                    "focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/20",
                    "dark:bg-[#0D0E14]/50",
                    formik.touched.email && formik.errors.email
                      ? "border-destructive/50 bg-destructive/5"
                      : "border-white/10 hover:border-white/20"
                  )}
                >
                  <FiMail className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    placeholder="you@school.edu"
                    value={formik.values.email}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={formik.isSubmitting}
                    aria-invalid={Boolean(formik.touched.email && formik.errors.email)}
                    className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
                  />
                </div>
                {formik.touched.email && formik.errors.email && (
                  <p className="text-xs text-destructive flex items-center gap-1" role="alert">
                    <FiMailIcon className="size-3" />
                    {formik.errors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-foreground" htmlFor="password">
                    Password
                  </label>
                  <button
                    type="button"
                    className="text-xs font-medium text-emerald-500 hover:underline hover:text-emerald-400"
                    onClick={() =>
                      showInfo(
                        "Password help",
                        "Please contact your school administrator to reset your password."
                      )
                    }
                  >
                    Need help?
                  </button>
                </div>
                <div
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-[12px] border bg-white/5 px-4 transition-all duration-200",
                    "focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/20",
                    "dark:bg-[#0D0E14]/50",
                    formik.touched.password && formik.errors.password
                      ? "border-destructive/50 bg-destructive/5"
                      : "border-white/10 hover:border-white/20"
                  )}
                >
                  <FiLock className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={formik.values.password}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    disabled={formik.isSubmitting}
                    aria-invalid={Boolean(formik.touched.password && formik.errors.password)}
                    className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <FiEyeOff className="size-4.5" /> : <FiEye className="size-4.5" />}
                  </button>
                </div>
                {formik.touched.password && formik.errors.password && (
                  <p className="text-xs text-destructive flex items-center gap-1" role="alert">
                    <FiLock className="size-3" />
                    {formik.errors.password}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2.5 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formik.values.rememberMe}
                  onChange={formik.handleChange}
                  className="size-4 rounded border-white/20 bg-white/5 text-emerald-500 focus:ring-emerald-500/50 focus:ring-2"
                />
                <span>Keep me signed in</span>
              </label>

              <Button 
                type="submit" 
                size="lg" 
                className={cn(
                  "w-full relative overflow-hidden",
                  "bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500",
                  "hover:from-emerald-600 hover:via-teal-600 hover:to-cyan-600",
                  "shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/40",
                  "transition-all duration-300",
                  formik.isSubmitting && "opacity-75 cursor-wait"
                )}
                disabled={formik.isSubmitting}
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {formik.isSubmitting ? (
                    <>
                      <svg className="animate-spin size-4.5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Signing in…
                    </>
                  ) : (
                    <>
                      Sign in
                      <FiArrowRight className="size-4.5" />
                    </>
                  )}
                </span>
                {/* Shine effect */}
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shine_2s_infinite]" />
              </Button>
            </form>

            <p className="mt-8 text-center text-xs text-muted-foreground">
              ConnectED School Management Platform
            </p>

            <div className="mt-6 pt-6 border-t border-white/10 text-center text-xs text-muted-foreground">
              <p className="font-medium text-foreground mb-2">Demo Credentials Reference</p>
              <div className="grid grid-cols-2 gap-2 text-left">
                {demoAccounts.map((account) => (
                  <div key={account.role} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-colors">
                    <span className="font-mono text-[10px] text-emerald-400">{account.email}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}