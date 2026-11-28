/**
 * Requirement-to-evidence matching. Every job requirement is compared with
 * every resume unit by cosine similarity; the closest unit becomes that
 * requirement’s evidence. Vectors arrive L2-normalised, so cosine is a dot product.
 */

export const KIND_WEIGHT = { required: 1, responsibility: 0.6, preferred: 0.4 };

export function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) sum += a[i] * b[i];
  return sum;
}

export function classify(similarity, { strong, partial }) {
  if (similarity >= strong) return "strong";
  if (similarity >= partial) return "partial";
  return "missing";
}

/**
 * Credit in [0, 1]: nothing below `partial` (a near miss is still a miss),
 * half at `partial`, rising linearly to full at `strong`.
 */
export function credit(similarity, { strong, partial }) {
  if (similarity >= strong) return 1;
  if (similarity < partial) return 0;
  return 0.5 + (0.5 * (similarity - partial)) / (strong - partial);
}

export function matchRequirements({ requirements, requirementVectors, units, unitVectors, thresholds }) {
  const matched = requirements.map((requirement, index) => {
    let best = -1;
    let bestIndex = -1;
    for (let j = 0; j < unitVectors.length; j += 1) {
      const score = dot(requirementVectors[index], unitVectors[j]);
      if (score > best) {
        best = score;
        bestIndex = j;
      }
    }
    const similarity = Math.max(0, Math.min(1, best));
    const match = classify(similarity, thresholds);
    return {
      text: requirement.text,
      kind: requirement.kind,
      similarity: Math.round(similarity * 1000) / 1000,
      match,
      // A unit that only weakly resembles the requirement is not evidence.
      evidence:
        match === "missing" || bestIndex < 0
          ? undefined
          : { text: units[bestIndex].text, section: units[bestIndex].section },
    };
  });

  let weighted = 0;
  let total = 0;
  const coverage = { strong: 0, partial: 0, missing: 0 };
  for (const item of matched) {
    const weight = KIND_WEIGHT[item.kind] ?? 0.5;
    weighted += weight * credit(item.similarity, thresholds);
    total += weight;
    coverage[item.match] += 1;
  }

  return {
    requirements: matched,
    coverage,
    evidenceScore: total === 0 ? 0 : Math.round((weighted / total) * 100),
  };
}
