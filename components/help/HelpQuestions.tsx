import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { HELP_QUESTIONS } from "@/lib/help"

export function HelpQuestions() {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">Common questions</h2>
      <Accordion type="single" collapsible>
        {HELP_QUESTIONS.map(({ question, answer }) => (
          <AccordionItem key={question} value={question}>
            <AccordionTrigger>{question}</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">{answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
