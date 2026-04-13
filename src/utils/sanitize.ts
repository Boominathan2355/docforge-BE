import sanitizeHtml from 'sanitize-html';

export const sanitizePageContent = (html: string | undefined): string => {
  if (!html) return '';

  return sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 
      'img', 'figure', 'figcaption',
      'span', 'hr', 'del', 'sup', 'sub', 
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption'
    ],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'title', 'width', 'height', 'style'],
      a: ['href', 'name', 'target', 'rel'],
      span: ['style', 'class'],
      div: ['style', 'class'],
      p: ['style', 'class'],
      '*': ['id', 'data-*']
    },
    // specifically configure URLs that are deemed safe
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: {
      img: ['data', 'http', 'https']
    }
  });
};