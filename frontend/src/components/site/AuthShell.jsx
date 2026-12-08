/** Kerangka bersama untuk halaman daftar dan masuk. */
export const inputClass =
  "h-11 w-full rounded-xl border border-border bg-card px-4 text-sm text-foreground outline-none ring-ring/40 placeholder:text-muted-foreground focus:ring-2";

export const buttonClass =
  "inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-glow disabled:cursor-not-allowed disabled:opacity-60";

export const linkButtonClass =
  "text-sm font-semibold text-primary underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-60";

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
