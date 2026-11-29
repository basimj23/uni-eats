import { supabase } from "./supabase";

// calls an edge function, throws the server's error message
export async function callFunction<T>(name: string, body: object): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const res = (error as { context?: Response }).context;
    const serverMsg = res ? (await res.json().catch(() => null))?.error : null;
    throw new Error(serverMsg ?? error.message);
  }
  return data as T;
}
