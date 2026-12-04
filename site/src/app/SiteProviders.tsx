import { ContentRegistryProvider, PreferenceStoreProvider, ThemeProvider, type PreferenceStore } from "@mark1russell7/site-pages/react";
import type { ReactNode } from "react";
import type { ContentRegistry } from "../content/types";
import { DataSourceProvider } from "../data/DataSourceContext";
import type { SiteDataSource } from "../data/source";
import type { SiteSection } from "./section-types";
import { SectionsProvider } from "./SectionsContext";
import { THEME_STORAGE_KEY } from "./site";

/** Everything that the components get from outside. Tests give their own values. */
export type SiteServices = {
    sections : readonly SiteSection[];
    content : ContentRegistry;
    data : SiteDataSource;
    preferences : PreferenceStore;
};

export function SiteProviders({ services, children } : { services : SiteServices; children : ReactNode }) {
    return (
        <PreferenceStoreProvider store={services.preferences}>
            <ThemeProvider store={services.preferences} storageKey={THEME_STORAGE_KEY}>
                <SectionsProvider sections={services.sections}>
                    <ContentRegistryProvider registry={services.content}>
                        <DataSourceProvider source={services.data}>
                            {children}
                        </DataSourceProvider>
                    </ContentRegistryProvider>
                </SectionsProvider>
            </ThemeProvider>
        </PreferenceStoreProvider>
    );
}
