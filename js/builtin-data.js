/* Backup copy of questions.json and quotes.json.
   Browsers block a page opened straight from a folder from reading .json files,
   so this copy is used then. Edit the .json files, not this one (see README). */
window.ASCEND = window.ASCEND || {};
ASCEND.BUILTIN = {
questions: [
  {
    "id": "example-1",
    "tier": "F",
    "type": "multiple_choice",
    "question": "PLACEHOLDER QUESTION 1: Replace this text with your own question. (For now, pick \"Correct answer\".)",
    "choices": ["Correct answer", "Wrong answer 1", "Wrong answer 2", "Wrong answer 3"],
    "answer": "Correct answer",
    "explanation": "PLACEHOLDER: Explain why the answer is right. This shows after every answer."
  },
  {
    "id": "example-2",
    "tier": "F",
    "type": "typed",
    "question": "PLACEHOLDER QUESTION 2: This one is typed. (For now, type the word: example)",
    "answer": "example",
    "explanation": "PLACEHOLDER: Capital letters and extra spaces don't matter in typed answers."
  },
  {
    "id": "example-3",
    "tier": "E",
    "type": "multiple_choice",
    "question": "PLACEHOLDER QUESTION 3: This one belongs to tier E. (For now, pick \"Correct answer\".)",
    "choices": ["Wrong answer 1", "Correct answer", "Wrong answer 2"],
    "answer": "Correct answer",
    "explanation": "PLACEHOLDER: Tier E questions start appearing once you reach rank E."
  }
]
,
quotes: {
  "F": { "quote": "Everyone starts at the bottom. Most stay there.", "glow": "Most stay there." },
  "E": { "quote": "You moved. That already puts you ahead of the ones who only talk.", "glow": "the ones who only talk." },
  "D": { "quote": "The hunger is waking up. Feed it, or it feeds on you.", "glow": "it feeds on you." },
  "C": { "quote": "Your old self is starting to fear you.", "glow": "fear you." },
  "B": { "quote": "They used to look past you. Now they look away.", "glow": "they look away." },
  "A": { "quote": "You are no longer chasing anything. You are what gets chased.", "glow": "what gets chased." },
  "S": { "quote": "There is nothing left above you. Only what you devour next.", "glow": "what you devour next." }
}
};
