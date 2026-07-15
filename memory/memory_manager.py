"""
Memory Manager Module
─────────────────────
Manages conversation history using LangChain's ChatMessageHistory.
Provides save, load, and clear operations for chat history.
"""

from langchain_community.chat_message_histories import ChatMessageHistory
from langchain_core.messages import HumanMessage, AIMessage

from .session import Session


class MemoryManager:
    """
    Manages conversational memory for the Health Assistant.

    Responsibilities:
        - Maintain chat history (Human + AI messages)
        - Manage user session information
        - Provide history for prompt injection
    """

    def __init__(self, session_id: str = "default"):
        self.default_session_id = session_id
        # Scoped chat histories and sessions keyed by (user_id, conversation_id)
        self._scoped_histories = {}
        self._scoped_sessions = {}

        # Legacy/default fallbacks
        self.session = Session(session_id)
        self.chat_history = ChatMessageHistory()

    def _get_history(self, user_id: str | None = None, conversation_id: str | None = None) -> ChatMessageHistory:
        if user_id is None or conversation_id is None:
            return self.chat_history
        key = (user_id, conversation_id)
        if key not in self._scoped_histories:
            self._scoped_histories[key] = ChatMessageHistory()
        return self._scoped_histories[key]

    def _get_session(self, user_id: str | None = None, conversation_id: str | None = None) -> Session:
        if user_id is None or conversation_id is None:
            return self.session
        key = (user_id, conversation_id)
        if key not in self._scoped_sessions:
            self._scoped_sessions[key] = Session(conversation_id)
        return self._scoped_sessions[key]

    def add_user_message(self, message: str, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Store a human message in chat history."""
        self._get_history(user_id, conversation_id).add_user_message(message)

    def add_ai_message(self, message: str, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Store an AI message in chat history."""
        self._get_history(user_id, conversation_id).add_ai_message(message)

    def save_conversation(self, user_message: str, ai_message: str, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Save a complete conversation turn (user question + AI response)."""
        self.add_user_message(user_message, user_id, conversation_id)
        self.add_ai_message(ai_message, user_id, conversation_id)

    def get_chat_history(self, user_id: str | None = None, conversation_id: str | None = None) -> list:
        """Return the full list of messages."""
        return self._get_history(user_id, conversation_id).messages

    def get_formatted_history(self, max_messages: int = 20, user_id: str | None = None, conversation_id: str | None = None) -> str:
        """
        Return chat history formatted as a string for prompt injection.

        Args:
            max_messages: Maximum number of recent messages to include.
                           Keeps the prompt within token limits.
            user_id: User identifier for scoped memory lookup.
            conversation_id: Conversation identifier for scoped memory lookup.

        Returns:
            A formatted string of the conversation history.
        """
        messages = self.get_chat_history(user_id, conversation_id)
        # Keep only the most recent messages to avoid token overflow
        recent = messages[-max_messages:] if len(messages) > max_messages else messages

        if not recent:
            return "No previous conversation."

        formatted_lines = []
        for msg in recent:
            if isinstance(msg, HumanMessage):
                formatted_lines.append(f"User: {msg.content}")
            elif isinstance(msg, AIMessage):
                formatted_lines.append(f"Assistant: {msg.content}")

        return "\n".join(formatted_lines)

    def clear_history(self, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Clear all chat history."""
        self._get_history(user_id, conversation_id).clear()

    def clear_session(self, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Clear user session info."""
        self._get_session(user_id, conversation_id).clear()

    def clear_all(self, user_id: str | None = None, conversation_id: str | None = None) -> None:
        """Clear both chat history and session info."""
        self.clear_history(user_id, conversation_id)
        self.clear_session(user_id, conversation_id)

        # Also clear legacy if no user_id/conv_id specified
        if user_id is None or conversation_id is None:
            self.chat_history.clear()
            self.session.clear()
            # Clear all scoped history as well when clearing globally
            self._scoped_histories.clear()
            self._scoped_sessions.clear()

    def get_message_count(self, user_id: str | None = None, conversation_id: str | None = None) -> int:
        """Return the number of messages in history."""
        return len(self.get_chat_history(user_id, conversation_id))

