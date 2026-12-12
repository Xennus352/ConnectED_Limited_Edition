import { useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { useNavigate } from "react-router-dom";
import useSignIn from "react-auth-kit/hooks/useSignIn";
import { FiArrowRight, FiEye, FiEyeOff, FiLock, FiMail } from "react-icons/fi";
import { login } from "@/services/auth";
import Theme from "@/components/constants/theme";
import { useIsland } from "@/components/ui/notifications";
import { LanguageToggle } from "@/components/ui/glass/navbar/LanguageToggle";
import { LiquidBackground } from "@/components/ui/glass/LiquidBackground";
import { LiquidOrb } from "@/components/ui/glass/LiquidOrb";
import { Button } from "@/components/ui/button";

const validationSchema = Yup.object({
  email: Yup.string().email("Enter a valid email address").required("Email is required"),
  password: Yup.string().required("Password is required"),
});

export default function AuthPage() {
  const navigate = useNavigate();
  const signIn = useSignIn();
  const { showSuccess, showError, showInfo, showLoading, dismiss } = useIsland();
  const [showPassword, setShowPassword] = useState(false);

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

  return (
    <main className="auth-shell">
      <LiquidBackground forcePalette="admin" />
      <div className="auth-utilities">
        <LanguageToggle />
        <Theme />
      </div>

      <div className="auth-frame relative p-6 sm:p-8">
        <LiquidOrb className="pointer-events-none absolute -right-10 -top-10 size-32 opacity-75" />
        <div className="relative z-10 mb-6 flex items-center gap-2.5">
          <img
            src="/connected-favicon.png"
            alt="ConnectED"
            className="size-8 rounded-[9px] object-cover ring-1 ring-black/[0.08] dark:ring-white/[0.1]"
          />
          <span className="text-base font-semibold tracking-tight text-foreground">
            ConnectED
          </span>
        </div>

        <div className="mb-6">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Sign in to your account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter your school email and password to continue.
          </p>
        </div>

        <form className="space-y-4" onSubmit={formik.handleSubmit} noValidate>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground" htmlFor="email">
              School email
            </label>
            <div
              className={`flex h-10 items-center gap-2.5 rounded-[10px] border bg-white px-3 transition-colors focus-within:border-[#0D9488] focus-within:ring-2 focus-within:ring-[#0D9488]/15 dark:bg-[#0D0E14] ${
                formik.touched.email && formik.errors.email
                  ? "border-destructive"
                  : "border-black/[0.1] dark:border-white/[0.1]"
              }`}
            >
              <FiMail className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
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
              <p className="text-xs text-destructive" role="alert">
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
                className="text-xs font-medium text-primary hover:underline"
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
              className={`flex h-10 items-center gap-2.5 rounded-[10px] border bg-white px-3 transition-colors focus-within:border-[#0D9488] focus-within:ring-2 focus-within:ring-[#0D9488]/15 dark:bg-[#0D0E14] ${
                formik.touched.password && formik.errors.password
                  ? "border-destructive"
                  : "border-black/[0.1] dark:border-white/[0.1]"
              }`}
            >
              <FiLock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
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
                className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <FiEyeOff className="size-4" /> : <FiEye className="size-4" />}
              </button>
            </div>
            {formik.touched.password && formik.errors.password && (
              <p className="text-xs text-destructive" role="alert">
                {formik.errors.password}
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              name="rememberMe"
              checked={formik.values.rememberMe}
              onChange={formik.handleChange}
              className="size-3.5 rounded accent-[#0D9488]"
            />
            <span>Keep me signed in</span>
          </label>

          <Button type="submit" size="lg" className="w-full" disabled={formik.isSubmitting}>
            <span>{formik.isSubmitting ? "Signing in…" : "Sign in"}</span>
            <FiArrowRight className="size-4" />
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          ConnectED School Management Platform
        </p>
      </div>
    </main>
  );
}
