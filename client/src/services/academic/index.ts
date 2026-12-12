import { useSearchParams } from "react-router-dom";

import useAxiosInstance from "@/api";
import useQueryHandler from "@/hooks/useQueryHandler";
import { IAcademicModule, IAcademicOverview } from "@/interfaces/academic";

/**
 * Reads the current class/subject context from the URL. The academic workspace
 * keeps its selection in `?class=` / `?subject=` search params, which matches
 * the convention every academic list service already uses, so workspaces are
 * deep-linkable and shareable.
 */
export const buildAcademicParams = (
  module: IAcademicModule,
  searchParams: URLSearchParams
): Record<string, string> => {
  const params: Record<string, string> = { module };

  const classId = searchParams.get("class");
  const subjectId = searchParams.get("subject");
  const search = searchParams.get("search");

  if (classId && classId !== "all") params.class = classId;
  if (subjectId && subjectId !== "all") params.subject = subjectId;
  if (search) params.search = search;

  return params;
};

/** Role-scoped class + subject cards with record counts for one module. */
export const useAcademicOverview = (module: IAcademicModule) => {
  const $axios = useAxiosInstance();
  const [searchParams] = useSearchParams();
  const params = buildAcademicParams(module, searchParams);

  return useQueryHandler({
    queryKey: ["academic", "overview", params],
    queryFn: async (): Promise<IAcademicOverview> => {
      const response = await $axios.get("/academic/overview", { params });
      return response?.data?.data;
    },
  });
};

/**
 * The unfiltered class/subject lists used to populate the workspace breadcrumb
 * selectors. Kept separate from `useAcademicOverview` so the dropdowns always
 * show the user's whole scope even while a class is selected.
 */
export const useAcademicBrowseOptions = (module: IAcademicModule) => {
  const $axios = useAxiosInstance();

  return useQueryHandler({
    queryKey: ["academic", "options", module],
    queryFn: async (): Promise<IAcademicOverview> => {
      const response = await $axios.get("/academic/overview", {
        params: { module },
      });
      return response?.data?.data;
    },
  });
};
