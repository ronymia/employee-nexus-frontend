"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@apollo/client/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { FormProvider, useForm } from "react-hook-form";
import {
  PiArrowRight,
  PiUsersThree,
  PiWarningCircle,
} from "react-icons/pi";
import CustomEmailField from "@/components/form/input/CustomEmailField";
import CustomPasswordField from "@/components/form/input/CustomPasswordField";
import useAppStore from "@/hooks/useAppStore";
import {
  ILoginFormData,
  ILoginResponse,
  ILoginVariables,
  loginSchema,
} from "@/schemas/auth.schema";
import { getErrorMessage, setGraphQLFormErrors } from "@/utils/error.utils";
import { LOGIN_MUTATION } from "@/graphql/auth.api";

// ==================== ANIMATION VARIANTS ====================
const containerVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: "easeOut" as const,
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: "easeOut" as const },
  },
};

// ==================== COMPONENT ====================
export default function LoginPage() {
  // ==================== HOOKS ====================
  const router = useRouter();
  const { setUser, setToken, setPermissions } = useAppStore((state) => state);
  const [authError, setAuthError] = useState<string | null>(null);

  const methods = useForm<ILoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const [login, loginResult] = useMutation<ILoginResponse, ILoginVariables>(
    LOGIN_MUTATION
  );

  // ==================== HANDLERS ====================
  const handleOnSubmit = async (formValues: ILoginFormData) => {
    setAuthError(null);

    try {
      const { data } = await login({ variables: formValues });

      if (data?.login?.accessToken) {
        setToken(data.login.accessToken);
        setUser(data.login.user);
        setPermissions(data.login.user?.permissions ?? []);
        router.push("/dashboard");
      }
    } catch (error) {
      setGraphQLFormErrors(error, methods.setError);
      setAuthError(getErrorMessage(error));
    }
  };

  // ==================== RENDER ====================
  return (
    <main className="min-h-screen bg-base-200 relative flex flex-col items-center justify-center px-4 py-8 sm:px-6 overflow-hidden">
      {/* SUBTLE TOP ACCENT WASH */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-60 bg-linear-to-b from-primary/8 to-transparent"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative w-full max-w-[420px] space-y-6"
      >
        {/* BRAND LOCKUP */}
        <motion.div
          variants={itemVariants}
          className="flex items-center justify-center gap-2.5"
        >
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-sm shadow-primary/20 shrink-0">
            <PiUsersThree className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-base-content">
              Employee Nexus
            </span>
            <span className="block text-xs font-medium text-base-content/60">
              HR &amp; Workforce Portal
            </span>
          </div>
        </motion.div>

        {/* FOCUSED LOGIN CARD */}
        <motion.div
          variants={itemVariants}
          className="bg-base-300 border border-base-content/10 rounded-2xl shadow-sm p-6 sm:p-8"
        >
          <div className="text-center mb-6">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-base-content">
              Welcome back
            </h1>
            <p className="text-xs sm:text-sm text-base-content/60 mt-1">
              Sign in to access your dashboard and payslips
            </p>
          </div>

          {authError ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs sm:text-sm text-error"
            >
              <PiWarningCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{authError}</span>
            </div>
          ) : null}

          <FormProvider {...methods}>
            <form
              noValidate
              onSubmit={methods.handleSubmit(handleOnSubmit)}
              className="flex flex-col gap-4"
            >
              <CustomEmailField
                name="email"
                label="Work Email"
                placeholder="name@company.com"
                required
              />

              <CustomPasswordField
                name="password"
                label="Password"
                placeholder="Enter your password"
                required
              />

              <button
                type="submit"
                disabled={loginResult.loading}
                className="btn btn-primary w-full h-11 min-h-11 mt-1 rounded-lg border-none bg-primary hover:bg-primary/90 text-white font-semibold text-sm shadow-sm shadow-primary/25 transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:bg-primary disabled:text-white disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loginResult.loading ? (
                  <>
                    <span className="loading loading-spinner loading-xs text-white" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in to workspace</span>
                    <PiArrowRight className="w-4 h-4 shrink-0" />
                  </>
                )}
              </button>
            </form>
          </FormProvider>
        </motion.div>

        {/* FOOTER NOTE */}
        <motion.p
          variants={itemVariants}
          className="text-center text-xs text-base-content/55"
        >
          Account managed by your company &middot; Employee Nexus
        </motion.p>
      </motion.div>
    </main>
  );
}
