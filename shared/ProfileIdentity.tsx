import type { Component } from "solid-js";
import { avatarFallback, profilePrefix, type ProfileView } from "./bsky";

export const ProfileIdentity: Component<{
    profile: Pick<ProfileView, "avatar" | "displayName" | "handle">;
    href?: string;
}> = (props) => (
    <>
        <img src={props.profile.avatar || avatarFallback} alt="" class="avatar-inline" />
        <a href={props.href ?? `${profilePrefix}${props.profile.handle}`}>
            {props.profile.displayName || props.profile.handle}
        </a>{" "}
        <span class="handle">@{props.profile.handle}</span>
    </>
);
