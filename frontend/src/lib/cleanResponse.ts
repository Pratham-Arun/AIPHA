/**
 * cleanResponse — R1: Response Content Cleaning
 *
 * Strips all metadata lines embedded by the Python formatter_agent from the
 * `response` string before rendering. The structured data is already available
 * separately in the API response fields (agent_label, tool_label,
 * hybrid_search_metrics, processing_time, sources).
 *
 * R8: idempotent — applying twice yields the same result as applying once.
 */

export function cleanResponse(response: string): string {
  if (!response) return response

  let cleaned = response

  // 1. Remove *Answered by: ...* lines (handles emoji + plain text variants)
  cleaned = cleaned.replace(/^\*Answered by:[^\n]*\*\s*$/gm, "")

  // 2. Remove *Tool used: ...* lines
  cleaned = cleaned.replace(/^\*Tool used:[^\n]*\*\s*$/gm, "")

  // 3. Remove *⏱ Processing time: ...* lines (⏱ may be encoded differently)
  cleaned = cleaned.replace(/^\*[^\n]*Processing time:[^\n]*\*\s*$/gm, "")

  // 4. Remove the full Sources block:
  //    ---
  //    **📚 Sources:** (or **ð Sources:** with encoding variants)
  //    1. ...
  //    2. ...
  //    (blank line or end)
  // Match --- separator + **..Sources..** heading + all numbered lines until blank/end
  cleaned = cleaned.replace(
    /\n?---\n\*\*[^\n]*Sources[^\n]*\*\*[^\n]*\n(?:[^\n]*\n)*/g,
    "\n"
  )

  // 5. Remove the Retrieval Metrics block:
  //    ---
  //    **🔍 Retrieval Metrics** ...
  //    (all indented lines until blank line or end)
  cleaned = cleaned.replace(
    /\n?---\n\*\*[^\n]*Retrieval Metrics[^\n]*\*\*[^\n]*\n(?:[^\n]*\n)*/g,
    "\n"
  )

  // 6. Remove any stray standalone --- separators left over
  cleaned = cleaned.replace(/^\s*---\s*$/gm, "")

  // 7. Collapse runs of 3+ blank lines into 2
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n")

  return cleaned.trim()
}
