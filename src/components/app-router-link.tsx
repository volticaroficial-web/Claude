import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent, type ReactNode } from "react";

type AppLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children?: ReactNode;
};

/** Compatibilidade de assinatura para componentes antigos, usando somente o roteador principal. */
export function Link({ href, onClick, target, children, ...props }: AppLinkProps) {
  const router = useRouter();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      target === "_blank" ||
      /^https?:\/\//.test(href)
    ) return;
    event.preventDefault();
    void router.navigate({ href });
  }

  return <a href={href} target={target} onClick={handleClick} {...props}>{children}</a>;
}

export function useLocation(): [string, (href: string) => void] {
  const router = useRouter();
  const routedLocation = useRouterState({ select: (state) => state.location.pathname });
  const [location, setLocation] = useState("/");
  useEffect(() => setLocation(routedLocation), [routedLocation]);
  return [location, (href: string) => { void router.navigate({ href }); }];
}