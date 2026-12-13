import React from 'react';
import { AssistantRuntimeProvider, ThreadPrimitive, useExternalStoreRuntime } from '@assistant-ui/react';
import { useAppStore } from '../store/appStore';
import { useChat } from '../hooks/useChat';
import { HomeScreen } from '../components/Home/HomeScreen';
import { ChatConversation } from '../components/Chat/ChatConversation';
import type { ChatMessage, MessageAttachment } from '../types/chat';

// Only project display text into the thread. ARH owns tool replay, attachments and transport.
function toThreadMessage(message: ChatMessage) {
  return {
    id: message.id,
    role: message.role === 'user' ? 'user' as const : 'assistant' as const,
    content: [{ type: 'text' as const, text: message.content || '' }],
    createdAt: new Date(message.timestamp),
  };
}

export const ChatPage: React.FC = () => {
  const messages = useAppStore(state => state.messages);
  const { sendMessage, regenerate, stopGeneration, isGenerating } = useChat();
  const runtime = useExternalStoreRuntime<ChatMessage>({
    messages,
    isRunning: isGenerating,
    convertMessage: toThreadMessage,
    onNew: async message => {
      const text = message.content.map(part => part.type === 'text' ? part.text : '').join('');
      if (text.trim()) await sendMessage(text);
    },
    onCancel: async () => { stopGeneration(); },
  });

  function submit(text: string, attachments?: MessageAttachment[]) {
    if (attachments?.length) return sendMessage(text, attachments);
    runtime.thread.append({ role: 'user', content: [{ type: 'text', text }] });
  }

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Root className="flex-1 flex flex-col w-full bg-[#111312]">
        {messages.length === 0 ? (
          <HomeScreen onSendMessage={submit} />
        ) : (
          <ChatConversation onSendMessage={submit} onRegenerate={regenerate} />
        )}
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
};

export default ChatPage;
