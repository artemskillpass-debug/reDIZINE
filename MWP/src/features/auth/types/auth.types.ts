/** Ответы backend для 2FA (фрагменты). */
export type TwoFASetupResponse = {
  ok?: boolean
  secret: string
  otpauth_url: string
  qr_code_url: string
  error?: string
}

export type TwoFAVerifySetupResponse = {
  success?: boolean
  backup_codes?: string[]
  ok?: boolean
  error?: string
}

export type TwoFADisableResponse = {
  success?: boolean
  ok?: boolean
  error?: string
}

export type Verify2FALoginResponse = {
  ok: boolean
  access_token?: string
  token_type?: string
  expires_in?: number
  user?: {
    user_id: string
    email: string
    role: string
    organization_id: string
  }
  error?: string
}
