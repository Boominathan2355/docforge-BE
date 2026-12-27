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

export const extractMentionUsernames = (body: string): string[] => {
  const matches = body.match(/(?:^|\s)@([a-zA-Z0-9._-]{2,60})(?![a-zA-Z0-9._%+-]*@)/g) ?? [];
  const usernames = matches.map((value) => value.trim().slice(1).toLowerCase());
  return Array.from(new Set(usernames));
};
