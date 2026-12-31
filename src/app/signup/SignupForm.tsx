"use client";

import { useActionState } from "react";
import { signupStylistAction } from "@/app/actions/auth";
import { Message } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export function SignupForm() {
  const [state, action] = useActionState(signupStylistAction, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label" htmlFor="name">Your name</label>
        <input className="input" id="name" name="name" required />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <label className="label" htmlFor="city">City</label>
        <input className="input" id="city" name="city" placeholder="Hyderabad" required />
      </div>
      <div>
        <label className="label" htmlFor="specialities">Specialities</label>
        <input className="input" id="specialities" name="specialities" placeholder="Wedding, Menswear" />
      </div>
      <div>
        <label className="label" htmlFor="priceMin">Fee from (₹)</label>
        <input className="input" id="priceMin" name="priceMin" type="number" min={0} step={500} placeholder="15000" required />
      </div>
      <div>
        <label className="label" htmlFor="priceMax">Fee up to (₹)</label>
        <input className="input" id="priceMax" name="priceMax" type="number" min={0} step={500} placeholder="40000" required />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="bio">Short bio</label>
        <textarea className="input min-h-20" id="bio" name="bio" maxLength={500} placeholder="What kind of looks you're known for" />
      </div>
      <div className="sm:col-span-2 space-y-3">
        <Message state={state} />
        <SubmitButton className="btn-primary w-full" pendingText="Creating your account…">Create stylist account</SubmitButton>
      </div>
    </form>
  );
}
