// Creates (or resets) the judge test account with sample lists and a mix of open/done/overdue items.
// Usage: fill SUPABASE_SERVICE_ROLE_KEY and DEMO_PASSWORD in .env.local, then run `npm run seed`.
// The service-role key bypasses security rules: keep it on your machine only.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.DEMO_EMAIL ?? "judge.demo@vertexlabs.dev").toLowerCase();
const password = process.env.DEMO_PASSWORD;

if (!url || !serviceKey || !password) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or DEMO_PASSWORD in .env.local"
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function isoDaysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

async function findOrCreateUser() {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!error) return data.user;

  const { data: page, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listErr) throw listErr;
  const existing = page.users.find((u) => u.email?.toLowerCase() === email);
  if (!existing) throw error;
  const { error: updErr } = await admin.auth.admin.updateUserById(existing.id, {
    password,
    email_confirm: true,
  });
  if (updErr) throw updErr;
  return existing;
}

const user = await findOrCreateUser();

// Reset: removing the lists cascades to their items
const { error: delErr } = await admin.from("lists").delete().eq("owner_id", user.id);
if (delErr) throw delErr;

const plan = [
  {
    name: "Launch checklist",
    items: [
      ["Set up Supabase with Row-Level Security", true, -3],
      ["Deploy the app to a public HTTPS URL", true, -2],
      ["Check that a second device sees the same lists", false, 2],
      ["Fix the broken link on the contact page (overdue example)", false, -1],
      ["Record the 3-minute walkthrough video", false, 5],
    ],
  },
  {
    name: "Groceries",
    items: [
      ["Rice and tomatoes", false, null],
      ["Plantain", true, null],
      ["Bottled water", false, null],
    ],
  },
  {
    name: "Study plan",
    items: [
      ["Revise statistics notes", false, 3],
      ["Finish the Python exercises", true, null],
    ],
  },
];

for (const entry of plan) {
  const { data: list, error: listErr } = await admin
    .from("lists")
    .insert({ owner_id: user.id, name: entry.name })
    .select()
    .single();
  if (listErr) throw listErr;

  const rows = entry.items.map(([title, is_done, offset], position) => ({
    list_id: list.id,
    title,
    is_done,
    due_date: offset === null ? null : isoDaysFromNow(offset),
    position,
  }));
  const { error: itemErr } = await admin.from("items").insert(rows);
  if (itemErr) throw itemErr;
}

console.log(`Done. Test account ready: ${email}`);
console.log("Put this email and the password you chose in your submission form and README.");
