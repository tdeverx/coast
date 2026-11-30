// Submitted title/artist text is useful to the installation. Pasted URLs and credentials are not.
export function analyticsSearchText(query:string) {
  return query
    .replace(/(?:[A-Za-z][A-Za-z0-9+.-]*:\/\/|www\.)\S+/gi,'[link]')
    .replace(/\bBearer\s+\S+|\b(?:token|api[_-]?key|access[_-]?token|password|authorization)\s*[:=]\s*\S+/gi,'[redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,'[redacted]');
}
