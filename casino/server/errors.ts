export class AppError extends Error {
  constructor(public statusCode: number, public code: string, message: string) {
    super(message);
  }
}
export const bad = (code: string, msg: string) => new AppError(400, code, msg);
export const forbidden = (code: string, msg: string) => new AppError(403, code, msg);
export const notFound = (msg = 'Ei löytynyt') => new AppError(404, 'NOT_FOUND', msg);
