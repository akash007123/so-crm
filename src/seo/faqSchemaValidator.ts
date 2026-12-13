import type { FaqItem } from '../data/crmContentData';

export interface FaqSchemaQuestionNode {
  '@type': 'Question';
  name: string;
  acceptedAnswer: {
    '@type': 'Answer';
    text: string;
  };
}

export interface FaqPageSchemaNode {
  '@type': 'FAQPage';
  '@id': string;
  mainEntity: FaqSchemaQuestionNode[];
}

export interface FaqSchemaValidationResult {
  valid: boolean;
  errors: string[];
  questionCount: number;
}

const DISALLOWED_SCRIPT_OR_TAG_RE = /<\s*script\b|<\s*iframe\b/i;

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

/**
 * Validates a Schema.org FAQPage JSON-LD node against Google Rich Results guidelines
 * and optionally verifies 1:1 parity against the visible FAQ items rendered on the page.
 */
export function validateFaqPageSchema(
  node: unknown,
  visibleFaqs?: FaqItem[]
): FaqSchemaValidationResult {
  const errors: string[] = [];

  if (!node || typeof node !== 'object') {
    return { valid: false, errors: ['FAQPage schema node must be a non-null object.'], questionCount: 0 };
  }

  const candidate = node as Record<string, unknown>;
  if (candidate['@type'] !== 'FAQPage') {
    errors.push(`Expected @type "FAQPage", received "${String(candidate['@type'])}".`);
  }

  if (typeof candidate['@id'] !== 'string' || !candidate['@id'].trim()) {
    errors.push('FAQPage node must include a non-empty @id.');
  }

  if (!Array.isArray(candidate.mainEntity) || candidate.mainEntity.length === 0) {
    errors.push('FAQPage.mainEntity must be a non-empty array of Question objects.');
    return { valid: false, errors, questionCount: 0 };
  }

  const mainEntity = candidate.mainEntity;
  const seenQuestions = new Set<string>();

  mainEntity.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`mainEntity[${idx}] must be an object.`);
      return;
    }

    const q = entry as Record<string, unknown>;
    if (q['@type'] !== 'Question') {
      errors.push(`mainEntity[${idx}].@type must be "Question".`);
    }

    const questionText = normalizeText(q.name);
    if (questionText.length < 5) {
      errors.push(`mainEntity[${idx}].name must be a meaningful question (min 5 chars).`);
    }
    if (DISALLOWED_SCRIPT_OR_TAG_RE.test(questionText)) {
      errors.push(`mainEntity[${idx}].name contains disallowed HTML tags.`);
    }

    const dedupeKey = questionText.toLowerCase();
    if (dedupeKey && seenQuestions.has(dedupeKey)) {
      errors.push(`Duplicate FAQ question detected at mainEntity[${idx}]: "${questionText}".`);
    }
    seenQuestions.add(dedupeKey);

    const ans = q.acceptedAnswer as Record<string, unknown> | undefined;
    if (!ans || typeof ans !== 'object') {
      errors.push(`mainEntity[${idx}].acceptedAnswer is required.`);
      return;
    }
    if (ans['@type'] !== 'Answer') {
      errors.push(`mainEntity[${idx}].acceptedAnswer.@type must be "Answer".`);
    }

    const answerText = normalizeText(ans.text);
    if (answerText.length < 10) {
      errors.push(`mainEntity[${idx}].acceptedAnswer.text must be a complete answer (min 10 chars).`);
    }
    if (DISALLOWED_SCRIPT_OR_TAG_RE.test(answerText)) {
      errors.push(`mainEntity[${idx}].acceptedAnswer.text contains disallowed HTML tags.`);
    }
  });

  // Strict 1:1 visible-content parity check (required by Google FAQPage structured data policy)
  if (visibleFaqs) {
    if (mainEntity.length !== visibleFaqs.length) {
      errors.push(
        `FAQPage count mismatch: schema has ${mainEntity.length} items, visible page has ${visibleFaqs.length}.`
      );
    } else {
      visibleFaqs.forEach((visibleItem, idx) => {
        const schemaItem = mainEntity[idx] as Record<string, unknown>;
        const schemaQ = normalizeText(schemaItem?.name);
        const schemaA = normalizeText((schemaItem?.acceptedAnswer as Record<string, unknown>)?.text);
        if (schemaQ !== normalizeText(visibleItem.question)) {
          errors.push(`Question mismatch at index ${idx} between schema and visible FAQ.`);
        }
        if (schemaA !== normalizeText(visibleItem.answer)) {
          errors.push(`Answer mismatch at index ${idx} between schema and visible FAQ.`);
        }
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    questionCount: mainEntity.length,
  };
}

/**
 * Builds and validates a Schema.org FAQPage node from visible page FAQ items.
 * Returns null if the resulting node fails validation so invalid JSON-LD is never emitted.
 */
export function buildValidatedFaqPageNode(
  canonicalUrl: string,
  visibleFaqs: FaqItem[]
): FaqPageSchemaNode | null {
  if (!visibleFaqs || visibleFaqs.length === 0) return null;

  const node: FaqPageSchemaNode = {
    '@type': 'FAQPage',
    '@id': `${canonicalUrl}#faq`,
    mainEntity: visibleFaqs.map((item) => ({
      '@type': 'Question',
      name: normalizeText(item.question),
      acceptedAnswer: {
        '@type': 'Answer',
        text: normalizeText(item.answer),
      },
    })),
  };

  const result = validateFaqPageSchema(node, visibleFaqs);
  if (!result.valid) {
    console.warn(`[SoSapient SEO] Skipped invalid FAQPage JSON-LD for ${canonicalUrl}:`, result.errors);
    return null;
  }

  return node;
}
