import { ok } from "@atcute/client";
import { isActorIdentifier, isDid, isRecordKey } from "@atcute/lexicons/syntax";
import { cleanHandle, getAllFollows, getLatestListItemAt, getProfile, rpc } from "../../shared/bsky";

const listCollection = "app.bsky.graph.list";

export function parseListLink(value: string) {
    const input = value.trim();
    const url = URL.parse(input);
    const parts = input.startsWith("at://")
        ? /^at:\/\/([^/]+)\/app\.bsky\.graph\.list\/([^/]+)$/.exec(input)
        : url?.origin === "https://bsky.app" && !url.username && !url.password
        ? /^\/profile\/([^/]+)\/lists\/([^/]+)\/?$/.exec(url.pathname)
        : null;
    const owner = parts && decodeURIComponent(parts[1]);
    const key = parts && decodeURIComponent(parts[2]);
    if (!isActorIdentifier(owner) || !isRecordKey(key)) {
        throw new Error("Enter a Bluesky list URL or an AT URI for a list.");
    }
    return { owner, key };
}

export async function findListOverlap(
    handle: string,
    link: string,
    onProgress: (progress: { follows?: number; listItems?: number; }) => void,
    signal: AbortSignal,
) {
    const actor = cleanHandle(handle);
    const { owner, key } = parseListLink(link);
    const profileRequest = getProfile(actor, signal);
    const ownerProfileRequest = isDid(owner) ? undefined : owner === actor ? profileRequest : getProfile(owner, signal);
    const listDid = ownerProfileRequest ? ownerProfileRequest.then(({ did }) => did) : Promise.resolve(owner);
    const followsRequest = profileRequest.then(({ did }) =>
        getAllFollows(did, ({ current }) => onProgress({ follows: current }), signal)
    );
    const firstPageRequest = listDid.then((did) => ok(rpc.get("app.bsky.graph.getList", {
        params: { list: `at://${did}/${listCollection}/${key}`, limit: 100 },
        signal,
    })));

    const creatorRequest = Promise.all([firstPageRequest, profileRequest, ownerProfileRequest]).then(
        ([{ list }, profile, ownerProfile]) => {
            const did = list.creator.did;
            if (did === profile.did) return profile;
            if (did === ownerProfile?.did) return ownerProfile;
            return getProfile(did, signal);
        },
    );
    const [profile, follows, firstPage, creator] = await Promise.all([
        profileRequest,
        followsRequest,
        firstPageRequest,
        creatorRequest,
    ]);
    const list = firstPage.list;
    const matches = new Map<string, (typeof firstPage.items)[number]["subject"]>();
    const seenCursors = new Set<string>();
    let page = firstPage;
    let listItems = 0;
    while (true) {
        for (const { subject } of page.items) {
            if (follows.has(subject.did)) matches.set(subject.did, subject);
        }
        listItems += page.items.length;
        onProgress({ listItems });
        const cursor = page.cursor;
        if (!cursor || matches.size === follows.size) break;
        if (seenCursors.has(cursor)) throw new Error("Bluesky returned a repeated list page cursor.");
        seenCursors.add(cursor);
        page = await ok(rpc.get("app.bsky.graph.getList", {
            params: { list: list.uri, limit: 100, cursor },
            signal,
        }));
    }

    return {
        profile,
        list: { ...list, url: `https://bsky.app/profile/${creator.did}/lists/${key}` },
        creator,
        latestItemAt: getLatestListItemAt(firstPage.items),
        followsCount: follows.size,
        matches: [...matches.values()].sort((a, b) => a.handle.localeCompare(b.handle)),
    };
}
