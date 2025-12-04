import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
} from '@nestjs/common';
import { FastifyRequest, FastifyReply } from 'fastify';
import { ErrorCode } from '../enums/error-code.enum';
import { ErrorResponse } from '../interfaces/error-response.interface';

/**
 * 验证异常过滤器
 * 专门处理class-validator的验证错误
 */
@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const exceptionResponse = exception.getResponse();

    // 检查是否是验证错误（验证错误返回的是对象，且 message 是数组）
    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse &&
      Array.isArray(exceptionResponse.message)
    ) {
      const validationErrors = this.formatValidationErrors(
        exceptionResponse.message as string[],
      );

      const errorResponse: ErrorResponse = {
        success: false,
        error: {
          code: ErrorCode.VALIDATION_ERROR,
          message: '请求参数验证失败',
          details: validationErrors,
          timestamp: new Date().toISOString(),
          path: request.url,
          statusCode: 400,
        },
      };

      return response.status(400).send(errorResponse);
    }

    // 非验证错误，使用默认处理
    const message =
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
        ? (exceptionResponse.message as string)
        : typeof exceptionResponse === 'string'
          ? exceptionResponse
          : exception.message;

    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        code: ErrorCode.BAD_REQUEST,
        message: message || exception.message,
        timestamp: new Date().toISOString(),
        path: request.url,
        statusCode: 400,
      },
    };

    response.status(400).send(errorResponse);
  }

  /**
   * 格式化验证错误
   */
  private formatValidationErrors(
    messages: string[],
  ): Array<{ field: string; message: string }> {
    return messages.map((message) => {
      // 解析class-validator的错误消息格式
      // 例如: "username must be longer than or equal to 3 characters"
      const match = message.match(/^(\w+)\s+(.+)$/);
      if (match) {
        return {
          field: match[1],
          message: match[2],
        };
      }
      return {
        field: 'unknown',
        message,
      };
    });
  }
}

