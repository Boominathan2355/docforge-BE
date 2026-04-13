export const escapeRegExp = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const toSpaceKey = (rawValue: string): string => {
  const normalized = rawValue
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 20);

  return normalized || 'SPACE';
};

export const extractMentionEmails = (body: string): string[] => {
  const matches = body.match(/@([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g) ?? [];
  const emails = matches.map((value) => value.slice(1).toLowerCase());
  return Array.from(new Set(emails));
};
