import { type Component, Show } from "solid-js";
import { avatarFallback, isEngagementHacker, profilePrefix, type ProfileViewDetailed } from "./bsky";
import { RichText } from "./RichText";

function formatDate(value: string) {
    return new Date(value).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export const ListDetails: Component<{
    list: { url: string; name: string; description?: string; };
    creator: ProfileViewDetailed;
    listItemCount?: number;
    latestItemAt?: string;
    labels?: readonly { val: string; }[];
    addedAt?: string;
    addedHandle?: string;
}> = (props) => (
    <div>
        <a href={props.list.url}>{props.list.name}</a> by{" "}
        <img src={props.creator.avatar || avatarFallback} alt="" class="avatar-inline" />
        <a href={`${profilePrefix}${props.creator.handle}`}>{props.creator.handle}</a>
        <Show when={props.creator.followersCount != null}>
            {" "}
            <span class="follower-count">({props.creator.followersCount?.toLocaleString()} followers)</span>
        </Show>
        <Show when={isEngagementHacker(props.creator)}>
            {" "}
            <span class="hacker-badge" title="Suspected engagement hacker (following 10k+ with high follow ratio)">
                ⚠️
            </span>
        </Show>
        <Show when={props.labels?.some((label) => label.val === "!hide")}>
            {" "}
            <span class="hidden-badge" title="This list is hidden by Bluesky's moderation">
                🚫 Hidden by Bluesky
            </span>
        </Show>
        <div class="list-meta">
            <Show when={props.listItemCount != null}>
                <span>{props.listItemCount?.toLocaleString()} members</span>
            </Show>
            <Show when={props.latestItemAt}>
                {(date) => <span>last updated {formatDate(date())}</span>}
            </Show>
            <Show when={props.addedAt}>
                {(date) => (
                    <span>{props.addedHandle ? `@${props.addedHandle}` : "user"} added {formatDate(date())}</span>
                )}
            </Show>
        </div>
        <Show when={props.list.description}>
            {(description) => (
                <p>
                    <RichText text={description()} />
                </p>
            )}
        </Show>
    </div>
);
