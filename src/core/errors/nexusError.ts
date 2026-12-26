export type NexusErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'DB_UNAVAILABLE'
  | 'INVALID_BACKUP'
  | 'BACKUP_ROLLBACK_FAILED'
  | 'CIRCULAR_MOVE'
  | 'NAME_CONFLICT'
  | 'NOT_FOUND'
  | 'MEDIA_DECODE_ERROR'
  | 'SYSTEM_PROTECTED'
  | 'UNKNOWN';

export class NexusError extends Error {
  public readonly code: NexusErrorCode;
  public readonly userMessage: string;
  public readonly recoverable: boolean;
  public readonly causeError?: unknown;

  constructor(options: {
    code: NexusErrorCode;
    message: string;
    userMessage: string;
    recoverable?: boolean;
    cause?: unknown;
  }) {
    super(options.message);
    this.name = 'NexusError';
    this.code = options.code;
    this.userMessage = options.userMessage;
    this.recoverable = options.recoverable ?? true;
    this.causeError = options.cause;
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (err instanceof NexusError && err.code === 'QUOTA_EXCEEDED') {
    return true;
  }
  if (err instanceof DOMException) {
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22
    );
  }
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: unknown }).name);
    return name === 'QuotaExceededError' || name === 'OpenFailedError';
  }
  return false;
}

export function normalizeNexusError(err: unknown, fallbackMessage = 'Kutilmagan tizim xatoligi yuz berdi.'): NexusError {
  if (err instanceof NexusError) {
    return err;
  }

  if (isQuotaExceededError(err)) {
    return new NexusError({
      code: 'QUOTA_EXCEEDED',
      message: err instanceof Error ? err.message : 'Storage quota exceeded',
      userMessage:
        'Brauzer xotirasi (storage quota) to‘lib qoldi. Katta fayllarni o‘chiring yoki Recycle Bin’ni bo‘shating.',
      recoverable: true,
      cause: err,
    });
  }

  if (err instanceof DOMException && (err.name === 'InvalidStateError' || err.name === 'SecurityError')) {
    return new NexusError({
      code: 'DB_UNAVAILABLE',
      message: err.message,
      userMessage:
        'IndexedDB xotirasiga kirish imkoni bo‘lmadi. Brauzer maxfiy rejimda yoki saqlash cheklangan bo‘lishi mumkin.',
      recoverable: false,
      cause: err,
    });
  }

  return new NexusError({
    code: 'UNKNOWN',
    message: err instanceof Error ? err.message : String(err),
    userMessage: fallbackMessage,
    recoverable: true,
    cause: err,
  });
}
