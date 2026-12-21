import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import closingInterior from "../assets/images/closing-interior.jpg";
import { useAuth } from "../context/AuthContext";
import { normalizedEmail, validateLoginForm } from "../lib/validation";
import AuthLayout from "../components/auth/AuthLayout";
import Button from "../components/ui/Button";
import { PasswordField, TextField } from "../components/ui/FormField";
import { ApiError } from "../lib/api";

const initialValues = { email: "", password: "" };

function getRedirectTarget(state) {
  const from = state?.from;
  if (!from || typeof from.pathname !== "string" || !from.pathname.startsWith("/")) {
    return "/dashboard";
  }
  return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
    if (formError) setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateLoginForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("");
      const firstInvalid = ["email", "password"].find((field) => nextErrors[field]);
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      await login({
        email: normalizedEmail(values.email),
        password: values.password,
      });
      navigate(getRedirectTarget(location.state), { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors) setErrors(error.errors);
        setFormError(error.message);
      } else {
        setFormError("We couldn't sign you in just now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Your studio"
      title={
        <>
          Welcome <span className="italic text-terracotta">back.</span>
        </>
      }
      description="Sign in to return to your designs and pick up where you left off."
      image={closingInterior}
      imageAlt="Sunlit neutral living room with a caramel leather sofa, pale armchairs and an oak coffee table"
      captionKicker="Saved for you"
      captionTitle="Your rooms are waiting."
      captionText="Every design you name is kept in your studio, ready for the next idea."
      footer={
        <p className="mt-8 font-sans text-sm leading-relaxed text-taupe">
          New to SpaceCraft?{" "}
          <Link
            to="/register"
            state={location.state}
            className="link-line font-semibold text-charcoal transition-colors duration-300 hover:text-terracotta"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-label="Sign in">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
          >
            {formError}
          </div>
        )}

        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          onChange={handleChange("email")}
          error={errors.email}
          maxLength={254}
          required
        />

        <PasswordField
          id="password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          value={values.password}
          onChange={handleChange("password")}
          error={errors.password}
          maxLength={128}
          required
        />

        <div className="pt-2">
          <Button type="submit" loading={submitting} className="w-full">
            {submitting ? "Signing in…" : "Sign in"}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
