import { supabase } from "@/lib/supabase";

type UntypedResult<T> = { data: T[] | null; error: { message?: string } | null };

type UntypedQueryBuilder<T> = PromiseLike<UntypedResult<T>> & {
  select(columns?: string): UntypedQueryBuilder<T>;
  in(column: string, values: readonly unknown[]): UntypedQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): UntypedQueryBuilder<T>;
  limit(count: number): UntypedQueryBuilder<T>;
};

type UntypedSupabase = {
  from<T>(table: string): { select(columns?: string): UntypedQueryBuilder<T> };
};

// Tabelas/colunas que existem em produção mas ainda não foram geradas em types.ts.
export const checklistDb = supabase as unknown as UntypedSupabase;
