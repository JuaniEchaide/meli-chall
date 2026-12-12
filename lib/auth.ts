/** Si API_SECRET está definido, exige el header x-api-secret. */
export function authorized(req: Request): boolean {
  const secret = process.env.API_SECRET;
  return !secret || req.headers.get("x-api-secret") === secret;
}
