import { supabase } from "@/integrations/supabase/client";

/**
 * The Supabase client for tables and functions that are newer than the generated types
 * (src/integrations/supabase/types.ts is regenerated from the live database). Rows still go
 * through row-level security exactly the same.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export const looseDb = supabase as unknown as {
  from: (table: string) => any;
  rpc: (fn: string, args?: object) => any;
};
/* eslint-enable @typescript-eslint/no-explicit-any */
