import {
  ChatDocsSearch,
  ChatFollowUps,
  ChatForm,
  ChatLoading,
  ChatMessages,
  ChatModelNotice,
  ChatStarters,
  ChatWhen,
  DocsChat,
} from "@/components/docs-chat/docs-chat"
import { ModelScores } from "@/components/docs-chat/model-scores"

export function AskPage() {
  return (
    <DocsChat>
      <div className="not-content flex min-w-0 flex-col gap-4">
        <ChatWhen mode="checking">
          <ChatModelNotice />
        </ChatWhen>
        <ChatWhen mode="model">
          <ChatLoading />
          <ChatMessages />
          <ChatFollowUps />
          <ChatForm />
          <ChatStarters />
          <ChatModelNotice />
          <ModelScores />
          <p className="text-xs text-muted-foreground">
            An in-browser model can be wrong. Check the docs before you ship.
          </p>
        </ChatWhen>
        <ChatWhen mode="search">
          <ChatDocsSearch />
        </ChatWhen>
        <ChatWhen mode="failed">
          <p role="alert" className="text-sm text-destructive">
            Could not load the docs index. Use the search bar above instead.
          </p>
        </ChatWhen>
      </div>
    </DocsChat>
  )
}
