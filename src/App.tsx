import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { ToastProvider } from "./components/Toast";
import { router } from "./routes/router";

const queryClient: QueryClient = new QueryClient({
  // Any change can add activity (2026-11-18), so the feed and the bell refresh after each one.
  mutationCache: new MutationCache({
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["activity"] }),
  }),
  defaultOptions: {
    queries: {
      // Explicit loading/error states are a feature of this demo (CLAUDE.md §8) — don't
      // mask a real network failure behind silent background retries.
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
