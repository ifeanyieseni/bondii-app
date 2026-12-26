interface BothAnswersProps {
  name: string
  mine: string
  theirs: string
}

/** The two answers to a question, side by side in meaning, one under the other on screen. */
export function BothAnswers({ name, mine, theirs }: BothAnswersProps) {
  return (
    <dl className="flex flex-col gap-3">
      {[
        { who: name, words: theirs },
        { who: "You", words: mine },
      ].map(({ who, words }, index) => (
        <div key={index} className="flex flex-col gap-0.5 border-l-2 border-brand-gold pl-3">
          <dt className="text-xs text-muted-foreground">{who}</dt>
          <dd className="text-sm wrap-anywhere whitespace-pre-wrap">{words}</dd>
        </div>
      ))}
    </dl>
  )
}
