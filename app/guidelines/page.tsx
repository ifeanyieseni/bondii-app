import type { Metadata } from "next"
import Link from "next/link"
import { BackButton } from "@/components/navigation/BackButton"
import { inlineLinkClassName } from "@/lib/form-styles"
import { GUIDELINES, GUIDELINES_UPDATED, SAFETY_TIPS } from "@/lib/guidelines"

export const metadata: Metadata = {
  title: "Community guidelines | Bondii",
  description: "The rules everyone on Bondii agrees to, and how to stay safe when you meet.",
}

const listClassName = "flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-white/80"

export default function GuidelinesPage() {
  return (
    <div className="min-h-svh bg-black text-white">
      <main className="mx-auto flex w-full max-w-md flex-col gap-8 px-6 pt-safe-6 pb-16">
        <BackButton />

        <header className="flex flex-col gap-3">
          <h1 className="text-h1">Community guidelines</h1>
          <p className="text-sm leading-relaxed text-white/80">
            Bondii is a place for Christians to find relationships, friends and good company,
            from local communities to picnics and Valentine solo dates. These rules apply to
            everyone, in profiles, in chats, in communities and when you meet in person.
          </p>
          <p className="text-xs text-white/60">Last updated {GUIDELINES_UPDATED}</p>
        </header>

        <ol className="flex flex-col gap-8">
          {GUIDELINES.map((rule, index) => (
            <li key={rule.title} className="flex flex-col gap-3">
              <h2 className="flex gap-2 text-h3">
                <span className="text-brand-gold tabular-nums">{index + 1}.</span>
                {rule.title}
              </h2>
              <ul className={listClassName}>
                {rule.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <section id="meeting" className="flex flex-col gap-3 border-t border-white/10 pt-8">
          <h2 className="text-h3">When you meet in person</h2>
          <ul className={listClassName}>
            {SAFETY_TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3 border-t border-white/10 pt-8">
          <h2 className="text-h3">If someone breaks these rules</h2>
          <p className="text-sm leading-relaxed text-white/80">
            Stop replying and keep screenshots of what happened. If you are in danger, call the
            emergency services first: 112 in Nigeria, or your local emergency number. Then report the
            person from their profile or chat, or{" "}
            <Link href="/help" className={inlineLinkClassName}>message the Bondii team</Link>.
          </p>
          <p className="text-sm leading-relaxed text-white/80">
            Sexual content closes an account straight away. For everything else, we may remove
            content, suspend an account or close it for good, depending on how serious it is. We may
            also pass threats, abuse or fraud to the police.
          </p>
        </section>
      </main>
    </div>
  )
}
