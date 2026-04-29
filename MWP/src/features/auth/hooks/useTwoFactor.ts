import { useCallback } from 'react'
import { apiClient } from '@/lib/apiClient'
import { authService } from '@/lib/authService'
import type {
  TwoFASetupResponse,
  TwoFADisableResponse,
  Verify2FALoginResponse,
} from '../types/auth.types'

export function getTwoFAStatus(): Promise<{
  ok: boolean
  two_factor_enabled?: boolean
  error?: string
}> {
  return apiClient.get<{
    ok: boolean
    two_factor_enabled?: boolean
    error?: string
  }>('/functions/v1/auth/2fa/status')
}

export function setup2FA(): Promise<TwoFASetupResponse> {
  return apiClient.post<TwoFASetupResponse>('/functions/v1/auth/2fa/setup', {})
}

export function verifySetup(code: string): Promise<{
  success: boolean
  backup_codes: string[]
}> {
  return apiClient.post<{
    success: boolean
    backup_codes: string[]
  }>('/functions/v1/auth/2fa/verify-setup', { code })
}

export async function verifyLogin(
  challengeId: string,
  code: string,
): Promise<Verify2FALoginResponse> {
  const r = await authService.verify2FALogin(challengeId, code)
  return {
    ok: r.ok,
    access_token: r.access_token,
    token_type: r.token_type,
    expires_in: r.expires_in,
    user: r.user,
    error: r.error,
  }
}

export function disable2FA(code: string): Promise<TwoFADisableResponse> {
  return apiClient.post<TwoFADisableResponse>('/functions/v1/auth/2fa/disable', { code })
}

export function useTwoFactor() {
  return {
    getTwoFAStatus: useCallback(() => getTwoFAStatus(), []),
    setup2FA: useCallback(() => setup2FA(), []),
    verifySetup: useCallback((code: string) => verifySetup(code), []),
    verifyLogin: useCallback(
      (challengeId: string, code: string) => verifyLogin(challengeId, code),
      [],
    ),
    disable2FA: useCallback((code: string) => disable2FA(code), []),
  }
}

export type { TwoFASetupResponse, Verify2FALoginResponse }
