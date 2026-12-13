/**
 * Stand-in for next/link, used only by the tests and the standalone local
 * preview (intake-preview/index.html). Links inside the page ("#...") work;
 * links to app routes do nothing, because the preview has no app behind it.
 */
import type { AnchorHTMLAttributes, ReactNode } from "react";

export default function Link({
  href,
  children,
  ...rest
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
}) {
  if (href.startsWith("#")) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <a
      href="#"
      data-app-link={href}
      title="Not available in the local sample"
      onClick={(event) => event.preventDefault()}
      {...rest}
    >
      {children}
    </a>
  );
}
