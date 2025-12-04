import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCode } from '../enums/error-code.enum';
import { ErrorResponse } from '../interfaces/error-response.interface';

/**
 * 全局HTTP异常过滤器
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    let status: number;
    let errorCode: string;
    let message: string;
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const responseObj = exceptionResponse as Record<string, unknown>;
        errorCode = (responseObj.errorCode as string) || this.getErrorCodeByStatus(status);
        message = (responseObj.message as string) || exception.message;
        details = responseObj.details;
        // 改进 401 错误消息，提供更友好的提示
        if (status === HttpStatus.UNAUTHORIZED && message === 'Unauthorized') {
          message = '未提供有效的认证令牌，请先登录获取访问令牌';
          errorCode = ErrorCode.TOKEN_MISSING;
        }
      } else {
        errorCode = this.getErrorCodeByStatus(status);
        const rawMessage = exceptionResponse as string || exception.message;
        // 改进 401 错误消息，提供更友好的提示
        if (status === HttpStatus.UNAUTHORIZED && rawMessage === 'Unauthorized') {
          message = '未提供有效的认证令牌，请先登录获取访问令牌';
          errorCode = ErrorCode.TOKEN_MISSING;
        } else {
          message = rawMessage;
        }
      }
    } else {
      // 未预期的异常
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
      message = '服务器内部错误';
      details = process.env.NODE_ENV === 'development' 
        ? (exception as Error).message 
        : undefined;

      // 记录未预期的异常
      this.logger.error(
        `Unexpected error: ${(exception as Error).message}`,
        (exception as Error).stack,
        `${request.method} ${request.url}`,
      );
    }

    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        code: errorCode,
        message,
        details,
        timestamp: new Date().toISOString(),
        path: request.url,
        statusCode: status,
      },
    };

    // 记录错误日志
    this.logger.error(
      `${request.method} ${request.url} - ${status} - ${message}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    response.status(status).send(errorResponse);
  }

  /**
   * 根据HTTP状态码获取错误码
   */
  private getErrorCodeByStatus(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.BAD_REQUEST;
      case HttpStatus.UNAUTHORIZED:
        return ErrorCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ErrorCode.NOT_FOUND;
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return ErrorCode.INTERNAL_SERVER_ERROR;
      default:
        return ErrorCode.INTERNAL_SERVER_ERROR;
    }
  }
}

