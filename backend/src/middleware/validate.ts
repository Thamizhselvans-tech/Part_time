import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export const validate =
  (schema: ZodSchema, target: ValidationTarget = 'body') =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (target === 'body') {
      req.body = parsed.data;
    } else if (target === 'query') {
      (req as Request & { validatedQuery: unknown }).validatedQuery = parsed.data;
    } else {
      req.params = parsed.data as Record<string, string>;
    }
    next();
  };
