import "water.css/out/dark.min.css";
import "../../shared.css";

import { createRouter, hashHistory, useNavigate, useSearchParams } from "@solidjs/router";
import { type Component, createEffect, createSignal, Errored, For, Match, onCleanup, Show, Switch } from "solid-js";
import { avatarFallback, cleanHandle, profilePrefix } from "../../shared/bsky";
import { HandleInput } from "../../shared/HandleInput";
import { ProfileCard } from "../../shared/ProfileCard";
import { findListOverlap, parseListLink } from "./apis";

type State =
    | { status: "idle"; }
    | { status: "loading"; follows: number; listItems: number; }
    | { status: "done"; result: Awaited<ReturnType<typeof findListOverlap>>; }
    | { status: "error"; message: string; };

const Page: Component = () => {
    const navigate = useNavigate();
    const [params] = useSearchParams<{ user: string; list: string; }>();
    const [state, setState] = createSignal<State>({ status: "idle" });
    const user = () => typeof params.user === "string" ? params.user : "";
    const list = () => typeof params.list === "string" ? params.list : "";
    let controller: AbortController | undefined;
    onCleanup(() => controller?.abort());

    async function checkOverlap(handle: string, link: string) {
        controller?.abort();
        const scan = new AbortController();
        controller = scan;
        const { signal } = scan;
        setState({ status: "loading", follows: 0, listItems: 0 });
        try {
            const result = await findListOverlap(handle, link, (progress) => {
                if (signal.aborted) return;
                setState((previous) => previous.status === "loading" ? { ...previous, ...progress } : previous);
            }, signal);
            if (!signal.aborted) setState({ status: "done", result });
        } catch (error) {
            if (signal.aborted) return;
            scan.abort();
            setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
        }
    }

    createEffect(() => [user(), list()] as const, ([handle, link]) => {
        if (handle && link) {
            void checkOverlap(handle, link);
        } else {
            controller?.abort();
            setState({ status: "idle" });
        }
    });

    return (
        <div>
            <a href=".." class="back-link" rel="external">← Bluesky Tools</a>
            <h1>List Overlap</h1>
            <p class="subtitle">Find accounts a Bluesky user follows that appear on a list</p>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    try {
                        const handle = cleanHandle(String(data.get("handle") ?? ""));
                        const link = String(data.get("list") ?? "").trim();
                        parseListLink(link);
                        if (handle === user() && link === list()) {
                            void checkOverlap(handle, link);
                        } else {
                            navigate(`/?${new URLSearchParams({ user: handle, list: link })}`);
                        }
                    } catch (error) {
                        controller?.abort();
                        setState({ status: "error", message: error instanceof Error ? error.message : String(error) });
                    }
                }}
            >
                <label for="list">Bluesky list URL</label>
                <div class="input-row">
                    <input
                        id="list"
                        name="list"
                        type="text"
                        placeholder="https://bsky.app/profile/…/lists/…"
                        value={list()}
                    />
                </div>
                <label for="handle">Bluesky username</label>
                <div class="input-row">
                    <HandleInput id="handle" name="handle" placeholder="Handle, DID, or profile link" value={user()} />
                    <button type="submit">Check list</button>
                </div>
            </form>

            <Switch>
                <Match when={state().status === "loading"}>
                    {(() => {
                        const loading = () => state() as Extract<State, { status: "loading"; }>;
                        return (
                            <p class="progress" role="status">
                                Checking list… {loading().follows.toLocaleString()} follows loaded,{" "}
                                {loading().listItems.toLocaleString()} list entries checked
                            </p>
                        );
                    })()}
                </Match>
                <Match when={state().status === "error"}>
                    <p class="error" role="alert">{(state() as Extract<State, { status: "error"; }>).message}</p>
                </Match>
                <Match when={state().status === "done"}>
                    {(() => {
                        const result = () => (state() as Extract<State, { status: "done"; }>).result;
                        return (
                            <>
                                <ProfileCard profile={result().profile} />
                                <h2>
                                    <a href={result().listUrl}>{result().list.name}</a>
                                </h2>
                                <p>
                                    {result().matches.length.toLocaleString()} of{" "}
                                    {result().followsCount.toLocaleString()} followed accounts appear on this list.
                                </p>
                                <Show when={result().matches.length > 0}>
                                    <ul class="profile-list">
                                        <For each={result().matches}>
                                            {(profile) => (
                                                <li class="profile-item">
                                                    <img
                                                        src={profile.avatar || avatarFallback}
                                                        alt=""
                                                        class="avatar-inline"
                                                    />
                                                    <a href={`${profilePrefix}${profile.did}`}>
                                                        {profile.displayName || profile.handle}
                                                    </a>{" "}
                                                    <span class="handle">@{profile.handle}</span>
                                                </li>
                                            )}
                                        </For>
                                    </ul>
                                </Show>
                            </>
                        );
                    })()}
                </Match>
            </Switch>

            <p class="footer">This site queries the Bluesky API directly in your browser. No data is stored.</p>
        </div>
    );
};

const Router = createRouter({ history: hashHistory(), routes: [{ path: "/", component: Page }] });

const App: Component = () => (
    <Errored fallback={(error) => <p class="error" role="alert">{String(error())}</p>}>
        <Router>{(props) => <>{props.children}</>}</Router>
    </Errored>
);

export default App;
