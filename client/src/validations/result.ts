import { z } from "zod";
import { useTranslation } from "react-i18next";

/**
 * Number inputs hand Formik a string; coerce before validating so a typed
 * mark is accepted the same as a pre-filled one.
 */
const numeric = (message: string) =>
  z.preprocess(
    (value) =>
      value === "" || value === null || value === undefined
        ? undefined
        : Number(value),
    z.number({
      required_error: message,
      invalid_type_error: message,
    })
  );

const useResultValidation = () => {
  const { t } = useTranslation();

  const validateResult = z
    .object({
      totalMarks: numeric(t("result_form.total_marks_required")).refine(
        (value): value is number => typeof value === "number" && value > 0,
        t("result_form.total_marks_min_error")
      ),
      score: numeric(t("result_form.score_required")).refine(
        (value): value is number => typeof value === "number" && value >= 0,
        t("result_form.score_min_error")
      ),
      weight: numeric(t("result_form.weight_required"))
        .refine(
          (value): value is number => typeof value === "number" && value >= 0,
          t("result_form.weight_min_error")
        )
        .refine(
          (value): value is number => typeof value === "number" && value <= 100,
          t("result_form.weight_max_error")
        ),
      status: z.enum(["draft", "published"]),
      remarks: z.string().optional().default(""),
    })
    .superRefine((values, ctx) => {
      if (
        typeof values.score === "number" &&
        typeof values.totalMarks === "number" &&
        values.score > values.totalMarks
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["score"],
          message: t("result_form.score_above_total"),
        });
      }
    });

  return {
    validateResult,
  };
};

export default useResultValidation;
