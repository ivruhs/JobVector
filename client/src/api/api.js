import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// Empty in production: the client proxies /api to the server (vercel.json),
// so the session cookie stays first-party. Set VITE_API_URL only for a
// cross-origin deployment.
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${API_URL}/api`,
  credentials: "include",
  prepareHeaders: (headers) => {
    // Required by the server’s CSRF guard on every state-changing request.
    headers.set("X-JobVector", "1");
    return headers;
  },
});

/** When any request other than the session check is refused, drop cached state so the app re-checks the session. */
const baseQuery = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  const url = typeof args === "string" ? args : args.url;
  if (result.error?.status === 401 && !url.startsWith("/auth/")) {
    api.dispatch(apiSlice.util.resetApiState());
  }
  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: ["Session", "Report"],
  endpoints: (build) => ({
    me: build.query({
      query: () => "/auth/me",
      transformResponse: (body) => body.user,
      providesTags: ["Session"],
    }),
    // Only a successful sign-in refreshes the session. Invalidating on failure
    // too would refetch /auth/me, briefly unmount the form and lose its error.
    register: build.mutation({
      query: (body) => ({ url: "/auth/register", method: "POST", body }),
      invalidatesTags: (result) => (result ? ["Session", "Report"] : []),
    }),
    login: build.mutation({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      invalidatesTags: (result) => (result ? ["Session", "Report"] : []),
    }),
    logout: build.mutation({
      query: () => ({ url: "/auth/logout", method: "POST" }),
    }),

    updateProfile: build.mutation({
      query: (body) => ({ url: "/account", method: "PATCH", body }),
      invalidatesTags: ["Session"],
    }),
    changePassword: build.mutation({
      query: (body) => ({ url: "/account/password", method: "PUT", body }),
    }),
    signOutEverywhere: build.mutation({
      query: () => ({ url: "/account/sign-out-everywhere", method: "POST" }),
    }),
    deleteAccount: build.mutation({
      query: (body) => ({ url: "/account", method: "DELETE", body }),
    }),

    parseResume: build.mutation({
      query: (file) => {
        const form = new FormData();
        form.append("resume", file);
        return { url: "/resumes/parse", method: "POST", body: form };
      },
    }),

    reports: build.infiniteQuery({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      },
      query: ({ pageParam }) => ({ url: "/reports", params: pageParam ? { before: pageParam } : undefined }),
      providesTags: ["Report"],
    }),
    report: build.query({
      query: (id) => `/reports/${encodeURIComponent(id)}`,
      transformResponse: (body) => body.report,
      providesTags: (_result, _error, id) => [{ type: "Report", id }],
    }),
    createReport: build.mutation({
      query: (body) => ({ url: "/reports", method: "POST", body }),
      transformResponse: (body) => body.report,
      invalidatesTags: ["Report"],
    }),
    deleteReport: build.mutation({
      query: (id) => ({ url: `/reports/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Report"],
    }),
  }),
});

export const {
  useMeQuery,
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useSignOutEverywhereMutation,
  useDeleteAccountMutation,
  useParseResumeMutation,
  useReportsInfiniteQuery,
  useReportQuery,
  useCreateReportMutation,
  useDeleteReportMutation,
} = apiSlice;

/** The message to show for a failed request, whatever shape the failure took. */
export function errorMessage(error, fallback = "Something went wrong. Try again.") {
  if (!error) return "";
  if (error.status === "FETCH_ERROR") return "Can’t reach the server. Check your connection and try again.";
  if (error.status === "TIMEOUT_ERROR") return "The server took too long to answer. Try again.";
  return error.data?.error?.message ?? fallback;
}

/** Field-level messages from a 400 response, keyed by field name. */
export const fieldErrors = (error) => error?.data?.error?.details?.fields ?? {};
