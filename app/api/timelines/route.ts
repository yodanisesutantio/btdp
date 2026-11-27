import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

interface UserSummary {
  uuid: string;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
}

function parseJsonField<T>(raw: unknown, fallback: T): T {
  if (!raw) return fallback;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

async function getUsersMap(userUuids: string[]) {
  const uniqueUuids = [...new Set(userUuids.filter(Boolean))];
  if (uniqueUuids.length === 0) return new Map<string, UserSummary>();

  const { data, error } = await supabase
    .from("users")
    .select("uuid, username, first_name, last_name")
    .in("uuid", uniqueUuids);

  if (error) {
    throw new Error(error.message);
  }

  return new Map((data ?? []).map((u) => [u.uuid, u]));
}

async function getEntitiesMap(
  rows: Array<{ entity_type: string; entity_uuid: string }>,
) {
  const noteUuids = [
    ...new Set(
      rows
        .filter((r) => r.entity_type === "notes_data")
        .map((r) => r.entity_uuid),
    ),
  ];
  const sheetUuids = [
    ...new Set(
      rows
        .filter((r) => r.entity_type === "sheets_data")
        .map((r) => r.entity_uuid),
    ),
  ];
  const taskUuids = [
    ...new Set(
      rows
        .filter(
          (r) =>
            r.entity_type === "tasks_board_items_data" ||
            r.entity_type === "tasks_board_items_assignee_data",
        )
        .map((r) => r.entity_uuid),
    ),
  ];

  const [notesRes, sheetsRes, tasksRes] = await Promise.all([
    noteUuids.length > 0
      ? supabase
          .from("notes_data")
          .select("uuid, title, slug, public, archive, deleted_at")
          .in("uuid", noteUuids)
      : Promise.resolve({ data: [], error: null }),
    sheetUuids.length > 0
      ? supabase
          .from("sheets_data")
          .select("uuid, title, slug, public, archive, deleted_at")
          .in("uuid", sheetUuids)
      : Promise.resolve({ data: [], error: null }),
    taskUuids.length > 0
      ? supabase
          .from("tasks_board_items_data")
          .select(
            "uuid, key, title, priority, board_uuid, state_uuid, deleted_at",
          )
          .in("uuid", taskUuids)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (notesRes.error) throw new Error(notesRes.error.message);
  if (sheetsRes.error) throw new Error(sheetsRes.error.message);
  if (tasksRes.error) throw new Error(tasksRes.error.message);

  // Batch fetch states using the plain state_uuid connector
  const stateUuids = [
    ...new Set(
      (tasksRes.data ?? [])
        .map((t) => t.state_uuid)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const statesRes =
    stateUuids.length > 0
      ? await supabase
          .from("tasks_board_states_data")
          .select("uuid, title, color")
          .in("uuid", stateUuids)
      : { data: [], error: null };

  if (statesRes.error) throw new Error(statesRes.error.message);

  const statesByUuid = new Map((statesRes.data ?? []).map((s) => [s.uuid, s]));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entitiesByUuid = new Map<string, any>();

  for (const note of notesRes.data ?? []) {
    entitiesByUuid.set(note.uuid, { ...note, _type: "notes_data" });
  }
  for (const sheet of sheetsRes.data ?? []) {
    entitiesByUuid.set(sheet.uuid, { ...sheet, _type: "sheets_data" });
  }
  for (const task of tasksRes.data ?? []) {
    entitiesByUuid.set(task.uuid, {
      ...task,
      state: task.state_uuid
        ? (statesByUuid.get(task.state_uuid) ?? null)
        : null,
      _type: "tasks_board_items_data",
    });
  }

  return entitiesByUuid;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    const workspaceUuid = searchParams.get("workspace_uuid");
    const entityType = searchParams.get("entity_type");
    const action = searchParams.get("action");
    const actorUuid = searchParams.get("actor_uuid");
    const currentUserUuid = searchParams.get("user_uuid");
    const limit = Math.min(Number(searchParams.get("limit") || 50), 100);

    let query = supabase
      .from("timelines_data")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (workspaceUuid) {
      query = query.eq("workspace_uuid", workspaceUuid);
    }
    if (entityType) {
      query = query.eq("entity_type", entityType);
    }
    if (action) {
      query = query.eq("action", action);
    }
    if (actorUuid) {
      query = query.eq("actor_uuid", actorUuid);
    }

    const { data: rows, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const timelineRows = rows ?? [];
    if (timelineRows.length === 0) {
      return NextResponse.json({ data: [] });
    }

    const timelineUuids = timelineRows.map((r) => r.uuid);

    const [commentsRes, reactionsRes, entitiesByUuid] = await Promise.all([
      supabase
        .from("timelines_comments_data")
        .select("*")
        .in("timeline_uuid", timelineUuids)
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
      supabase
        .from("timelines_reactions_data")
        .select("*")
        .in("timeline_uuid", timelineUuids)
        .eq("reaction_type", "like"),
      getEntitiesMap(timelineRows),
    ]);

    if (commentsRes.error) {
      return NextResponse.json(
        { error: commentsRes.error.message },
        { status: 400 },
      );
    }
    if (reactionsRes.error) {
      return NextResponse.json(
        { error: reactionsRes.error.message },
        { status: 400 },
      );
    }

    const commentsData = commentsRes.data ?? [];
    const reactionsData = reactionsRes.data ?? [];

    const usersByUuid = await getUsersMap([
      ...timelineRows.map((r) => r.actor_uuid),
      ...commentsData.map((c) => c.user_uuid),
    ]);

    const commentsByTimeline = new Map<
      string,
      Array<{
        uuid: string;
        content: string;
        created_at: string;
        user: UserSummary | null;
      }>
    >();

    for (const c of commentsData) {
      const list = commentsByTimeline.get(c.timeline_uuid) ?? [];
      list.push({
        uuid: c.uuid,
        content: c.content,
        created_at: c.created_at,
        user: usersByUuid.get(c.user_uuid) ?? null,
      });
      commentsByTimeline.set(c.timeline_uuid, list);
    }

    const likesByTimeline = new Map<
      string,
      { count: number; likedByMe: boolean }
    >();

    for (const rx of reactionsData) {
      const entry = likesByTimeline.get(rx.timeline_uuid) ?? {
        count: 0,
        likedByMe: false,
      };
      entry.count += 1;
      if (currentUserUuid && rx.user_uuid === currentUserUuid) {
        entry.likedByMe = true;
      }
      likesByTimeline.set(rx.timeline_uuid, entry);
    }

    const parsedData = timelineRows.map((row) => {
      const metadata = parseJsonField<Record<string, unknown>>(
        row.metadata,
        {},
      );
      const comments = commentsByTimeline.get(row.uuid) ?? [];
      const likes = likesByTimeline.get(row.uuid) ?? {
        count: 0,
        likedByMe: false,
      };

      return {
        ...row,
        metadata,
        actor: row.actor_uuid
          ? (usersByUuid.get(row.actor_uuid) ?? null)
          : null,
        entity: entitiesByUuid.get(row.entity_uuid) ?? null,
        comments,
        metrics: {
          replies: comments.length,
          likes: likes.count,
        },
        liked_by_me: likes.likedByMe,
      };
    });

    return NextResponse.json({ data: parsedData });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { timeline_uuid, user_uuid, content } = body;

    if (!timeline_uuid || !user_uuid || !content?.trim()) {
      return NextResponse.json(
        { error: "timeline_uuid, user_uuid, and content are required" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("timelines_comments_data")
      .insert({
        timeline_uuid,
        user_uuid,
        content: content.trim(),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const usersByUuid = await getUsersMap([user_uuid]);

    return NextResponse.json({
      data: {
        ...data,
        user: usersByUuid.get(user_uuid) ?? null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { timeline_uuid, user_uuid, liked } = body;

    if (!timeline_uuid || !user_uuid || typeof liked !== "boolean") {
      return NextResponse.json(
        { error: "timeline_uuid, user_uuid, and liked are required" },
        { status: 400 },
      );
    }

    if (liked) {
      const { error } = await supabase.from("timelines_reactions_data").upsert(
        {
          timeline_uuid,
          user_uuid,
          reaction_type: "like",
        },
        { onConflict: "timeline_uuid,user_uuid,reaction_type" },
      );

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      const { error } = await supabase
        .from("timelines_reactions_data")
        .delete()
        .eq("timeline_uuid", timeline_uuid)
        .eq("user_uuid", user_uuid)
        .eq("reaction_type", "like");

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    return NextResponse.json({ data: { timeline_uuid, liked } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
