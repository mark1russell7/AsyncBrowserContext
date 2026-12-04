import { SiteLinkProvider, type SiteLinkProps } from "@mark1russell7/site-pages/react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

/** This component is a router link for the parts of the React kit of site-pages. */
function RouterLink({ href, ...rest } : SiteLinkProps) {
    return <Link to={href} {...rest} />;
}

/**
 * This component gives the router links and the path of the page to the parts of the React kit. The build writes each
 * page as `x/index.html` too, so the path can have a slash at the end. The sidebar of the kit marks the page also then.
 */
export function RouterSiteLinks({ children } : { children : ReactNode }) {
    const { pathname } = useLocation();
    return <SiteLinkProvider link={RouterLink} path={pathname}>{children}</SiteLinkProvider>;
}
