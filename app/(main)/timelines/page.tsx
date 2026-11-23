"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CommentItem,
  SocialTimelineCard,
  WorkItemAttachment,
} from "@/components/app-social-timeline";
import { PageTitleSections, SectionsWrapper } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { Funnel, RefreshCw } from "lucide-react";
import { useWorkspace } from "@/hooks/workspace-context";
import { toast } from "sonner";

interface ApiUser {
  uuid: string;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
}

interface ApiTimelineItem {
  uuid: string;
  action: string;
  entity_type: string;
  entity_uuid: string;
  summary: string;
  created_at: string;
  metadata: {
    key?: string;
    slug?: string;
    title?: string;
    status?: string;
    priority?: string;
  };
  actor: ApiUser | null;
  entity: {
    uuid: string;
    key?: string;
    title?: string;
    slug?: string;
    priority?: string;
    deleted_at?: string | null;
    state?: { title?: string } | null;
  } | null;
  comments: Array<{
    uuid: string;
    content: string;
    created_at: string;
    user: ApiUser | null;
  }>;
  metrics: {
    replies: number;
    likes: number;
  };
  liked_by_me: boolean;
}

function formatUserDisplay(user?: ApiUser | null) {
  const fullName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const name = fullName || user?.username || "Team Member";
  const handle = user?.username
    ? `@${user.username}`
    : `@${name.toLowerCase().replace(/\s+/g, ".")}`;
  const initials =
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "TM";

  return { name, handle, initials };
}

function parseUtcTimestamp(isoString: string): Date {
  const normalized = isoString.trim().replace(" ", "T");
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);
  return new Date(hasTimezone ? normalized : `${normalized}Z`);
}

function formatTimestamp(isoString: string): string {
  const date = parseUtcTimestamp(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) {
    return "Just now";
  }

  if (diffMinutes < 60) {
    return `${diffMinutes} ${diffMinutes === 1 ? "minute" : "minutes"} ago`;
  }

  if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  }

  if (diffDays <= 2) {
    return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`;
  }

  const isSameYear = date.getFullYear() === now.getFullYear();

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(isSameYear ? {} : { year: "numeric" }),
  });
}

export default function TimelinesPage() {
  const [timelines, setTimelines] = useState<ApiTimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedWorkspace } = useWorkspace();

  const workspaceUuid = selectedWorkspace?.uuid;
  const user = localStorage.getItem("user");
  const userObj = user ? JSON.parse(user) : null;
  const currentUserUuid = userObj.uuid;

  const fetchTimelines = useCallback(async () => {
    setLoading(true);

    try {
      if (userObj?.username !== "administrator" && !workspaceUuid) {
        toast.error("Please select a workspace first!", {
          description: "You must select a workspace to view its timelines.",
          position: "top-right",
        });
        return;
      }

      const params = new URLSearchParams();
      if (currentUserUuid) params.set("user_uuid", currentUserUuid);
      if (workspaceUuid) params.set("workspace_uuid", workspaceUuid);

      const res = await fetch(`/api/timelines?${params.toString()}`);
      const json = await res.json();

      if (!res.ok) {
        toast.error("Operation Failed!", {
          description: json.error,
          position: "top-right",
        });
        console.error(json.error);
        return;
      }

      setTimelines(json.data ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [currentUserUuid, workspaceUuid, userObj?.username]);

  useEffect(() => {
    fetchTimelines();
  }, [fetchTimelines]);

  const handleToggleLike = async (timelineUuid: string, liked: boolean) => {
    const res = await fetch("/api/timelines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timeline_uuid: timelineUuid,
        user_uuid: currentUserUuid,
        liked,
      }),
    });

    if (!res.ok) {
      throw new Error("Failed to toggle like");
    }
  };

  const handleAddComment = async (timelineUuid: string, content: string) => {
    const res = await fetch("/api/timelines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timeline_uuid: timelineUuid,
        user_uuid: currentUserUuid,
        content,
      }),
    });

    if (!res.ok) {
      throw new Error("Failed to post comment");
    }
  };

  const handleWorkItemClick = (item: WorkItemAttachment) => {
    const itemId = item.uuid;
    let url = `/tasks-board/board/detail?q=${itemId}`;

    if (item.entityType === "notes_data") {
      url = `/notes/editor?q=${item.slug ?? ""}&id=${itemId}`;
    } else if (item.entityType === "sheets_data") {
      url = `/sheets/editor?q=${item.slug ?? ""}&id=${itemId}`;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="flex flex-col gap-4 w-full items-center justify-center font-sans pb-8">
      <PageTitleSections
        pageTitle="Welcome to Timelines!"
        pageDescription="Check out what the others has been doing!"
      />

      <SectionsWrapper className="!py-0">
        <div className="flex justify-end gap-3 w-full mb-2">
          <Button
            onClick={() => {}}
            size="sm"
            className="cursor-pointer"
            variant="outline"
          >
            <Funnel /> Filters
          </Button>
          <Button
            onClick={fetchTimelines}
            disabled={loading}
            size="sm"
            className="cursor-pointer"
            variant="outline"
          >
            <RefreshCw className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing..." : "Reload Timelines"}
          </Button>
        </div>

        <div className="flex flex-col gap-4 w-full">
          {!loading && timelines.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No timeline activity yet.
            </p>
          ) : (
            timelines.map((item) => {
              const mappedComments: CommentItem[] = item.comments.map((c) => ({
                id: c.uuid,
                author: formatUserDisplay(c.user),
                timestamp: formatTimestamp(c.created_at),
                content: c.content,
              }));

              const liveTitle =
                item.entity?.title || item.metadata.title || "Untitled";
              const liveSlug = item.entity?.slug || item.metadata.slug;
              const liveKey =
                item.entity?.key ||
                item.metadata.key ||
                (item.entity_type === "notes_data" ? "NOTE" : "ITEM");
              const liveStatus =
                item.entity?.state?.title || item.metadata.status;
              const livePriority =
                item.entity?.priority || item.metadata.priority;

              return (
                <SocialTimelineCard
                  key={item.uuid}
                  timelineUuid={item.uuid}
                  author={formatUserDisplay(item.actor)}
                  timestamp={formatTimestamp(item.created_at)}
                  content={item.summary}
                  workItem={{
                    id: item.entity_uuid,
                    uuid: item.entity_uuid,
                    key: liveKey,
                    title: liveTitle,
                    entityType: item.entity_type,
                    slug: liveSlug,
                    status: liveStatus,
                    priority: livePriority,
                  }}
                  metrics={item.metrics}
                  initialLiked={item.liked_by_me}
                  initialComments={mappedComments}
                  onToggleLike={handleToggleLike}
                  onAddComment={handleAddComment}
                  onWorkItemClick={handleWorkItemClick}
                />
              );
            })
          )}
        </div>
      </SectionsWrapper>
    </div>
  );
}
