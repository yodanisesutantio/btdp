"use client";

import { useState } from "react";
import {
  MessageCircle,
  Repeat2,
  Heart,
  Send,
  CircleDot,
  Clock,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export interface WorkItemAttachment {
  id: string;
  key: string;
  title: string;
  status: "todo" | "in-progress" | "done";
  priority?: "low" | "medium" | "high";
  href?: string;
}

export interface CommentItem {
  id: string;
  author: {
    name: string;
    handle: string;
    initials: string;
    avatarUrl?: string;
  };
  timestamp: string;
  content: string;
}

export interface SocialTimelineProps {
  author: {
    name: string;
    handle: string;
    initials: string;
    avatarUrl?: string;
  };
  timestamp: string;
  content: string;
  workItem?: WorkItemAttachment;
  metrics: {
    replies: number;
    reposts: number;
    likes: number;
  };
  initialComments?: CommentItem[];
  currentUser?: {
    name: string;
    handle: string;
    initials: string;
    avatarUrl?: string;
  };
  onAddComment?: (content: string) => void;
  onWorkItemClick?: (workItem: WorkItemAttachment) => void;
}

const statusConfig: Record<
  WorkItemAttachment["status"],
  { label: string; icon: typeof CircleDot; className: string }
> = {
  todo: {
    label: "To Do",
    icon: CircleDot,
    className: "text-zinc-400",
  },
  "in-progress": {
    label: "In Progress",
    icon: Clock,
    className: "text-amber-400",
  },
  done: {
    label: "Done",
    icon: CheckCircle2,
    className: "text-emerald-400",
  },
};

export function SocialTimelineCard({
  author,
  timestamp,
  content,
  workItem,
  metrics,
  initialComments = [],
  currentUser = {
    name: "You",
    handle: "@you",
    initials: "YO",
  },
  onAddComment,
  onWorkItemClick,
}: SocialTimelineProps) {
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [likeCount, setLikeCount] = useState(metrics.likes);
  const [repostCount, setRepostCount] = useState(metrics.reposts);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [replyCount, setReplyCount] = useState(metrics.replies);
  const [newComment, setNewComment] = useState("");

  const handleLike = () => {
    setLiked((prev) => !prev);
    setLikeCount((prev) => (liked ? prev - 1 : prev + 1));
  };

  const handleRepost = () => {
    setReposted((prev) => !prev);
    setRepostCount((prev) => (reposted ? prev - 1 : prev + 1));
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) return;

    const created: CommentItem = {
      id: crypto.randomUUID(),
      author: currentUser,
      timestamp: "Just now",
      content: trimmed,
    };

    setComments((prev) => [...prev, created]);
    setReplyCount((prev) => prev + 1);
    setNewComment("");
    onAddComment?.(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleCommentSubmit(e);
    }
  };

  const StatusIcon = workItem ? statusConfig[workItem.status].icon : null;

  return (
    <Card className="w-full rounded-md border-zinc-80 gap-2 shadow-none">
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
        <div className="flex items-center gap-3.5">
          <Avatar className="h-11 w-11 border border-muted-foreground">
            <AvatarImage src={author.avatarUrl} alt={author.name} />
            <AvatarFallback className="text-sm font-medium">
              {author.initials}
            </AvatarFallback>
          </Avatar>

          <div className="flex flex-col">
            <span className="text-[15px] font-medium leading-tight">
              {author.name}
            </span>
            <span className="mt-0.5 text-sm text-muted-foreground leading-tight">
              {author.handle}
            </span>
          </div>
        </div>

        <time className="text-sm italic text-muted-foreground">
          {timestamp}
        </time>
      </CardHeader>

      <CardContent className="pb-6 pt-1">
        <p className="text-[15px] leading-relaxed mb-2">{content}</p>

        {workItem && StatusIcon && (
          <blockquote
            role="button"
            tabIndex={0}
            onClick={() => onWorkItemClick?.(workItem)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onWorkItemClick?.(workItem);
              }
            }}
            className="group cursor-pointer border-l-2 border-zinc-700 py-1 pl-4 transition-colors hover:border-zinc-400 hover:bg-zinc-100"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground py-2">
              <div className="flex items-center gap-2">
                <StatusIcon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    statusConfig[workItem.status].className
                  }`}
                />
                <span className="font-mono">{workItem.key}</span>
                <span>•</span>
                <span>{statusConfig[workItem.status].label}</span>
                {workItem.priority && (
                  <>
                    <span>•</span>
                    <span className="capitalize">{workItem.priority}</span>
                  </>
                )}
              </div>

              <div className="hidden group-hover:flex pr-2">
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
              </div>
            </div>

            <p className="mt-1 text-sm italic leading-relaxed text-foreground/90 group-hover:text-foreground">
              {workItem.title}
            </p>
          </blockquote>
        )}
      </CardContent>

      <CardFooter className="flex flex-col items-stretch gap-4 pt-0">
        <div className="flex items-center gap-5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowComments((prev) => !prev)}
            className={`h-auto gap-1.5 px-1.5 py-1 ${
              showComments ? "text-primary" : ""
            }`}
          >
            <MessageCircle className="h-[18px] w-[18px]" />
            <span className="text-sm font-normal">{replyCount}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRepost}
            className={`h-auto gap-1.5 px-1.5 py-1 ${
              reposted ? "text-emerald-400 hover:text-emerald-300" : ""
            }`}
          >
            <Repeat2 className="h-[18px] w-[18px]" />
            <span className="text-sm font-normal">{repostCount}</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleLike}
            className={`h-auto gap-1.5 px-1.5 py-1 ${
              liked ? "text-rose-500 hover:text-rose-400" : ""
            }`}
          >
            <Heart
              className={`h-[18px] w-[18px] ${liked ? "fill-current" : ""}`}
            />
            <span className="text-sm font-normal">{likeCount}</span>
          </Button>
        </div>

        {showComments && (
          <div className="pt-4">
            {comments.length > 0 && (
              <div className="border-t border-zinc-800 mb-4 max-h-64 space-y-3.5 overflow-y-auto pr-2">
                {comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="flex items-start gap-3 text-sm"
                  >
                    <Avatar className="h-8 w-8 border border-muted-foreground/50">
                      <AvatarImage
                        src={comment.author.avatarUrl}
                        alt={comment.author.name}
                      />
                      <AvatarFallback className="text-xs font-medium">
                        {comment.author.initials}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium leading-none">
                            {comment.author.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {comment.author.handle}
                          </span>
                        </div>
                        <time className="text-xs italic text-muted-foreground">
                          {comment.timestamp}
                        </time>
                      </div>
                      <p className="leading-relaxed text-foreground/90">
                        {comment.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleCommentSubmit}
              className="flex items-start gap-3 border-t border-zinc-800/60 pt-3"
            >
              <Avatar className="mt-0.5 h-8 w-8 border border-muted-foreground/50">
                <AvatarImage
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                />
                <AvatarFallback className="text-xs font-medium">
                  {currentUser.initials}
                </AvatarFallback>
              </Avatar>

              <div className="relative flex-1">
                <Textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Write a reply..."
                  rows={1}
                  className="min-h-[38px] resize-none border-zinc-800 pr-10 text-sm shadow-none focus-visible:ring-1"
                />
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  disabled={!newComment.trim()}
                  className="absolute bottom-1 right-1 h-7 w-7 text-muted-foreground hover:text-foreground"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
