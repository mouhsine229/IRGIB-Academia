export function effectiveDeadline(startedAt, durationMinutes, sessionClosesAt) {
  const elapsedDeadline = new Date(new Date(startedAt).getTime() + durationMinutes * 60_000);
  return elapsedDeadline < new Date(sessionClosesAt) ? elapsedDeadline : new Date(sessionClosesAt);
}
export function acceptsAnswer(now, dueAt, sessionClosesAt) {
  const instant = new Date(now).getTime();
  return instant <= new Date(dueAt).getTime() && instant <= new Date(sessionClosesAt).getTime();
}
export function scoreOnTwenty(answers, questions) {
  if (!questions.length) return 0;
  const available = new Map(questions.map(q => [q.id, q]));
  const earned = answers.reduce((sum, answer) => {
    const question = available.get(answer.questionId);
    return sum + (question && question.correctAnswer === answer.choice ? Number(question.points) : 0);
  }, 0);
  const total = questions.reduce((sum, q) => sum + Number(q.points), 0);
  return total ? Math.round((earned / total) * 2000) / 100 : 0;
}
