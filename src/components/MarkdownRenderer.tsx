import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

/**
 * The AI's own markdown occasionally cites its internal knowledge-base section numbers inline
 * (e.g. "Fleet Rating — Claims Experience by Period (KB §3.3)", "(KB §3.4 steps 7-10)") — an
 * artefact of the prompt, not something a broker/underwriter reading the client-facing report
 * should see. Stripped at render time only: `section.content` itself (what `SectionEditor` edits
 * and what gets saved/published) is left untouched, so the underwriter-editable source of truth
 * never silently diverges from what was actually approved.
 */
function stripKnowledgeBaseCitations(content: string): string {
  return content.replace(/\s*\(KB\s*§[^)]*\)/gi, "");
}

/**
 * CLAUDE.md §2/§8: report section `content` is Markdown, never HTML, and is underwriter-editable
 * — always sanitize before render. This is the only place report content should be rendered;
 * don't `dangerouslySetInnerHTML` it elsewhere. `remark-gfm` adds table/strikethrough/autolink
 * support — the backend's structured-summary-derived sections render as GFM tables, which plain
 * CommonMark (react-markdown's default) doesn't parse.
 */
export function MarkdownRenderer({
  content,
  variant = "report",
}: {
  content: string;
  /** `app` restyles the content in the app's reference-project tokens (the Review step); `report`
   *  keeps the report document's own look, which its print CSS depends on. */
  variant?: "report" | "app";
}) {
  return (
    <div className={variant === "app" ? "markdown-content markdown-app" : "markdown-content"}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
        {stripKnowledgeBaseCitations(content)}
      </ReactMarkdown>
    </div>
  );
}
