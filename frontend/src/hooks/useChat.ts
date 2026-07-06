/**
 * useChat — Chat state management with request cancellation.
 *
 * Features:
 *  - AbortController: Cancels in-flight requests when a new message is sent
 *  - User-friendly error messages via getErrorMessage()
 *  - Integrates with the centralized API client's retry logic
 */

import { useState, useCallback, useRef } from "react";
import { Message, ChatResponse } from "@/types";
import { apiService, getErrorMessage } from "@/services/api";
import { v4 as uuidv4 } from "uuid";

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [threadId] = useState(() => uuidv4());

  // Track the current in-flight request's AbortController
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim()) return;

      // Cancel any in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      const userMessage: Message = {
        id: uuidv4(),
        role: "user",
        content,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

      // Create a new AbortController for this request
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const response = await apiService.chat(
          content,
          threadId,
          controller.signal
        );

        const aiMessage: Message = {
          id: uuidv4(),
          role: "assistant",
          content: response.response,
          timestamp: new Date(),
          metadata: response,
        };

        setMessages((prev) => [...prev, aiMessage]);
      } catch (error) {
        // Don't show an error if the request was intentionally cancelled
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        console.error("Chat error:", error);

        const errorMessage: Message = {
          id: uuidv4(),
          role: "assistant",
          content: getErrorMessage(error),
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        // Only clear loading if this controller is still the active one
        if (abortControllerRef.current === controller) {
          setIsLoading(false);
          abortControllerRef.current = null;
        }
      }
    },
    [threadId]
  );

  const clearChat = useCallback(async () => {
    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    try {
      await apiService.clearMemory();
      setMessages([]);
    } catch (error) {
      console.error("Failed to clear chat memory:", error);
    }
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    clearChat,
  };
}
