import type { PresentationSources } from "@/api/types";

export const PRESENTATION_PATH = "/presentation-builder";

export const STARTING_SOURCES: PresentationSources = {
  website: true,
  companies_house: true,
  news: true,
  reviews: false,
};

export const SOURCE_OPTIONS: {
  key: keyof PresentationSources;
  label: string;
  description: string;
}[] = [
  {
    key: "website",
    label: "Client's website",
    description: "What they do, where, and their accreditations",
  },
  {
    key: "companies_house",
    label: "Companies House",
    description: "Status, directors, accounts and charges",
  },
  {
    key: "news",
    label: "News and web search",
    description: "Recent coverage of the business",
  },
  { key: "reviews", label: "Customer reviews", description: "What their customers say" },
];
