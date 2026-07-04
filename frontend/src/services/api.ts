import axios from "axios";
import { 
  ChatResponse, 
  Document, 
  SystemStatus, 
  AnalyticsData, 
  CalculatorResult 
} from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const apiService = {
  // Chat
  async chat(query: string, threadId: string = "default"): Promise<ChatResponse> {
    const response = await api.post<ChatResponse>("/chat", { query, thread_id: threadId });
    return response.data;
  },

  async clearMemory(): Promise<void> {
    await api.post("/clear-memory");
  },

  // Documents
  async listDocuments(): Promise<Document[]> {
    const response = await api.get<Document[]>("/documents");
    return response.data;
  },

  async getDocument(id: string): Promise<Document> {
    const response = await api.get<Document>(`/documents/${id}`);
    return response.data;
  },

  async deleteDocument(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
  },

  async uploadDocument(file: File, title: string, category: string, organization: string) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("category", category);
    formData.append("organization", organization);

    const response = await api.post("/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  // Status & Analytics
  async getSystemStatus(): Promise<SystemStatus> {
    const response = await api.get<SystemStatus>("/status");
    return response.data;
  },

  async getAnalytics(): Promise<AnalyticsData> {
    const response = await api.get<AnalyticsData>("/analytics");
    return response.data;
  },

  async getWorkflowTopology() {
    const response = await api.get("/workflow");
    return response.data;
  },

  // Calculator
  async calculate(data: any): Promise<CalculatorResult> {
    const response = await api.post<CalculatorResult>("/calculator", data);
    return response.data;
  }
};
