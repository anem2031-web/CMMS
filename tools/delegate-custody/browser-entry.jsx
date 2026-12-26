import React from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { httpLink } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import DelegateCustody from "@/pages/purchase/DelegateCustody";
import "@/index.css";

const queryClient = new QueryClient();
const client = trpc.createClient({ links: [httpLink({ url: "/api/trpc", transformer: superjson })] });
createRoot(document.getElementById("root")).render(
  <trpc.Provider client={client} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <DelegateCustody />
    </QueryClientProvider>
  </trpc.Provider>
);
