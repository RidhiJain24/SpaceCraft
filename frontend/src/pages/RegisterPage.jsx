import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import heroInterior from "../assets/images/hero-interior.jpg";
import { useAuth } from "../context/AuthContext";
import {
  normalizedEmail,
  normalizedName,
  validateRegisterForm,
} from "../lib/validation";
import AuthLayout from "../components/auth/AuthLayout";
import Button from "../components/ui/Button";
import { PasswordField, TextField } from "../components/ui/FormField";
import { ApiError } from "../lib/api";

const initialValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

function getRedirectTarget(state) {
  const from = state?.from;
  if (!from || typeof from.pathname !== "string" || !from.pathname.startsWith("/")) {
    return "/dashboard";
  }
  return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
}

export default function RegisterPage() {
  const { register } = useAuth();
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

    const nextErrors = validateRegisterForm(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError("");
      const firstInvalid = ["name", "email", "password", "confirmPassword"].find(
        (field) => nextErrors[field],
      );
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError("");

    try {
      await register({
        name: normalizedName(values.name),
        email: normalizedEmail(values.email),
        password: values.password,
      });
      navigate(getRedirectTarget(location.state), { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.errors) setErrors(error.errors);
        setFormError(error.message);
      } else {
        setFormError("We couldn't create your account just now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Create your account"
      title={
        <>
          Begin with a <span className="italic text-terracotta">room.</span>
        </>
      }
      description="Create your SpaceCraft account to name your first design and keep every room idea in one considered place."
      image={heroInterior}
      imageAlt="Warm living room with a terracotta armchair, plaster walls and soft natural light"
      captionKicker="The studio"
      captionTitle="Every room begins as an idea."
      captionText="A quiet place to keep the plans you're dreaming up, ready whenever you are."
      footer={
        <p className="mt-8 font-sans text-sm leading-relaxed text-taupe">
          Already have an account?{" "}
          <Link
            to="/login"
            state={location.state}
            className="link-line font-semibold text-charcoal transition-colors duration-300 hover:text-terracotta"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-label="Create account">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-[0.86rem] leading-relaxed text-charcoal"
          >
            {formError}
          </div>
        )}

        <TextField
          id="name"
          name="name"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your full name"
          value={values.name}
          onChange={handleChange("name")}
          error={errors.name}
          maxLength={80}
          required
        />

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
          autoComplete="new-password"
          placeholder="Create a password"
          value={values.password}
          onChange={handleChange("password")}
          error={errors.password}
          hint={!errors.password ? "At least 8 characters with a letter and a number." : undefined}
          maxLength={128}
          required
        />

        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={values.confirmPassword}
          onChange={handleChange("confirmPassword")}
          error={errors.confirmPassword}
          maxLength={128}
          required
        />

        <div className="pt-2">
          <Button type="submit" loading={submitting} className="w-full">
            {submitting ? "Creating your account…" : "Create account"}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
