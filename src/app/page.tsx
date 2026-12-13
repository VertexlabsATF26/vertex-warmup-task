import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TodoWorkspace from "@/components/TodoWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Row-Level Security limits these queries to lists the user owns or that were shared with them.
  const [{ data: lists }, { data: items }] = await Promise.all([
    supabase.from("lists").select("*").order("created_at", { ascending: true }),
    supabase.from("items").select("*").order("position", { ascending: true }),
  ]);

  return (
    <TodoWorkspace
      user={{ id: user.id, email: user.email ?? "your account" }}
      initialLists={lists ?? []}
      initialItems={items ?? []}
    />
  );
}
