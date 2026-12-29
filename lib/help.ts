export const HELP_TOPICS = [
  { id: "safety", label: "Someone worries me" },
  { id: "account", label: "My account or profile" },
  { id: "hangout", label: "A hangout" },
  { id: "problem", label: "Something isn't working" },
  { id: "other", label: "Something else" },
] as const

export type HelpTopic = (typeof HELP_TOPICS)[number]["id"]

export const MAX_HELP_LENGTH = 1000
/** How many messages someone can have waiting for an answer. */
export const MAX_HELP_WAITING = 3

export const HELP_QUESTIONS = [
  {
    question: "Someone asked me for money. What should I do?",
    answer:
      "Don't send anything, however urgent it sounds. Open the chat, tap the menu at the top and choose Report. You can block them there too. They won't be told.",
  },
  {
    question: "Why can't I send my phone number or a voice note?",
    answer:
      "In a private chat, phone numbers and voice notes open 7 days after you both like each other. That gives you time to notice if something is wrong. Neither is allowed in a community, because anyone can join one.",
  },
  {
    question: "Why can't other people see my photo?",
    answer:
      "The Bondii team checks every photo first. You only show up to other members once a photo is approved. If we turn one down, Edit profile tells you why.",
  },
  {
    question: "How do I stop someone from writing to me?",
    answer:
      "Open their profile or your chat, tap the menu at the top and choose Block. You stop seeing each other everywhere, and they aren't told.",
  },
  {
    question: "Who can see when I'm online?",
    answer:
      "Only people you like who like you back. They see a green dot while you have Bondii open. To turn it off, go to Edit profile and switch off Show when I'm online.",
  },
  {
    question: "How do paid hangouts work?",
    answer:
      "Only the Bondii team can charge for a hangout. Open it, get a ticket, and your code shows on the page. Leave more than 24 hours before it starts and you get your money back. If we cancel, everyone does. Payments are a test for now, so no real money is taken. If a member asks you to pay them, report them.",
  },
  {
    question: "What does Premium give me?",
    answer:
      "More filters, a second look at people you passed on, and 10% off paid hangouts. You pay once for 30 or 90 days, and it never renews by itself. Meeting people, seeing who likes you, chatting and safety stay free. Other members can't see that you have it. Payments are a test for now.",
  },
  {
    question: "How do gifts work?",
    answer:
      "In a private chat, tap the gift next to the message box. The other person gets a picture in the chat. Nothing is delivered, it can't be turned into money, and you can't get your money back. A gift never means someone owes you anything. If someone keeps asking you for gifts, report them. Payments are a test for now.",
  },
  {
    question: "Can I take a break without deleting my account?",
    answer:
      "Yes. Go to Edit profile and choose Pause my account. New people can't find you, and your chats stay. You can come back whenever you want.",
  },
  {
    question: "How do I delete my account?",
    answer:
      "Go to the bottom of Edit profile and choose Delete my account. Your profile, photos, likes and messages go for good.",
  },
]
