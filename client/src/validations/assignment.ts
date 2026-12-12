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

const useAssignmentValidation = () => {
  const { t } = useTranslation();

  const validateAssignment = z.object({
    name: z.string({
      required_error: t("assignment_form.name_required"),
    }),
    lesson: z.string({
      required_error: t("assignment_form.lesson_required"),
    }),
    startDate: z.string({
      required_error: t("assignment_form.startDate_required"),
    }),
    dueDate: z.string({
      required_error: t("assignment_form.dueDate_required"),
    }),
    totalMarks: numeric(t("assignment_form.total_marks_required")).refine(
      (value): value is number => typeof value === "number" && value > 0,
      t("assignment_form.total_marks_min_error")
    ),
    weight: numeric(t("assignment_form.weight_required"))
      .refine(
        (value): value is number => typeof value === "number" && value >= 0,
        t("assignment_form.weight_min_error")
      )
      .refine(
        (value): value is number => typeof value === "number" && value <= 100,
        t("assignment_form.weight_max_error")
      ),
  });

  return {
    validateAssignment,
  };
};

export default useAssignmentValidation;