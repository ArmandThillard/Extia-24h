export interface JWTPayload {
  sub: number       // user id
  email: string
  roleId: number
  sessionVersion?: number
  iat?: number
  exp?: number
}

export interface ApiError {
  error: string
  message?: string
  statusCode: number
}
