import { z } from "zod";
import { useTranslation } from "react-i18next";

export const useAuthValidation = () => {
  const { t } = useTranslation();

  const validateAuth = z.object({
    email: z.string({ required_error: "Email is required" }).email(),
    password: z.string({ required_error: t("auth.password_required") }),
    rememberMe: z.boolean().optional(),
  });

  return {
    validateAuth,
  };
};
