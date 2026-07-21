import { HttpException, HttpStatus } from '@nestjs/common';
import { CatalogErrorBody, CatalogErrorCode } from './catalog.types';

const CODE_STATUS: Record<CatalogErrorCode, HttpStatus> = {
  EMPTY_QUERY: HttpStatus.BAD_REQUEST,
  QUERY_TOO_LONG: HttpStatus.BAD_REQUEST,
  INVALID_PAGINATION: HttpStatus.BAD_REQUEST,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  UPSTREAM_ERROR: HttpStatus.BAD_GATEWAY,
};

export class CatalogException extends HttpException {
  constructor(code: CatalogErrorCode, message: string) {
    const body: CatalogErrorBody = { message, code };
    super(body, CODE_STATUS[code]);
  }
}
