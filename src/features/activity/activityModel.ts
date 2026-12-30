import {
  ArrowLeftRight,
  Building2,
  FileCheck2,
  FolderOpen,
  Gauge,
  Inbox,
  Mail,
  Network,
  Presentation,
  Radar,
  Settings,
  ShieldCheck,
  TrendingUp,
  Umbrella,
  UserCircle,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { ActivityArea } from "@/api/types";

/** The Activity page (2026-11-18), for every kind of user. */
export const ACTIVITY_PATH = "/activity";

/** Each area's name, glyph and tint. The tint marks the kind of activity, never a status. */
export const ACTIVITY_AREA: Record<ActivityArea, { label: string; icon: LucideIcon; circle: string }> = {
  submissions: { label: "Submissions", icon: Inbox, circle: "bg-tint-accent text-accent-text" },
  desk: { label: "Placement desk", icon: Inbox, circle: "bg-tint-accent text-accent-text" },
  quote_comparison: { label: "Quote Comparison", icon: ArrowLeftRight, circle: "bg-tint-indigo text-indigo-text" },
  presentation_builder: { label: "Presentation Builder", icon: Presentation, circle: "bg-tint-accent text-accent-text" },
  cover_adequacy: { label: "Cover Adequacy Checker", icon: Umbrella, circle: "bg-tint-green text-green-text" },
  risk_scoring: { label: "Risk Scoring", icon: Gauge, circle: "bg-tint-orange text-orange-text" },
  fact_finder: { label: "Fact Finder Autofill", icon: FileCheck2, circle: "bg-tint-green text-green-text" },
  clients: { label: "Clients", icon: Users, circle: "bg-tint-green text-green-text" },
  insurer_matching: { label: "Insurer Matching", icon: Radar, circle: "bg-tint-indigo text-indigo-text" },
  attack_intelligence: { label: "Attack Intelligence", icon: ShieldCheck, circle: "bg-tint-red text-red-text" },
  market_intelligence: { label: "Market Intelligence", icon: TrendingUp, circle: "bg-tint-indigo text-indigo-text" },
  documents: { label: "Documents", icon: FolderOpen, circle: "bg-tint-gray text-gray-text" },
  emails: { label: "Emails", icon: Mail, circle: "bg-tint-accent text-accent-text" },
  settings: { label: "Settings", icon: Settings, circle: "bg-tint-gray text-gray-text" },
  team: { label: "Team", icon: UsersRound, circle: "bg-tint-gray text-gray-text" },
  account: { label: "Organisation", icon: UserCircle, circle: "bg-tint-gray text-gray-text" },
  platform: { label: "Cover Compass", icon: Building2, circle: "bg-tint-gray text-gray-text" },
  network: { label: "My Network", icon: Network, circle: "bg-tint-indigo text-indigo-text" },
};

