"use client";

import Citation from "@/components/Citation";
import { citedIds, isNotFoundReply, parseCitations } from "@/lib/citations";
import type { Message, Source } from "@/lib/types";

type Props = {
  message: Message;
  isStreaming?: boolean;
  onOpenSource: (source: Source) => void;
};

/** Sources to list under an answer: the cited ones, or all retrieved ones if the model forgot to cite. */
function sourcesToShow(content: string, sources: Source[]): Source[] {
  if (isNotFoundReply(content) || sources.length === 0) return [];
  const byId = new Map(sources.map((s) => [s.id, s]));
  const cited = citedIds(content, new Set(byId.keys()));
  return cited.length > 0 ? cited.map((id) => byId.get(id)!) : sources;
}

export default function ChatMessage({ message, isStreaming = false, onOpenSource }: Props) {
  if (message.role === "user") {
    return (
      <div data-testid={`message-${message.id}`} className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-accent px-4 py-2 text-white">
          {message.content}
        </p>
      </div>
    );
  }

  const sources = message.sources ?? [];
  const byId = new Map(sources.map((s) => [s.id, s]));
  const parts = parseCitations(message.content, new Set(byId.keys()));
  const listed = isStreaming ? [] : sourcesToShow(message.content, sources);

  return (
    <div data-testid={`message-${message.id}`} className="flex flex-col gap-2">
      <div className="max-w-[95%] rounded-2xl rounded-bl-sm bg-surface px-4 py-3">
        {message.content === "" && isStreaming ? (
          <p className="text-muted">Searching your docs...</p>
        ) : (
          <p className="whitespace-pre-wrap leading-relaxed">
            {parts.map((part, i) =>
              part.type === "text" ? (
                <span key={i}>{part.text}</span>
              ) : (
                <Citation key={i} source={byId.get(part.id)!} onOpen={onOpenSource} />
              ),
            )}
          </p>
        )}
      </div>

      {listed.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium text-muted">Sources</p>
          <ul className="flex flex-wrap gap-1.5">
            {listed.map((source) => (
              <li key={source.id} className="max-w-full">
                <Citation source={source} onOpen={onOpenSource} variant="full" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
