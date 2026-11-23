"use client";

import { SocialTimelineCard } from "@/components/app-social-timeline";
import { PageTitleSections, SectionsWrapper } from "@/components/sections";
import { Button } from "@/components/ui/button";
import { Funnel } from "lucide-react";

export default function TimelinesPage() {
  return (
    <div className="flex flex-col gap-4 w-full items-center justify-center font-sans pb-8">
      <PageTitleSections
        pageTitle="Welcome to Timelines!"
        pageDescription={`Check out what the others has been doing!`}
      />

      <SectionsWrapper className="!py-0">
        <div className="flex justify-end gap-3 w-full mb-2">
          <Button
            onClick={() => {}}
            size="sm"
            className={`cursor-pointer`}
            variant={`outline`}
          >
            {/* {loading ? "Refreshing..." : "Refetch Users"} */}
            <Funnel /> Filters
          </Button>
          <Button
            onClick={() => {}}
            size="sm"
            className={`cursor-pointer`}
            variant={`outline`}
          >
            {/* {loading ? "Refreshing..." : "Refetch Users"} */}
            Reload Timelines
          </Button>
        </div>

        <SocialTimelineCard
          author={{
            name: "Marisol Keane",
            handle: "@marisol.k",
            initials: "MK",
          }}
          timestamp="Sep 28, 09:14"
          content="Pushed the updated ledger validation rules and linked the tracking ticket below."
          workItem={{
            id: "wi-104",
            key: "ENG-104",
            title: "Enforce 18-decimal precision on stock transfer mutations",
            status: "in-progress",
            priority: "high",
          }}
          metrics={{
            replies: 2,
            reposts: 4,
            likes: 58,
          }}
          onWorkItemClick={(item) => {
            console.log("Open work item drawer/modal:", item.id);
          }}
        />
      </SectionsWrapper>
    </div>
  );
}
