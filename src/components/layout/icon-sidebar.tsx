"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookUser, Briefcase, FileText, LogOut } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { BRAND_NAME } from "@/components/marketing/wordmark";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { clearJobChats } from "@/lib/chat/job-chat-store";

const navItems = [
  { href: "/jobs", icon: Briefcase, label: "Jobs" },
  { href: "/documents", icon: FileText, label: "Documents" },
  { href: "/profile", icon: BookUser, label: "Career Story" },
];

export function IconSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearJobChats();
    router.push("/login");
  }

  return (
    <TooltipProvider delayDuration={0}>
      <nav className="flex h-full w-12 flex-col items-center gap-2 border-r bg-muted/40 py-3">
        <Image
          src="/marketing/icon.svg"
          alt={BRAND_NAME}
          width={32}
          height={32}
          className="mb-2 size-8 rounded-md"
        />
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  aria-label={item.label}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-md transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <item.icon className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">
                {item.label}
              </TooltipContent>
            </Tooltip>
          );
        })}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={handleLogout}
              className="mt-auto flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Log out</TooltipContent>
        </Tooltip>
      </nav>
    </TooltipProvider>
  );
}
