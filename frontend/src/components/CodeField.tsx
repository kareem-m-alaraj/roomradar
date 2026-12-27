import { CODE_LENGTH } from "../config";
import FormField from "./FormField";

type CodeFieldProps = {
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

// The code from the email. Everything except digits is dropped, such as a pasted space.
export default function CodeField({ value, onChange, error }: CodeFieldProps) {
  return (
    <FormField
      id="code"
      label={`${CODE_LENGTH}-digit code`}
      hint="Not there? Look in your spam folder too."
      error={error}
    >
      <input
        id="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        value={value}
        onChange={(event) =>
          onChange(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))
        }
        aria-invalid={error !== undefined}
        aria-describedby="code-error"
      />
    </FormField>
  );
}
