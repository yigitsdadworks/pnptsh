export interface ClientSafeError {
  readonly code: string;
  readonly message: string;
  readonly internal: boolean;
}

const TYPED_ERROR_CODE_RE = /^[A-Z][A-Z0-9_]{2,63}$/;
const DELIBERATE_THROW_MESSAGE_RE = /^([A-Z][A-Z0-9_]{3,63}):\s?([\s\S]*)$/;

export function toClientSafeError(err: unknown, fallbackCode: string): ClientSafeError {
  if (err !== null && typeof err === 'object') {
    const candidate = err as { code?: unknown; message?: unknown };
    if (
      typeof candidate.code === 'string' &&
      TYPED_ERROR_CODE_RE.test(candidate.code) &&
      typeof candidate.message === 'string'
    ) {
      return {
        code: candidate.code,
        message: candidate.message,
        internal: false,
      };
    }
  }

  if (err instanceof Error) {
    const match = DELIBERATE_THROW_MESSAGE_RE.exec(err.message);
    if (match && match[1]) {
      return {
        code: match[1],
        message: err.message,
        internal: false,
      };
    }
  }

  return {
    code: fallbackCode,
    message: 'Internal server error',
    internal: true,
  };
}
