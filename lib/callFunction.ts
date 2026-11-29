import { supabase } from "./supabase";

// Calls an Edge Function and surfaces the server's own error message.
export async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const res = (error as { context?: Response }).context;
    const serverMsg = res ? (await res.json().catch(() => null))?.error : null;
    throw new Error(serverMsg ?? error.message);
  }
  return data as T;
}
