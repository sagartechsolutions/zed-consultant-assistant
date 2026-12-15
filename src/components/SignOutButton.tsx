"use client";
import { supabaseBrowser } from "@/lib/supabase/browser";

export function SignOutButton() {
  return (
    <button
      className="text-sm text-gray-500 hover:text-gray-900"
      onClick={async () => { await supabaseBrowser().auth.signOut(); window.location.href = "/login"; }}
    >
      Sign out
    </button>
  );
}
