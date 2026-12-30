import { useQuery } from "@tanstack/react-query";
import { listLibraryDocuments } from "@/api/endpoints/documents";

/** Every uploaded file's name, from every feature. Refetched on each visit, since any upload adds to it. */
export function useLibraryDocuments() {
  return useQuery({ queryKey: ["documents", "library"], queryFn: listLibraryDocuments, staleTime: 0 });
}
