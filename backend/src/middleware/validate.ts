import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

/**
 * validate – middleware factory that validates req.body against a Zod schema.
 * On success it replaces req.body with the parsed (coerced) data.
 */
export function validate<T>(schema: ZodSchema<T>, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const input = source === 'body' ? req.body : source === 'query' ? req.query : req.params;
      const parsed = schema.parse(input);
      if (source === 'body') req.body = parsed;
      else if (source === 'query') (req as Request & { parsedQuery?: T }).parsedQuery = parsed;
      else req.params = parsed as Record<string, string>;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(error);
      } else {
        next(error);
      }
    }
  };
}

/**
 * validateQuery – convenience wrapper for query string validation.
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return validate(schema, 'query');
}
