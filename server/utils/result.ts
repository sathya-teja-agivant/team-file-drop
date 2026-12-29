type Result<T> = { data: T | null; error: { message: string } | null };

// Turns a Supabase response into its data, or throws so the request fails with a server error.
export function must<T>(result: Result<T>): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}
