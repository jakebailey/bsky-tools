import "water.css/out/dark.min.css";
import "../shared.css";

import { createRouter, hashHistory } from "@solidjs/router";
import { render } from "@solidjs/web";
import { type Component, Errored } from "solid-js";

export function mountTool(path: string, page: Component) {
    const root = document.getElementById("root");
    if (!(root instanceof HTMLElement)) throw new Error("Root element not found.");

    const Router = createRouter({ history: hashHistory(), routes: [{ path, component: page }] });
    render(
        () => (
            <Errored
                fallback={(error) => (
                    <div class="error" role="alert">
                        <h1>Something went wrong</h1>
                        <p>{String(error())}</p>
                    </div>
                )}
            >
                <Router>{(props) => <>{props.children}</>}</Router>
            </Errored>
        ),
        root,
    );
}

export const ToolsBackLink: Component = () => <a href=".." class="back-link" rel="external">← Bluesky Tools</a>;
