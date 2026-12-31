import Link from "next/link";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Join as a stylist" };

export default function SignupPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <p className="eyebrow">For stylists</p>
      <h1 className="mt-3 text-4xl font-semibold">Run every client&apos;s wedding wardrobe in one place</h1>
      <p className="mt-2 text-sm text-muted">
        Clients find you in the WedRobe directory. You plan with your own Claude. Getting married instead?{" "}
        <Link href="/stylists" className="text-maroon underline">Find a stylist</Link>.
      </p>
      <div className="card mt-8 p-6">
        <SignupForm />
      </div>
    </div>
  );
}
