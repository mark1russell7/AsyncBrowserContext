import { ThemeToggle } from "@mark1russell7/site-pages/react";
import { classNames } from "@mark1russell7/text/class-names";
import { useEffect, useId, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router";
import { SearchButton } from "../search/Search";
import { useSections } from "./SectionsContext";
import styles from "./SectionLinks.module.css";

/**
 * The links to the sections (from the section list), the search and the theme button. They are the first part of `main`,
 * and they move with the page. The shared site bar (`site-bar` in `.github/site.json`) is the one bar at the top: it has
 * the name of the site and the link to the home.
 */
export function SectionLinks() {
    const sections = useSections().filter(section => section.path !== "/");
    const [open, setOpen] = useState(false);
    const listId = useId();
    const { pathname } = useLocation();
    const nav = useRef<HTMLElement>(null);
    const menuButton = useRef<HTMLButtonElement>(null);

    useEffect(() => { setOpen(false); }, [pathname]);

    // The open menu closes with the Escape key and with a click outside the navigation.
    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (event : KeyboardEvent) : void => {
            if (event.key !== "Escape") return;
            setOpen(false);
            menuButton.current?.focus();
        };
        const onPointerDown = (event : PointerEvent) : void => {
            if (event.target instanceof Node && nav.current?.contains(event.target)) return;
            setOpen(false);
        };
        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("pointerdown", onPointerDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [open]);

    return (
        <div className={styles["row"]}>
            <div className={styles["inner"]}>
                <nav ref={nav} className={styles["nav"]} aria-label="Main">
                    <button
                        ref={menuButton}
                        type="button"
                        className={styles["menuButton"]}
                        aria-expanded={open}
                        aria-controls={listId}
                        onClick={() => setOpen(value => !value)}
                    >
                        {open ? "Close the menu" : "Menu"}
                    </button>
                    <ul id={listId} className={styles["list"]} data-open={open ? "true" : undefined}>
                        {sections.map(section => (
                            <li key={section.id}>
                                <NavLink to={section.path} className={classNames(styles["link"])}>
                                    {section.label}
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className={styles["tools"]}>
                    <SearchButton />
                    <ThemeToggle />
                </div>
            </div>
        </div>
    );
}
