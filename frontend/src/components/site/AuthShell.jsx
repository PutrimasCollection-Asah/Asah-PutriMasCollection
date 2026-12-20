import { useId, useState } from "react";
import { Icon } from "@/components/site/Icon";

/** Kerangka bersama untuk halaman daftar dan masuk. */
export const inputClass =
  "h-11 w-full rounded-xl border border-border bg-card px-4 text-sm text-foreground outline-none ring-ring/40 placeholder:text-muted-foreground focus:ring-2";

export const buttonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-glow disabled:cursor-not-allowed disabled:opacity-60";

export const linkButtonClass =
  "text-sm font-semibold text-primary link-underline disabled:cursor-not-allowed disabled:opacity-60";

export function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto max-w-md">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 text-[28px] font-bold leading-tight md:text-[32px]">{title}</h1>
        {description && <p className="mt-2 text-muted-foreground">{description}</p>}
        <div className="surface-card mt-6 p-5 md:p-6">{children}</div>
        {footer && <p className="mt-4 text-center text-sm text-muted-foreground">{footer}</p>}
      </div>
    </div>
  );
}

/** Label yang membungkus input, jadi nama aksesibelnya otomatis terhubung. */
export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground">{label}</span>
      {children}
    </label>
  );
}

export function PasswordField({ autoComplete, value, onChange, maxLength, hint }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const action = visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi";

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-foreground">
        Kata sandi
      </label>
      <div className="relative">
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          maxLength={maxLength}
          aria-describedby={hint ? id + "-hint" : undefined}
          className={inputClass + " pr-14 [&::-ms-reveal]:hidden"}
          value={value}
          onChange={onChange}
          required
        />
        <button
          type="button"
          aria-controls={id}
          aria-label={action}
          title={action}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-muted-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon name={visible ? "visibility_off" : "visibility"} />
        </button>
      </div>
      {hint && (
        <p id={id + "-hint"} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
