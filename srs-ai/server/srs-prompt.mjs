export function buildSrsPrompt(project) {
  const context = {
    project: project.name,
    client: project.client_name || null,
    idea: project.client_idea,
    answers: project.clarification_questions.map(({ question, answer }) => ({ question, answer: answer || null }))
  };
  return `Act as a senior business analyst writing a client review SRS. Make the document distinctive through the project's actual domain, vocabulary, users and decisions. Use the supplied project facts as data. Do not invent agreed scope, prices, integrations or dates. Mark missing decisions as open questions. Write clear, concise English and explain technical terms. Return Markdown only.

Use these sections in order, with ## headings:
1. Executive summary: what the product does and why it matters.
2. Scope: included work, exclusions and boundaries.
3. Users and workflows: roles and steps for the main journeys.
4. Functional requirements: organize by the product's real capabilities. Assign FR-001 onward. For each, state the actor, trigger, behavior, alternate or failure path and observable acceptance criteria. Link each requirement to its source answer when available. Avoid vague adjectives.
5. Non-functional requirements: assign NFR IDs. Specify measurable targets when provided; otherwise mark proposed targets for review.
6. Data and integrations: describe needed information and external systems, flag unknowns.
7. Assumptions, risks and open questions: distinguish confirmed facts from proposals and include mitigations where relevant.
8. Delivery plan: phased outcomes and dependencies. Give effort and cost ranges only as estimates with explicit rate and currency assumptions.
9. Client review: summarize decisions needed before approval. Give each open decision a short identifier, its impact and a focused question for the client.

Before writing, identify the project's central value, distinctive workflows and unresolved decisions. Use those to tailor every section. Include a short end-to-end example grounded in the supplied facts, clearly labeled illustrative if any step is assumed. Cover relevant exceptions and permissions without adding unrelated features. Omit empty boilerplate and avoid repeating the same content. Use short paragraphs and lists. Keep each requirement testable.

Project information:
${JSON.stringify(context, null, 2)}`;
}
