"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Plate, usePlateEditor } from "platejs/react";
import { Editor, EditorContainer } from "@/components/ui/editor";
import { EditorKit } from "@/components/editor/editor-kit";
import {
  emptyTasksBoard,
  priorityData,
  TasksBoardData,
  TasksItem,
} from "../page";
import { ButtonGroup } from "@/components/ui/button-group";
import { Button } from "@/components/ui/button";
import {
  Archive,
  CalendarCheck2,
  CalendarClock,
  Check,
  ChevronDown,
  Ellipsis,
  ExternalLink,
  Kanban,
  ListChecks,
  Maximize2,
  Minimize2,
  MoveRight,
  PanelLeftClose,
  PanelRightClose,
  Plus,
  Tags,
  Trash2,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useWorkspace } from "@/hooks/workspace-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TaskDateButton } from "@/components/app-date-task";
import { FieldLabel, FieldSet } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getContributorInitials, getContributorName } from "@/lib/helper";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function TasksBoardPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <TasksBoardPageInnerContent />
    </Suspense>
  );
}

function TasksBoardPageInnerContent() {
  const searchParams = useSearchParams();
  const uuid = searchParams.get("id");

  const [stateLoading, setStateLoading] = useState<Record<string, boolean>>({});
  const [stateLoadingMore, setStateLoadingMore] = useState<
    Record<string, boolean>
  >({});
  const [stateHasMore, setStateHasMore] = useState<Record<string, boolean>>({});
  const [stateCursors, setStateCursors] = useState<
    Record<
      string,
      {
        created_at: string;
        uuid: string;
      } | null
    >
  >({});
  const [stateTaskCounts, setStateTaskCounts] = useState<
    Record<string, number>
  >({});
  const stateScrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const loadMoreRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const { selectedWorkspace } = useWorkspace();
  const [taskBoard, setTaskBoard] = useState<TasksBoardData | null>(
    emptyTasksBoard,
  );
  const [taskTitle, setTaskTitle] = useState("");

  const user = localStorage.getItem("user");
  const userObj = user ? JSON.parse(user) : null;

  const workspaceUuid = selectedWorkspace?.uuid;

  const [contributors, setContributors] = useState<
    {
      uuid: string;
      username?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      role?: string | null;
    }[]
  >([]);

  useEffect(() => {
    if (!workspaceUuid) return;

    const fetchContributors = async () => {
      try {
        const res = await fetch(
          `/api/workspaces/contributors?q=${workspaceUuid}`,
        );

        const json = await res.json();

        if (!res.ok) {
          throw new Error(
            json?.error ?? "Failed to fetch workspace contributors",
          );
        }

        setContributors(json.data ?? []);
      } catch (err) {
        console.error(err);
      }
    };

    fetchContributors();
  }, [workspaceUuid]);

  const editor = usePlateEditor({
    plugins: EditorKit,
  });

  const fetchTaskBoard = async () => {
    try {
      const res = await fetch(`/api/tasks-board?id=${uuid}`);
      const json = await res.json();

      if (json?.data) {
        setTaskBoard({
          ...json.data,
          states:
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            json.data.states?.map((state: any) => ({
              ...state,
              taskItem: [],
            })) ?? [],
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!uuid) return;

    fetchTaskBoard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid]);

  const fetchTaskItems = async (stateUuid: string, loadMore = false) => {
    if (!taskBoard?.uuid) return;

    if (loadMore) {
      if (stateLoadingMore[stateUuid] || stateHasMore[stateUuid] === false) {
        return;
      }

      setStateLoadingMore((prev) => ({
        ...prev,
        [stateUuid]: true,
      }));
    } else {
      setStateLoading((prev) => ({
        ...prev,
        [stateUuid]: true,
      }));
    }

    try {
      const params = new URLSearchParams({
        uuid: stateUuid,
        board_uuid: taskBoard.uuid,
        limit: "10",
      });

      if (loadMore) {
        const cursor = stateCursors[stateUuid];

        if (cursor) {
          params.set("cursor_created_at", cursor.created_at);
          params.set("cursor_uuid", cursor.uuid);
        }
      }

      const res = await fetch(`/api/tasks-board/states?${params.toString()}`);

      if (!res.ok) {
        throw new Error("Failed to fetch task items");
      }

      const json = await res.json();

      setTaskBoard((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          states:
            prev.states?.map((state) =>
              state.uuid === stateUuid
                ? {
                    ...state,
                    taskItem: loadMore
                      ? [...(state.taskItem ?? []), ...(json.data ?? [])]
                      : (json.data ?? []),
                  }
                : state,
            ) ?? [],
        };
      });

      setStateHasMore((prev) => ({
        ...prev,
        [stateUuid]: json.hasMore ?? false,
      }));

      setStateTaskCounts((prev) => ({
        ...prev,
        [stateUuid]: json.total ?? 0,
      }));

      setStateCursors((prev) => ({
        ...prev,
        [stateUuid]: json.nextCursor ?? null,
      }));
    } catch (err) {
      console.error(err);
    } finally {
      if (loadMore) {
        setStateLoadingMore((prev) => ({
          ...prev,
          [stateUuid]: false,
        }));
      } else {
        setStateLoading((prev) => ({
          ...prev,
          [stateUuid]: false,
        }));
      }
    }
  };

  useEffect(() => {
    if (!taskBoard?.states?.length) return;

    taskBoard.states.forEach((state) => {
      if (state.uuid) {
        fetchTaskItems(state.uuid);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskBoard?.states?.length]);

  const createTaskItem = async (stateUuid: string) => {
    if (!workspaceUuid || !uuid) return;

    try {
      const res = await fetch("/api/tasks-board/items", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workspace_uuid: workspaceUuid,
          board_uuid: uuid,
          state_uuid: stateUuid,
          title: "",
          content: [],
          priority: "none",
          start_date: null,
          end_date: null,
          labels: [],
          created_by: userObj?.uuid ?? null,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error ?? "Failed to create task");
      }

      const newTask = json.data;

      setTaskBoard((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          states:
            prev.states?.map((state) =>
              state.uuid === stateUuid
                ? {
                    ...state,
                    taskItem: [newTask, ...(state.taskItem ?? [])],
                  }
                : state,
            ) ?? [],
        };
      });

      setSelectedTaskUuid(newTask.uuid);
      setOpen(true);
    } catch (err) {
      console.error(err);
    }
  };

  const updateTaskItem = async (
    taskUuid: string,
    data: Partial<TasksItem> & {
      assignee_uuids?: string[];
    },
  ) => {
    try {
      const res = await fetch("/api/tasks-board/items", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          uuid: taskUuid,
          ...data,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error ?? "Failed to update task");
      }

      const updatedItem = json.data;

      setTaskBoard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          states:
            prev.states?.map((state) => ({
              ...state,
              taskItem:
                state.taskItem?.map((item) =>
                  item.uuid === taskUuid ? { ...item, ...updatedItem } : item,
                ) ?? [],
            })) ?? [],
        };
      });

      return updatedItem;
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  const saveContentTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedContent = useRef<string>("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleTaskContentChange = (data: any) => {
    const json = JSON.stringify(data);

    if (json === lastSavedContent.current) return;

    setTaskBoard((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        states:
          prev.states?.map((state) => ({
            ...state,
            taskItem:
              state.taskItem?.map((task) =>
                task.uuid === selectedTask?.uuid
                  ? { ...task, content: data }
                  : task,
              ) ?? [],
          })) ?? [],
      };
    });

    if (!selectedTask?.uuid) return;

    if (saveContentTimeout.current) {
      clearTimeout(saveContentTimeout.current);
    }

    saveContentTimeout.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/tasks-board/items", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            uuid: selectedTask.uuid,
            content: data,
          }),
        });

        if (!res.ok) {
          throw new Error("Failed to save task content");
        }

        lastSavedContent.current = json;
      } catch (err) {
        console.error("Task content autosave failed:", err);
      }
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (saveContentTimeout.current) {
        clearTimeout(saveContentTimeout.current);
      }
    };
  }, []);

  const changeTaskState = async (taskUuid: string, stateUuid: string) => {
    const result = await updateTaskItem(taskUuid, {
      state_uuid: stateUuid,
    });

    if (!result) return;

    setTaskBoard((prev) => {
      if (!prev) return prev;

      const task = prev.states
        ?.flatMap((state) => state.taskItem ?? [])
        .find((item) => item.uuid === taskUuid);

      if (!task) return prev;

      const updatedTask = {
        ...task,
        state_uuid: stateUuid,
        state_name: result.state_name,
      };

      return {
        ...prev,
        states:
          prev.states?.map((state) => ({
            ...state,
            taskItem:
              state.uuid === stateUuid
                ? [
                    updatedTask,
                    ...(state.taskItem ?? []).filter(
                      (item) => item.uuid !== taskUuid,
                    ),
                  ]
                : (state.taskItem ?? []).filter(
                    (item) => item.uuid !== taskUuid,
                  ),
          })) ?? [],
      };
    });
  };

  const changeTaskPriority = async (taskUuid: string, priority: string) => {
    const result = await updateTaskItem(taskUuid, {
      priority,
    });

    if (!result) return;

    setTaskBoard((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        states:
          prev.states?.map((state) => ({
            ...state,
            taskItem: (state.taskItem ?? []).map((task) =>
              task.uuid === taskUuid
                ? {
                    ...task,
                    priority,
                  }
                : task,
            ),
          })) ?? [],
      };
    });
  };

  const changeTaskDate = async (
    taskUuid: string,
    field: "start_date" | "end_date",
    date: string,
  ) => {
    const result = await updateTaskItem(taskUuid, {
      [field]: date,
    });

    if (!result) return;

    setTaskBoard((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        states:
          prev.states?.map((state) => ({
            ...state,
            taskItem: (state.taskItem ?? []).map((task) =>
              task.uuid === taskUuid
                ? {
                    ...task,
                    [field]: date,
                  }
                : task,
            ),
          })) ?? [],
      };
    });
  };

  const archiveTaskItem = async () => {
    if (!selectedTask?.uuid) return;

    const taskUuid = selectedTask.uuid;

    const result = await updateTaskItem(taskUuid, {
      archived: true,
    });

    if (!result) return;

    setTaskBoard((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        states:
          prev.states?.map((state) => ({
            ...state,
            taskItem:
              state.taskItem?.filter((task) => task.uuid !== taskUuid) ?? [],
          })) ?? [],
      };
    });

    setOpen(false);
    setSelectedTaskUuid(null);
  };

  const deleteTaskItem = async () => {
    if (!selectedTask?.uuid) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this work item?",
    );

    if (!confirmed) return;

    const taskUuid = selectedTask.uuid;

    try {
      const res = await fetch("/api/tasks-board/items", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          uuid: taskUuid,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error ?? "Failed to delete task");
      }

      setTaskBoard((prev) => {
        if (!prev) return prev;

        return {
          ...prev,
          states:
            prev.states?.map((state) => ({
              ...state,
              taskItem:
                state.taskItem?.filter((task) => task.uuid !== taskUuid) ?? [],
            })) ?? [],
        };
      });

      setOpen(false);
      setSelectedTaskUuid(null);
    } catch (err) {
      console.error(err);
    }
  };

  const [layout, setLayout] = useState<"list" | "kanban">("kanban");
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"left" | "right">("right");
  const [selectedTaskUuid, setSelectedTaskUuid] = useState<string | null>(null);
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const [dragOverStateUuid, setDragOverStateUuid] = useState<string | null>(
    null,
  );

  const selectedTask = useMemo(() => {
    return (
      taskBoard?.states
        ?.flatMap((state) => state.taskItem ?? [])
        .find((task) => task.uuid === selectedTaskUuid) ?? null
    );
  }, [selectedTaskUuid, taskBoard?.states]);

  const selectedPriority =
    priorityData.find((p) => p.key === selectedTask?.priority) ??
    priorityData.find((p) => p.key === "none");

  useEffect(() => {
    setTaskTitle(selectedTask?.title ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTask?.uuid]);

  useEffect(() => {
    const observers: IntersectionObserver[] = [];

    taskBoard?.states?.forEach((state) => {
      const stateUuid = state.uuid;

      if (!stateUuid || state.collapsed) return;

      const sentinel = loadMoreRefs.current[stateUuid];
      const scrollContainer = stateScrollRefs.current[stateUuid];

      if (!sentinel || !scrollContainer) return;

      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];

          if (!entry.isIntersecting) return;

          if (
            stateLoading[stateUuid] ||
            stateLoadingMore[stateUuid] ||
            stateHasMore[stateUuid] !== true
          ) {
            return;
          }

          fetchTaskItems(stateUuid, true);
        },
        {
          root: scrollContainer,
          rootMargin: "200px 0px",
          threshold: 0,
        },
      );

      observer.observe(sentinel);
      observers.push(observer);
    });

    return () => {
      observers.forEach((observer) => observer.disconnect());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskBoard?.states, stateLoadingMore, stateHasMore]);

  const handleDrop = async (targetColKey: string) => {
    if (!draggedKey || !taskBoard?.states) return;

    const sourceState = taskBoard.states.find((state) =>
      state.taskItem?.some((task) => task.uuid === draggedKey),
    );

    const draggedTask =
      sourceState?.taskItem?.find((task) => task.uuid === draggedKey) ?? null;

    if (!draggedTask || !sourceState?.uuid) {
      setDraggedKey(null);
      setDragOverStateUuid(null);
      return;
    }

    if (sourceState.uuid === targetColKey) {
      setDraggedKey(null);
      setDragOverStateUuid(null);
      return;
    }

    setTaskBoard((prev) => {
      if (!prev) return prev;

      return {
        ...prev,
        states:
          prev.states?.map((col) => {
            if (col.uuid === sourceState.uuid) {
              return {
                ...col,
                taskItem:
                  col.taskItem?.filter((task) => task.uuid !== draggedKey) ??
                  [],
              };
            }

            if (col.uuid === targetColKey) {
              return {
                ...col,
                taskItem: [...(col.taskItem ?? []), draggedTask],
              };
            }

            return col;
          }) ?? [],
      };
    });

    setDraggedKey(null);
    setDragOverStateUuid(null);

    if (draggedTask.uuid) {
      await updateTaskItem(draggedTask.uuid, {
        state_uuid: targetColKey,
      });
    }
  };

  console.log(taskBoard);

  return (
    <div className="relative flex flex-col gap-4 w-full justify-center font-sans pb-1 min-w-0 h-full bg-muted">
      <ButtonGroup className="fixed right-6 bottom-6 z-30">
        <Button
          variant={layout === "list" ? "default" : "outline"}
          className={`cursor-pointer`}
          onClick={() => setLayout("list")}
        >
          <ListChecks />
        </Button>
        <Button
          variant={layout === "kanban" ? "default" : "outline"}
          className={`cursor-pointer`}
          onClick={() => setLayout("kanban")}
        >
          <Kanban />
        </Button>
      </ButtonGroup>
      <div className="flex flex-row overflow-x-auto px-6 py-3 gap-4 min-w-0 h-full">
        <div className="flex gap-4 w-max">
          {taskBoard?.states?.map((state) => (
            <div
              key={state.uuid}
              className={`group relative flex flex-shrink-0 flex-col ${
                state.collapsed ? "w-fit" : "w-[350px]"
              }`}
              onDragOver={(e) => {
                e.preventDefault();

                if (draggedKey) {
                  setDragOverStateUuid(state.uuid ?? null);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverStateUuid(null);
                }
              }}
              onDrop={() => {
                setDragOverStateUuid(null);
                handleDrop(state.uuid ?? "");
              }}
            >
              <div className="sticky top-0 z-[2] w-full flex-shrink-0 mb-1">
                <div
                  className={`relative flex flex-shrink-0 gap-2 py-1.5 w-full ${state.collapsed ? "flex-col" : "flex-row"} items-center`}
                >
                  <div
                    className={`relative flex gap-3 w-full ${state.collapsed ? "flex-col" : "flex-row"} items-center overflow-hidden`}
                  >
                    <div
                      className={`flex ${state.collapsed ? "flex-col" : "flex-row"} items-center gap-2`}
                    >
                      <div
                        className={`${state.collapsed ? "border-t-2 w-6" : "border-l-2 h-6"}`}
                        style={{ borderColor: state.color ?? "#6B7280" }}
                      ></div>
                      <div
                        className={`line-clamp-1 inline-block overflow-hidden truncate font-medium ${state.collapsed ? "vertical-lr" : ""}`}
                      >
                        {state.title}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-xs text-muted-foreground font-medium">
                      {stateTaskCounts[state.uuid ?? ""] ?? 0}
                    </div>
                  </div>
                  <Button
                    variant={`ghost`}
                    className="flex h-5 w-5 flex-shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-sm transition-all"
                    onClick={() => {
                      setTaskBoard((prev) => {
                        if (!prev) return prev;

                        return {
                          ...prev,
                          states: prev.states?.map((s) =>
                            s.uuid === state.uuid
                              ? { ...s, collapsed: !s.collapsed }
                              : s,
                          ),
                        };
                      });
                    }}
                  >
                    {state.collapsed ? <Maximize2 /> : <Minimize2 />}
                  </Button>
                  <Button
                    variant={`ghost`}
                    className="flex h-5 w-5 flex-shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-sm transition-all"
                    onClick={() => {
                      createTaskItem(state.uuid ?? "");
                    }}
                  >
                    <Plus />
                  </Button>
                </div>
              </div>
              {!state.collapsed && (
                <div
                  className={`relative rounded-lg transition-all duration-150 ${
                    draggedKey && dragOverStateUuid === state.uuid
                      ? "bg-primary/5 ring-2 ring-dashed ring-primary/40"
                      : ""
                  }`}
                >
                  <div
                    ref={(element) => {
                      stateScrollRefs.current[state.uuid ?? ""] = element;
                    }}
                    className={`relative max-h-[calc(100vh-9rem)] overflow-y-auto vertical-scrollbar scrollbar-md transition-all duration-150 ${
                      draggedKey && dragOverStateUuid === state.uuid
                        ? "px-1"
                        : ""
                    }`}
                  >
                    {draggedKey && dragOverStateUuid === state.uuid && (
                      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg">
                        <div className="rounded-md border border-dashed border-primary/40 bg-background/80 px-4 py-2 text-xs font-medium text-primary shadow-sm backdrop-blur-sm">
                          Drop here to move
                        </div>
                      </div>
                    )}
                    <div className="block relative h-[2px] w-full before:left-0 before:relative before:block before:top-[-2px] before:h-[6px] before:w-[6px] before:rounded after:left-[calc(100%-6px)] after:relative after:block after:top-[-8px] after:h-[6px] after:w-[6px] after:rounded"></div>
                    {stateLoading[state.uuid ?? ""] ? (
                      <div className="space-y-2">
                        <div className="h-20 w-full animate-pulse rounded bg-gray-300/60" />
                      </div>
                    ) : (
                      state.taskItem?.map((item) => (
                        <div
                          key={item.uuid}
                          className="group/kanban-block relative mb-2 bg-background"
                        >
                          <a
                            href={`/tasks-board/board/detail?q=${item.uuid}`}
                            target="_blank"
                            onClick={(e) => {
                              const isModifiedClick =
                                e.ctrlKey || e.metaKey || e.button === 1;

                              if (!isModifiedClick) {
                                e.preventDefault();

                                setSelectedTaskUuid(item.uuid ?? null);
                                setOpen(true);
                              }
                            }}
                            className="block rounded border-[1px] outline-[0.5px] outline-transparent w-full text-sm transition-all hover hover:cursor-pointer hover:bg-muted/40 hover:border-foreground/30"
                            draggable="true"
                            data-drop-target-for-element="true"
                            onDragStart={() => {
                              setDraggedKey(item.uuid ?? null);
                            }}
                            onDragEnd={() => {
                              setDraggedKey(null);
                              setDragOverStateUuid(null);
                            }}
                          >
                            <div className="space-y-2 px-3 py-2">
                              <div className="relative">
                                <div className="flex items-center space-x-2">
                                  <span className="font-medium line-clamp-1 text-xs text-muted-foreground">
                                    {item.key ?? ""}
                                  </span>
                                </div>
                                <div className="absolute -top-1 -right-2 hidden group-hover/kanban-block:block">
                                  <div
                                    className="relative w-min text-left"
                                    data-headlessui-state=""
                                  >
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      className="relative w-7 h-7 grid place-items-center rounded p-1 outline-none cursor-pointer hover:bg-muted hover:border-foreground"
                                    >
                                      <Ellipsis />
                                    </Button>
                                  </div>
                                </div>
                              </div>
                              <div className="h-full flex items-center">
                                <div className="w-full line-clamp-1 text-sm">
                                  <span>{item.title ?? ""}</span>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap pt-1.5">
                                <div className="h-5">
                                  <div className="h-full flex items-center">
                                    <DropdownMenu>
                                      <DropdownMenuTrigger>
                                        <Button
                                          variant="outline"
                                          type="button"
                                          className="clickable block h-full max-w-40 cursor-pointer truncate rounded bg-transparent outline-none hover:border-foreground hover:bg-muted"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                          }}
                                        >
                                          <div className="flex h-full items-center">
                                            <div className="flex h-full w-full items-center gap-1.5 rounded text-xs">
                                              <div
                                                className="h-3 border-l-2"
                                                style={{
                                                  borderLeftColor:
                                                    item.state_color,
                                                }}
                                              />
                                              <span className="flex-grow truncate text-left">
                                                {state.title ?? ""}
                                              </span>
                                            </div>
                                          </div>
                                        </Button>
                                      </DropdownMenuTrigger>

                                      <DropdownMenuContent
                                        align="start"
                                        className="w-52"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                        }}
                                      >
                                        {taskBoard?.states?.map(
                                          (boardState) => (
                                            <DropdownMenuItem
                                              key={boardState.uuid}
                                              disabled={
                                                boardState.uuid === state.uuid
                                              }
                                              onClick={(e) => {
                                                e.preventDefault();

                                                if (
                                                  boardState.uuid &&
                                                  boardState.uuid !==
                                                    state.uuid &&
                                                  item.uuid
                                                ) {
                                                  changeTaskState(
                                                    item.uuid,
                                                    boardState.uuid,
                                                  );
                                                }
                                              }}
                                              className={`cursor-pointer gap-2`}
                                            >
                                              <div
                                                className="h-4 border-l-2"
                                                style={{
                                                  borderLeftColor:
                                                    boardState.color ??
                                                    "#6B7280",
                                                }}
                                              />

                                              <span className="truncate">
                                                {boardState.title ?? ""}
                                              </span>

                                              {boardState.uuid ===
                                                state.uuid && (
                                                <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                                                  <Check className="pointer-events-none" />
                                                </span>
                                              )}
                                            </DropdownMenuItem>
                                          ),
                                        )}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                                <div className="h-5">
                                  <div className="h-full flex items-center">
                                    <DropdownMenu>
                                      <DropdownMenuTrigger>
                                        <Button
                                          variant="outline"
                                          type="button"
                                          className="clickable block h-full max-w-40 cursor-pointer truncate rounded bg-transparent outline-none hover:border-foreground hover:bg-muted"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                          }}
                                        >
                                          <div className="flex h-full items-center">
                                            <div className="flex h-full items-center gap-1.5 rounded text-xs">
                                              {priorityData.find(
                                                (p) => p.key === item.priority,
                                              )?.icon ??
                                                priorityData.find(
                                                  (p) => p.key === "none",
                                                )?.icon}
                                            </div>
                                          </div>
                                        </Button>
                                      </DropdownMenuTrigger>

                                      <DropdownMenuContent
                                        align="start"
                                        className="w-40"
                                        onClick={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                        }}
                                      >
                                        {priorityData.map((priority) => (
                                          <DropdownMenuItem
                                            key={priority.key}
                                            className="cursor-pointer gap-2"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              if (
                                                item.uuid &&
                                                priority.key !== item.priority
                                              ) {
                                                updateTaskItem(item.uuid, {
                                                  priority: priority.key,
                                                });
                                              }
                                            }}
                                          >
                                            <div className="flex items-center gap-2">
                                              {priority.icon}

                                              <span>{priority.name}</span>
                                            </div>

                                            {priority.key === item.priority && (
                                              <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                                                <Check className="pointer-events-none" />
                                              </span>
                                            )}
                                          </DropdownMenuItem>
                                        ))}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                                <div className="h-5">
                                  <TaskDateButton
                                    icon={
                                      <CalendarClock className="h-3.5 w-3.5" />
                                    }
                                    value={item.start_date}
                                    onSelect={(iso) =>
                                      updateTaskItem(item.uuid!, {
                                        start_date: iso,
                                      })
                                    }
                                  />
                                </div>
                                <div className="h-5">
                                  <TaskDateButton
                                    icon={
                                      <CalendarCheck2 className="h-3.5 w-3.5" />
                                    }
                                    value={item.end_date}
                                    onSelect={(iso) =>
                                      updateTaskItem(item.uuid!, {
                                        end_date: iso,
                                      })
                                    }
                                  />
                                </div>
                                <div className="h-5">
                                  <div
                                    className="w-auto max-w-full h-full flex-shrink-0 text-left undefined"
                                    data-headlessui-state=""
                                  >
                                    <Button
                                      variant="outline"
                                      type="button"
                                      className="clickable block h-full bg-transparent rounded outline-none cursor-pointer hover:bg-muted hover:border-foreground truncate max-w-40"
                                    >
                                      <div className="h-full flex items-center">
                                        <div className="flex h-full items-center justify-center gap-2 rounded text-xs">
                                          <Tags className="h-3.5 w-3.5" />
                                        </div>
                                      </div>
                                    </Button>
                                  </div>
                                </div>
                                <div className="h-5">
                                  <div
                                    className="w-auto max-w-full h-full flex-shrink-0 text-left"
                                    data-headlessui-state=""
                                  >
                                    {(() => {
                                      const MAX_VISIBLE = 3;
                                      const assignees = item.assignees ?? [];
                                      const visibleAssignees = assignees.slice(
                                        0,
                                        MAX_VISIBLE,
                                      );
                                      const hiddenAssignees =
                                        assignees.slice(MAX_VISIBLE);
                                      const remainingCount =
                                        hiddenAssignees.length;

                                      if (assignees.length === 0) return null;

                                      return (
                                        <AvatarGroup className="h-full -space-x-1.5">
                                          {visibleAssignees.map((assignee) => (
                                            <Tooltip key={assignee.uuid}>
                                              <TooltipTrigger className="shrink-0">
                                                <Avatar className="h-5 w-5 cursor-pointer ring-2 ring-background grayscale hover:grayscale-0 transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-125 hover:z-20">
                                                  {/* <AvatarImage
                                                    src="https://github.com/shadcn.png"
                                                    alt={`${assignee.first_name} ${assignee.last_name}`}
                                                  /> */}
                                                  <AvatarFallback className="text-[10px] font-medium h-5 w-5">
                                                    {getContributorInitials(
                                                      assignee,
                                                    )}
                                                  </AvatarFallback>
                                                </Avatar>
                                              </TooltipTrigger>
                                              <TooltipContent
                                                side="top"
                                                className="text-xs"
                                              >
                                                {assignee.first_name}{" "}
                                                {assignee.last_name}
                                              </TooltipContent>
                                            </Tooltip>
                                          ))}

                                          {remainingCount > 0 && (
                                            <Tooltip>
                                              <TooltipTrigger className="shrink-0">
                                                <AvatarGroupCount className="h-5 w-5 text-[10px] font-medium ring-2 ring-background cursor-pointer transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-110 hover:z-20">
                                                  +{remainingCount}
                                                </AvatarGroupCount>
                                              </TooltipTrigger>
                                              <TooltipContent
                                                side="top"
                                                className="text-xs"
                                              >
                                                {hiddenAssignees
                                                  .map((a) =>
                                                    `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim(),
                                                  )
                                                  .filter(Boolean)
                                                  .join(", ")}
                                              </TooltipContent>
                                            </Tooltip>
                                          )}
                                        </AvatarGroup>
                                      );
                                    })()}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </a>
                        </div>
                      ))
                    )}
                    <div
                      ref={(element) => {
                        loadMoreRefs.current[state.uuid ?? ""] = element;
                      }}
                      className="h-1"
                    />

                    {stateLoadingMore[state.uuid ?? ""] && (
                      <div className="space-y-2 pb-2">
                        <div className="h-20 w-full animate-pulse rounded bg-gray-300/60" />
                      </div>
                    )}
                  </div>
                  <div className="w-full py-0.5 sticky bottom-0">
                    <div className="">
                      <Button
                        variant="ghost"
                        className="flex w-full cursor-pointer items-center justify-start gap-2 py-1.5 hover:bg-gray-300/30"
                        onClick={() => {
                          createTaskItem(state.uuid ?? "");
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="text-sm font-medium">
                          New Work item
                        </span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side={side}
          className={`[&>button]:hidden !w-full md:!w-3/5 lg:!w-2/5 !max-w-none`}
          showCloseButton={false}
        >
          <SheetHeader className="p-2">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-1">
                <Button
                  className={`cursor-pointer`}
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setOpen(false);
                    setTimeout(() => {
                      setSelectedTaskUuid(null);
                    }, 500);
                  }}
                >
                  <MoveRight className="h-4 w-4" />
                </Button>
                <Button
                  className={`cursor-pointer`}
                  variant="ghost"
                  size="icon"
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
                <Button
                  className={`cursor-pointer`}
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setSide((prev) => (prev === "right" ? "left" : "right"))
                  }
                >
                  {side === "left" ? (
                    <PanelRightClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  className={`cursor-pointer`}
                  variant="ghost"
                  size="icon"
                  onClick={archiveTaskItem}
                >
                  <Archive className="h-4 w-4" />
                </Button>
                <Button
                  className={`cursor-pointer`}
                  variant="ghost"
                  size="icon"
                  onClick={deleteTaskItem}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>
          </SheetHeader>

          <div className="relative flex flex-col h-[calc(100vh-4.3rem)] px-4">
            <div className="overflow-y-auto h-full">
              <Input
                type="text"
                value={taskTitle}
                onChange={(e) => {
                  const value = e.target.value;

                  setTaskTitle(value);

                  setTaskBoard((prev) => {
                    if (!prev) return prev;

                    return {
                      ...prev,
                      states:
                        prev.states?.map((col) => ({
                          ...col,
                          taskItem:
                            col.taskItem?.map((task) =>
                              task.uuid === selectedTaskUuid
                                ? {
                                    ...task,
                                    title: value,
                                  }
                                : task,
                            ) ?? [],
                        })) ?? [],
                    };
                  });
                }}
                onBlur={() => {
                  if (!selectedTaskUuid) return;

                  updateTaskItem(selectedTaskUuid, {
                    title: taskTitle,
                  });
                }}
                placeholder="Enter note title..."
                className="w-full !border-0 !ring-0 !shadow-none focus:!ring-0 focus:!shadow-none focus-visible:!ring-0 focus-visible:!shadow-none outline-none !text-3xl font-bold bg-transparent p-0 h-auto"
                maxLength={64}
              />

              <span className="text-xs text-end text-muted-foreground">
                {taskTitle.length}/64
              </span>

              <div className="flex flex-col gap-2 w-full mt-2">
                <Separator />
              </div>

              <Plate
                editor={editor}
                onChange={({ value }) => {
                  handleTaskContentChange(value);
                }}
              >
                <EditorContainer className="h-auto!">
                  <Editor
                    placeholder="Type your amazing content here..."
                    className="!px-4 min-h-80 !py-4"
                  />
                </EditorContainer>
              </Plate>

              <div className="flex flex-col gap-2 w-full mt-2">
                <Separator />
              </div>

              <div className="mt-4 py-4 flex flex-col gap-4">
                <FieldSet className="grid grid-cols-3 gap-4">
                  <FieldLabel htmlFor="state">State</FieldLabel>

                  <Select
                    value={selectedTask?.state_name ?? ""}
                    onValueChange={(value) => {
                      if (!selectedTaskUuid) return;

                      changeTaskState(selectedTaskUuid, value ?? "");
                    }}
                  >
                    <SelectTrigger id="state" className="col-span-2 w-full">
                      {selectedTask?.state_name ? (
                        <div className="flex min-w-0 items-center gap-2">
                          <div
                            className="h-5 border-l-2"
                            style={{
                              borderLeftColor:
                                selectedTask?.state_color ?? "#6B7280",
                            }}
                          />

                          <div className="flex min-w-0 flex-col text-left">
                            <span className="truncate">
                              {selectedTask?.state_name}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <SelectValue placeholder="Select state" />
                      )}
                    </SelectTrigger>

                    <SelectContent>
                      {taskBoard?.states?.map((boardState) => (
                        <SelectItem
                          key={boardState.uuid}
                          value={boardState.uuid}
                        >
                          <div className="flex h-full flex-row items-center gap-2">
                            <div
                              className="h-8 border-l-2"
                              style={{
                                borderLeftColor: boardState.color ?? "#6B7280",
                              }}
                            />

                            <div className="flex flex-col">
                              <span>{boardState.title}</span>
                              <span className="text-xs text-muted-foreground">
                                {stateTaskCounts[
                                  selectedTask?.state_uuid ?? ""
                                ] ?? 0}{" "}
                                {stateTaskCounts[
                                  selectedTask?.state_uuid ?? ""
                                ] === 1
                                  ? "task"
                                  : "tasks"}
                              </span>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FieldLabel htmlFor="assignees">Assignees</FieldLabel>

                  <div className="col-span-2">
                    <Popover>
                      <PopoverTrigger className={`w-full`}>
                        <button
                          type="button"
                          className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-sm hover:bg-transparent"
                        >
                          <div className="flex min-w-0 items-center">
                            {selectedTask?.assignees?.length ? (
                              <div className="flex items-center -space-x-1.5">
                                {selectedTask.assignees
                                  .slice(0, 3)
                                  .map((assignee) => {
                                    const contributor = contributors.find(
                                      (item) => item.uuid === assignee.uuid,
                                    );

                                    if (!contributor) return null;

                                    return (
                                      <div
                                        key={assignee.uuid}
                                        className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[9px] font-medium"
                                        title={getContributorName(contributor)}
                                      >
                                        {getContributorInitials(contributor)}
                                      </div>
                                    );
                                  })}

                                {selectedTask.assignees.length > 3 && (
                                  <div
                                    className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[9px] font-medium"
                                    title={`${selectedTask.assignees.length - 3} more assignees`}
                                  >
                                    +{selectedTask.assignees.length - 3}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">
                                Select assignees
                              </span>
                            )}
                          </div>

                          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </button>
                      </PopoverTrigger>

                      <PopoverContent align="start" className="w-[280px] p-0">
                        <Command>
                          <CommandInput placeholder="Search people..." />

                          <CommandList>
                            <CommandEmpty>No contributors found.</CommandEmpty>

                            <CommandGroup>
                              {contributors.map((contributor) => {
                                const isSelected =
                                  selectedTask?.assignees?.some(
                                    (assignee) =>
                                      assignee.uuid === contributor.uuid,
                                  ) ?? false;

                                const name = getContributorName(contributor);

                                return (
                                  <CommandItem
                                    key={contributor.uuid}
                                    value={`${name} ${contributor.username ?? ""}`}
                                    onSelect={async () => {
                                      if (!selectedTaskUuid) return;

                                      const currentAssigneeUuids =
                                        selectedTask?.assignees?.map(
                                          (assignee) => assignee.uuid,
                                        ) ?? [];

                                      const nextAssigneeUuids = isSelected
                                        ? currentAssigneeUuids.filter(
                                            (uuid) => uuid !== contributor.uuid,
                                          )
                                        : [
                                            ...currentAssigneeUuids,
                                            contributor.uuid,
                                          ];

                                      await updateTaskItem(selectedTaskUuid, {
                                        assignee_uuids: nextAssigneeUuids,
                                      });
                                    }}
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-2">
                                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium">
                                        {getContributorInitials(contributor)}
                                      </div>

                                      <div className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate">{name}</span>

                                        {contributor.role && (
                                          <span className="truncate text-xs text-muted-foreground">
                                            {contributor.role}
                                          </span>
                                        )}
                                      </div>

                                      {isSelected && (
                                        <Check className="h-4 w-4 shrink-0" />
                                      )}
                                    </div>
                                  </CommandItem>
                                );
                              })}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <FieldLabel htmlFor="priority">Priority</FieldLabel>

                  <Select
                    value={
                      priorityData.find((p) => p.key === selectedTask?.priority)
                        ?.name ??
                      priorityData.find((p) => p.key === "none")?.name
                    }
                    onValueChange={(value) => {
                      if (!selectedTaskUuid) return;

                      changeTaskPriority(selectedTaskUuid, value ?? "");
                    }}
                  >
                    <SelectTrigger id="priority" className="col-span-2 w-full">
                      {selectedTask?.priority ? (
                        <div className="flex min-w-0 items-center gap-2">
                          {selectedPriority?.icon}

                          <div className="flex min-w-0 flex-col text-left">
                            <span className="truncate">
                              {selectedPriority?.name}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <SelectValue placeholder="Select priority" />
                      )}
                    </SelectTrigger>

                    <SelectContent>
                      {priorityData?.map((priority) => (
                        <SelectItem key={priority.key} value={priority.key}>
                          <div className="flex flex-row items-center gap-2">
                            {priority.icon}
                            <span>{priority.name}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FieldLabel htmlFor="start-date">Start date</FieldLabel>

                  <div className="col-span-2">
                    <TaskDateButton
                      icon={<CalendarClock className="size-4" />}
                      value={selectedTask?.start_date}
                      onSelect={(date) => {
                        if (!selectedTaskUuid) return;

                        changeTaskDate(selectedTaskUuid, "start_date", date);
                      }}
                      className="w-full justify-start pl-2.5 pr-2 hover:bg-transparent!"
                      valueClassName="text-sm!"
                      renderChevronAtEnd
                      placeholder={
                        <span className="text-muted-foreground truncate">
                          -- Click to choose Start Date --
                        </span>
                      }
                    />
                  </div>

                  <FieldLabel htmlFor="end-date">End date</FieldLabel>

                  <div className="col-span-2">
                    <TaskDateButton
                      icon={<CalendarCheck2 className="size-4" />}
                      value={selectedTask?.end_date}
                      onSelect={(date) => {
                        if (!selectedTaskUuid) return;

                        changeTaskDate(selectedTaskUuid, "end_date", date);
                      }}
                      className="w-full justify-start pl-2.5 pr-2 hover:bg-transparent!"
                      valueClassName="text-sm!"
                      renderChevronAtEnd
                      placeholder={
                        <span className="text-muted-foreground truncate">
                          -- Click to choose End Date --
                        </span>
                      }
                    />
                  </div>
                </FieldSet>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
