"use client";
import { signOut } from "./Shell";

export function SignOutLink() {
  return <button className="btn-secondary" onClick={signOut}>Sign out</button>;
}
