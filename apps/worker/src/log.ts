/** Logger minimale con timestamp, adatto ai log di Docker. */
const ts = () => new Date().toISOString();
export const log = {
  info: (...a: unknown[]) => console.log(ts(), 'INFO ', ...a),
  warn: (...a: unknown[]) => console.warn(ts(), 'WARN ', ...a),
  error: (...a: unknown[]) => console.error(ts(), 'ERROR', ...a),
};
