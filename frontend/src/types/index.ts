export interface ChatSource {
  title: string;
  page: string;
  organization: string;
  similarity: number;
  confidence: string;
}

export interface HybridMetrics {
  bm25_used?: boolean;
  vector_count?: number;
  bm25_count?: number;
  merged_count?: number;
  duplicates_removed?: number;
  final_count?: number;
  search_time_ms?: number;
}

export interface ChatResponse {
  response: string;
  agent_type: string;
  agent_label: string;
  intent: string;
  tool_name: string;
  tool_label: string;
  needs_retrieval: boolean;
  confidence: string;
  avg_similarity: number;
  processing_time: number;
  sources: ChatSource[];
  hybrid_search_metrics: HybridMetrics;
  calculator_output: string;
  doc_analysis_output: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  metadata?: Partial<ChatResponse>;
}

export interface Document {
  id: string;
  title: string;
  filename: string;
  category: string;
  organization: string;
  indexed: boolean;
  chunk_count: number;
  upload_date: string;
  source: string;
  version: string;
}

export interface ComponentStatus {
  name: string;
  status: string;
  detail: string;
  latency_ms: number;
  is_healthy: boolean;
}

export interface RuleEngineMetrics {
  enabled: boolean;
  total_requests: number;
  bypass_rate: number;
  average_time_ms: number;
  matches: {
    greeting: number;
    calculator: number;
    nutrition: number;
    emergency: number;
    validation: number;
    disclaimer: number;
  };
  blocked_uploads: {
    unsupported_files: number;
    oversized_files: number;
  };
  emergency_queries_count: number;
  disclaimer_count: number;
}

export interface SystemStatus {
  components: ComponentStatus[];
  document_count: number;
  chunk_count: number;
  agent_count: number;
  tool_count: number;
  overall_healthy: boolean;
  check_time_ms: number;
  rule_engine?: RuleEngineMetrics;
}

export interface AgentUsageStat {
  count: number;
  percentage: number;
}

export interface PerformanceMetrics {
  avg_rule_engine_ms: number;
  avg_retrieval_ms: number;
  avg_gemini_ms: number;
  avg_total_ms: number;
}

export interface AnalyticsData {
  total_queries: number;
  avg_response_time: number;
  avg_retrieval_time: number;
  agent_usage: Record<string, AgentUsageStat>;
  tool_usage: Record<string, number>;
  cache_hits: number;
  total_with_retrieval: number;
  performance?: PerformanceMetrics;
}

export interface CalculatorResult {
  calculation: string;
  result: Record<string, any>;
  formatted: string;
}
