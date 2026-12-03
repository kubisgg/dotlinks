export function buildDescription(bio, links, missingBio) {
  const bioSentence = !bio ? missingBio : /[.!?…]$/.test(bio) ? bio : `${bio}.`;
  // LINKS_URL can answer 200 with an error object instead of the list.
  if (!Array.isArray(links) || links.length === 0) return bioSentence;
  return `${bioSentence} ${links.map((l) => l.label).join(", ")} in one terminal.`;
}
