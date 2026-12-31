import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-4xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-sm text-muted">Stylists and clients log in here.</p>
      <div className="card mt-8 p-6">
        <LoginForm next={next ?? ""} />
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        New stylist? <Link href="/signup" className="text-maroon underline">Create an account</Link> · Getting married?{" "}
        <Link href="/stylists" className="text-maroon underline">Find a stylist</Link>
      </p>
    </div>
  );
}
