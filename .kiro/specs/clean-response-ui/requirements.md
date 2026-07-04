# Requirements Document

## Introduction

The chat interface currently renders every AI response with full backend diagnostics inline — agent names, tool badges, retrieval metrics, similarity scores, and source cards are all visible by default. This feature redesigns the `MessageBubble` component into a clean, three-layer response architecture.

Layer 1 (always visible) shows only the clean AI answer and any medical disclaimer. Layer 2 (Sources panel) and Layer 3 (Details panel) are inline expandable sections that users can open on demand. No backend changes are required — all transformation is client-side.

## Glossary

- **MessageBubble**: The React component that renders a single chat message in the chat feed.
- **AgentBadge**: Component displaying the agent label (e.g. "💊 Drug Information Agent").
- **ToolBadge**: Component displaying the tool label (e.g. "🔍 Knowledge Retrieval Tool").
- **SourceCard**: Component displaying a single retrieved document source with title, organisation, page, and similarity score.
- **SearchStatistics**: Component displaying hybrid search diagnostics (vector count, BM25 count, merged pool, final results, average similarity, search latency).
- **Response_Cleaner**: The client-side utility function that strips embedded metadata lines from the `response` field before rendering.
- **Footer_Action_Bar**: The row of action buttons rendered below the AI answer bubble (Copy, Sources, Details, processing time).
- **Sources_Panel**: The inline collapsible section below the answer bubble that lists document sources.
- **Details_Panel**: The inline collapsible section below the Sources Panel that shows diagnostic metrics and agent/tool information.
- **Confidence_Label**: A human-readable label (High / Medium / Low) derived from the `confidence` field on a `ChatSource` object.
- **Clean_Answer**: The AI answer text after all embedded metadata lines have been stripped by the Response_Cleaner.
- **Metadata_Line**: Any of the following patterns embedded in the `response` string: lines matching `*Answered by: ...*`, `*Tool used: ...*`, the `**🔍 Retrieval Metrics**` block, and `*⏱ Processing time: ...*`.
- **HybridMetrics**: The `hybrid_search_metrics` object in the API response, containing `bm25_used`, `vector_count`, `bm25_count`, `merged_count`, `duplicates_removed`, `final_count`, and `search_time_ms`.

---

## Requirements

### Requirement 1: Response Content Cleaning

**User Story:** As a user, I want to see only the AI's clean answer text without embedded diagnostic labels, so that I can read the response without irrelevant formatting noise.

#### Acceptance Criteria

1. THE Response_Cleaner SHALL remove all lines matching the pattern `*Answered by: ...*` from the `response` string before rendering.
2. THE Response_Cleaner SHALL remove all lines matching the pattern `*Tool used: ...*` from the `response` string before rendering.
3. THE Response_Cleaner SHALL remove the `**🔍 Retrieval Metrics**` block and all lines belonging to that block from the `response` string before rendering.
4. THE Response_Cleaner SHALL remove all lines matching the pattern `*⏱ Processing time: ...*` from the `response` string before rendering.
5. WHEN the `response` string contains no Metadata_Lines, THE Response_Cleaner SHALL execute all removal operations, find no matches, and return the original string unchanged.
6. THE Response_Cleaner SHALL preserve all other markdown formatting in the `response` string, including headings, bold text, lists, tables, and code blocks.

---

### Requirement 2: Layer 1 — Clean Main Response Display

**User Story:** As a user, I want the main chat bubble to show only the answer and medical disclaimer, so that the interface is uncluttered and easy to read.

#### Acceptance Criteria

1. WHEN an AI message is rendered, THE MessageBubble SHALL display the Clean_Answer using the existing ReactMarkdown renderer.
2. WHEN an AI message is rendered, THE MessageBubble SHALL NOT display the AgentBadge in the main response area.
3. WHEN an AI message is rendered, THE MessageBubble SHALL NOT display the ToolBadge in the main response area.
4. WHEN an AI message is rendered, THE MessageBubble SHALL NOT display source cards in the main response area.
5. WHEN an AI message is rendered, THE MessageBubble SHALL NOT display the SearchStatistics component in the main response area.
6. WHEN an AI message is rendered, THE MessageBubble SHALL NOT display raw similarity numbers (e.g. `0.766`) in the main response area.

---

### Requirement 3: Footer Action Bar

**User Story:** As a user, I want a compact action bar below each AI response, so that I can copy the answer or access sources and details on demand.

#### Acceptance Criteria

1. WHEN an AI message is rendered, THE Footer_Action_Bar SHALL display a "📋 Copy" button.
2. WHEN an AI message has at least one source in `metadata.sources`, THE Footer_Action_Bar SHALL display a "📖 Sources (N)" button where N is the count of sources.
3. WHEN an AI message has no sources in `metadata.sources`, THE Footer_Action_Bar SHALL NOT display the Sources button.
4. WHEN an AI message has a non-empty `metadata.hybrid_search_metrics` object, THE Footer_Action_Bar SHALL display a "📊 Details" button.
5. WHEN an AI message has an empty or absent `metadata.hybrid_search_metrics`, THE Footer_Action_Bar SHALL NOT display the Details button.
6. WHEN `metadata.processing_time` is present on an AI message, THE Footer_Action_Bar SHALL display the processing time value in seconds with two decimal places, styled as small and subtle text.
7. THE Footer_Action_Bar SHALL be rendered only for AI messages, not for user messages.

---

### Requirement 4: Copy Button Behaviour

**User Story:** As a user, I want to copy the AI answer to my clipboard with one click, so that I can use the response text elsewhere without copying metadata.

#### Acceptance Criteria

1. WHEN the user clicks the "📋 Copy" button, THE MessageBubble SHALL write the Clean_Answer text to the system clipboard using the Clipboard API.
2. WHEN the clipboard write succeeds, THE MessageBubble SHALL replace the "📋 Copy" button label with "Copied!" for 2 seconds, then restore the original label.
3. IF the clipboard write fails, THEN THE MessageBubble SHALL silently leave the button label unchanged and not throw an unhandled exception.
4. THE Copy button SHALL copy only the Clean_Answer text; it SHALL NOT copy agent labels, tool labels, source metadata, or search metrics.

---

### Requirement 5: Layer 2 — Sources Panel

**User Story:** As a user, I want to expand a sources panel below the answer when I need to see which documents were used, so that I can verify the information without cluttering the default view.

#### Acceptance Criteria

1. WHEN the user clicks the "📖 Sources (N)" button, THE Sources_Panel SHALL expand as an inline collapsible section directly below the answer bubble.
2. WHEN the Sources_Panel is open and the user clicks the Sources button again, THE Sources_Panel SHALL collapse.
3. THE Sources_Panel SHALL be collapsed by default when the message is first rendered.
4. WHEN the Sources_Panel is expanded, THE Sources_Panel SHALL display one entry per source containing: document title, page number, and Confidence_Label.
5. WHEN the Sources_Panel is expanded, THE Sources_Panel SHALL NOT display raw similarity numbers for any source.
6. THE Sources_Panel SHALL render as an inline section within the chat message layout; it SHALL NOT render as a modal or drawer overlay.
7. WHEN an AI message is rendered, THE Footer_Action_Bar SHALL display the Sources button only when at least one source is present in `metadata.sources`.

---

### Requirement 6: Layer 3 — Details Panel

**User Story:** As a developer or power user, I want to expand a details panel to see full diagnostic information for a response, so that I can understand how the answer was retrieved without this information cluttering the UI for regular users.

#### Acceptance Criteria

1. WHEN the user clicks the "📊 Details" button, THE Details_Panel SHALL expand inline below the Sources_Panel position as a collapsible/accordion section.
2. WHEN the Details_Panel is open and the user clicks the Details button again, THE Details_Panel SHALL collapse.
3. THE Details_Panel SHALL be collapsed by default when the message is first rendered.
4. WHEN the Details_Panel is expanded and `metadata.hybrid_search_metrics` is present, THE Details_Panel SHALL display: Search Mode, Vector Results, BM25 Results (when `bm25_used` is true), Merged Pool (when `bm25_used` is true), Duplicates Removed, Final Results, Avg Similarity, Search Latency, and Processing Time.
5. WHEN the Details_Panel is expanded, THE Details_Panel SHALL display the agent label from `metadata.agent_label`.
6. WHEN the Details_Panel is expanded, THE Details_Panel SHALL display the tool label from `metadata.tool_label`.
7. THE Details_Panel SHALL render as an inline section within the chat message layout; it SHALL NOT render as a modal or drawer overlay.
8. WHEN `metadata.hybrid_search_metrics.bm25_used` is false or absent, THE Details_Panel SHALL NOT display BM25 Results or Merged Pool rows.
9. IF `metadata.hybrid_search_metrics` is absent or empty when the Details button is clicked, THEN THE Details_Panel SHALL NOT expand and the Details button SHALL remain in its current visual state.

---

### Requirement 7: Expandable Panel State Management

**User Story:** As a user, I want the Sources and Details panels to operate independently, so that I can open one or both without one affecting the other.

#### Acceptance Criteria

1. THE MessageBubble SHALL maintain independent open/closed state for the Sources_Panel and the Details_Panel.
2. WHEN the Sources_Panel is toggled, THE Details_Panel state SHALL remain unchanged.
3. WHEN the Details_Panel is toggled, THE Sources_Panel state SHALL remain unchanged.
4. WHEN a new AI message is appended to the chat feed, THE Sources_Panel and Details_Panel for ALL messages in the chat feed SHALL be forced to the collapsed state.

---

### Requirement 8: Response Cleaner Round-Trip Property

**User Story:** As a developer, I want confidence that the Response_Cleaner produces stable, deterministic output, so that rendered content is consistent and safe to cache.

#### Acceptance Criteria

1. FOR ALL Clean_Answer strings (strings containing no Metadata_Lines), applying the Response_Cleaner SHALL return a string equal to the input (idempotence property).
2. FOR ALL `response` strings, applying the Response_Cleaner twice SHALL produce the same result as applying it once (idempotence property).
3. THE Response_Cleaner SHALL handle an empty string input by returning an empty string.
4. THE Response_Cleaner SHALL handle a `response` string consisting entirely of Metadata_Lines by returning an empty string or a blank string containing only whitespace.
