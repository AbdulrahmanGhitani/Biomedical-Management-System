"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { apiQueryKeys } from "./query-keys";
import type { ApiModuleName } from "./contracts";

export function useFeatureQuery<T>(queryKey: QueryKey, queryFn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey, queryFn, enabled, placeholderData: (previousData) => previousData });
}

export function useUrlSearchParam(name: string, initialValue = "") {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const value = searchParams.get(name) ?? initialValue;
  const setValue = (nextValue: string) => {
    const next = new URLSearchParams(searchParams.toString());
    if (nextValue) next.set(name, nextValue);
    else next.delete(name);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  return [value, setValue] as const;
}

export function useFeatureMutation<TInput, TOutput>(
  moduleName: ApiModuleName,
  mutationFn: (input: TInput) => Promise<TOutput>,
  extraInvalidations: QueryKey[] = [],
) {
  const queryClient = useQueryClient();
  const inFlight = useRef(new Map<string, Promise<TOutput>>());
  return useMutation<TOutput, Error, TInput>({
    mutationFn: async (input) => {
      let signature: string | undefined;
      try {
        signature = JSON.stringify(input) ?? String(input);
      } catch {
        signature = undefined;
      }
      if (signature !== undefined) {
        const existing = inFlight.current.get(signature);
        if (existing) return existing;
      }
      const operation = mutationFn(input);
      if (signature === undefined) return operation;
      inFlight.current.set(signature, operation);
      try {
        return await operation;
      } finally {
        inFlight.current.delete(signature);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: apiQueryKeys[moduleName].all }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        ...extraInvalidations.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      ]);
    },
  });
}

export function useDebouncedValue<T>(value: T, delayMs = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
