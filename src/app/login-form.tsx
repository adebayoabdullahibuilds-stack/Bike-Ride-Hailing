"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type AuthResponse = {
  error?: string;
  homePath?: string;
};

function getErrorMessage(body: unknown): string | null {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return null;
  }
  return typeof body.error === "string" ? body.error : null;
}

function getHomePath(body: unknown): string | null {
  if (
    typeof body !== "object" ||
    body === null ||
    !("homePath" in body) ||
    typeof body.homePath !== "string"
  ) {
    return null;
  }
  return body.homePath;
}

export default function LoginForm() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(body) ?? "Could not request a sign-in code.");
      }
      setCodeRequested(true);
      setMessage("If the number is registered, a code has been sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not request a sign-in code.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(body) ?? "Could not verify the sign-in code.");
      }
      const homePath = getHomePath(body);
      if (!homePath) {
        throw new Error("The sign-in response did not include a home screen.");
      }
      router.replace(homePath);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not verify the sign-in code.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <p className="eyebrow">ESTATE RIDE</p>
      <h1 id="welcome-title">Sign in to your estate.</h1>
      <p className="intro">Use the phone number registered with your estate.</p>
      <form className="login-form" onSubmit={codeRequested ? verifyCode : requestCode}>
        <label htmlFor="phone">Phone number</label>
        <input
          autoComplete="tel"
          disabled={codeRequested}
          id="phone"
          inputMode="tel"
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+2348012345678"
          required
          type="tel"
          value={phone}
        />
        {codeRequested && (
          <>
            <button
              className="text-button"
              onClick={() => {
                setCode("");
                setCodeRequested(false);
                setMessage("");
              }}
              type="button"
            >
              Use a different phone number
            </button>
            <label htmlFor="code">Six-digit sign-in code</label>
            <input
              autoComplete="one-time-code"
              id="code"
              inputMode="numeric"
              maxLength={6}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              pattern="[0-9]{6}"
              required
              value={code}
            />
          </>
        )}
        <button disabled={isSubmitting} type="submit">
          {isSubmitting ? "Please wait..." : codeRequested ? "Sign in" : "Send sign-in code"}
        </button>
      </form>
      {message && (
        <p className="status" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
