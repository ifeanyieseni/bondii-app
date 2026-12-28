"use client"

import { useMutation } from "convex/react"
import { useEffect, useState } from "react"
import { api } from "@/convex/_generated/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { formatWhen } from "@/lib/format-chat"
import { HELP_TOPICS, MAX_HELP_LENGTH, type HelpTopic } from "@/lib/help"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

/** A question for the team, and the ones you sent before with their answers. */
export function MessageUs({ topic: firstTopic }: { topic?: HelpTopic }) {
  const ask = useMutation(api.help.ask)
  const [topic, setTopic] = useState<HelpTopic | "">(firstTopic ?? "")
  const [body, setBody] = useState("")
  const [isSent, setIsSent] = useState(false)
  const { run, isBusy, error, setError } = useBusy()

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSent(false)
    if (topic === "") return setError("Choose what it's about")
    if (!body.trim()) return setError("Tell us what you need help with")
    if (!(await run(() => ask({ topic, body })))) return
    setBody("")
    setIsSent(true)
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Message us</h2>
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="help-topic">What is it about?</FieldLabel>
            <Select value={topic} onValueChange={(value) => setTopic(value as HelpTopic)}>
              <SelectTrigger id="help-topic" className="w-full">
                <SelectValue placeholder="Choose one" />
              </SelectTrigger>
              <SelectContent position="popper">
                {HELP_TOPICS.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="help-body">Your message</FieldLabel>
            <Textarea
              id="help-body"
              rows={4}
              maxLength={MAX_HELP_LENGTH}
              value={body}
              aria-invalid={!!error}
              onChange={(event) => {
                setBody(event.target.value)
                setIsSent(false)
              }}
            />
            <FieldDescription>
              Only the Bondii team sees this. If you are in danger, call 112 first.
            </FieldDescription>
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <Button type="submit" size="lg" disabled={isBusy}>
            {isBusy ? "Sending…" : "Send message"}
          </Button>
          {isSent && (
            <p role="status" className="text-sm">Sent. Our answer will show up on this page.</p>
          )}
        </form>
      </section>
      <SentMessages />
    </>
  )
}

function SentMessages() {
  const messages = useMemberQuery(api.help.mine, {})
  const unread = useMemberQuery(api.help.unread, {})
  const markRead = useMutation(api.help.markRead)

  useEffect(() => {
    // Nothing to tell the person if this fails. The dot goes away next time.
    if (unread) markRead().catch(console.error)
  }, [unread, markRead])

  if (messages === undefined) {
    return (
      <div role="status">
        <span className="sr-only">Loading your messages</span>
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    )
  }
  if (messages.length === 0) return null // The form above is all there is to do.

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">Your messages</h2>
      <ul className="flex flex-col gap-4">
        {messages.map(({ _id, body, sentAt, isAnswered, reply }) => (
          <li key={_id}>
            <Card size="sm">
              <CardHeader>
                <CardDescription>{formatWhen(sentAt)}</CardDescription>
                <CardAction>
                  <Badge variant={reply ? "default" : "secondary"}>
                    {reply ? "Answered" : isAnswered ? "Closed" : "Waiting"}
                  </Badge>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="wrap-anywhere whitespace-pre-wrap">{body}</p>
                {reply && (
                  <div className="flex flex-col gap-0.5 border-l-2 border-border pl-3">
                    <p className="text-xs text-muted-foreground">Bondii team</p>
                    <p className="wrap-anywhere whitespace-pre-wrap">{reply}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
